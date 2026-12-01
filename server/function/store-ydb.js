'use strict';

/**
 * Хранилище сервера синхронизации в YDB Serverless (схема — ../schema.yql).
 * Интерфейс тот же, что у server/dev/memory-store.js.
 */

const { Driver, MetadataAuthService, TypedValues, TypedData, Types } = require('ydb-sdk');

let driverPromise = null;

function getDriver() {
  if (!driverPromise) {
    driverPromise = (async () => {
      const driver = new Driver({
        endpoint: process.env.YDB_ENDPOINT,
        database: process.env.YDB_DATABASE,
        authService: new MetadataAuthService(),
      });
      if (!(await driver.ready(10_000))) throw new Error('YDB driver is not ready');
      return driver;
    })().catch((e) => {
      driverPromise = null;
      throw e;
    });
  }
  return driverPromise;
}

/** Сессия с повтором при конфликте транзакций (два устройства правят одно и то же одновременно). */
async function withSession(fn) {
  const driver = await getDriver();
  let lastError;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      return await driver.tableClient.withSession(fn, 10_000);
    } catch (e) {
      lastError = e;
      const name = String((e && (e.name || (e.constructor && e.constructor.name))) || '');
      if (!/Aborted|Overloaded|Unavailable|BadSession|SessionExpired/i.test(name)) throw e;
      await new Promise((r) => setTimeout(r, 50 * (attempt + 1)));
    }
  }
  throw lastError;
}

const BEGIN_RW = { beginTx: { serializableReadWrite: {} }, commitTx: false };

/** Один запрос в своей транзакции; возвращает строки всех наборов результатов. */
async function q(yql, params = {}) {
  return withSession(async (session) => {
    const { resultSets } = await session.executeQuery(yql, params);
    return resultSets.map(rows);
  });
}

function rows(resultSet) {
  return resultSet ? TypedData.createNativeObjects(resultSet) : [];
}

/** Uint64/Uint32 из YDB приходит как Long. */
function num(v) {
  if (v === null || v === undefined) return 0;
  if (typeof v === 'object' && typeof v.toNumber === 'function') return v.toNumber();
  return Number(v);
}

function parseJson(s) {
  if (s === null || s === undefined || s === '') return null;
  try { return typeof s === 'string' ? JSON.parse(s) : s; } catch { return null; }
}

const utf8 = (v) => TypedValues.utf8(String(v));
const u64 = (v) => TypedValues.uint64(Math.max(0, Math.floor(Number(v) || 0)));
const u32 = (v) => TypedValues.uint32(Math.max(0, Math.floor(Number(v) || 0)));
const bool = (v) => TypedValues.bool(!!v);
const json = (v) => TypedValues.json(JSON.stringify(v));
const optJson = (v) => (v === null || v === undefined
  ? TypedValues.optionalNull(Types.JSON)
  : TypedValues.optional(json(v)));

const ITEM_ROW = Types.struct({ id: Types.UTF8, data: Types.optional(Types.JSON), del: Types.BOOL });
const ID_ROW = Types.struct({ id: Types.UTF8 });

const idRows = (ids) => TypedValues.list(ID_ROW, ids.map((id) => ({ id: String(id) })));

function userFromRow(r) {
  if (!r) return null;
  return {
    id: r.id,
    email: r.email,
    pass: r.pass,
    salt: r.salt,
    verified: !!r.verified,
    fails: num(r.fails),
    lock: num(r.lockuntil),
    ts: num(r.ts),
  };
}

module.exports = {
  // ── Пользователи ──
  async getUserByEmail(email) {
    const [res] = await q(`
      DECLARE $email AS Utf8;
      SELECT u.id AS id, u.email AS email, u.pass AS pass, u.salt AS salt,
             u.verified AS verified, u.fails AS fails, u.lockuntil AS lockuntil, u.ts AS ts
      FROM emails AS e INNER JOIN users AS u ON u.id = e.uid
      WHERE e.email = $email;
    `, { $email: utf8(email) });
    return userFromRow(res[0]);
  },

  async getUser(id) {
    const [res] = await q(`
      DECLARE $id AS Utf8;
      SELECT id, email, pass, salt, verified, fails, lockuntil, ts FROM users WHERE id = $id;
    `, { $id: utf8(id) });
    return userFromRow(res[0]);
  },

  async createUser(u) {
    await q(`
      DECLARE $id AS Utf8; DECLARE $email AS Utf8; DECLARE $pass AS Utf8; DECLARE $salt AS Utf8;
      DECLARE $verified AS Bool; DECLARE $ts AS Uint64;
      UPSERT INTO users (id, email, pass, salt, verified, fails, lockuntil, ts)
      VALUES ($id, $email, $pass, $salt, $verified, 0u, 0ul, $ts);
      UPSERT INTO emails (email, uid) VALUES ($email, $id);
    `, {
      $id: utf8(u.id), $email: utf8(u.email), $pass: utf8(u.pass), $salt: utf8(u.salt),
      $verified: bool(u.verified), $ts: u64(u.ts),
    });
  },

  async updateUser(id, patch) {
    const cur = await this.getUser(id);
    if (!cur) return;
    const u = { ...cur, ...patch };
    await q(`
      DECLARE $id AS Utf8; DECLARE $pass AS Utf8; DECLARE $salt AS Utf8; DECLARE $verified AS Bool;
      DECLARE $fails AS Uint32; DECLARE $lock AS Uint64;
      UPDATE users SET pass = $pass, salt = $salt, verified = $verified, fails = $fails, lockuntil = $lock
      WHERE id = $id;
    `, {
      $id: utf8(id), $pass: utf8(u.pass), $salt: utf8(u.salt), $verified: bool(u.verified),
      $fails: u32(u.fails), $lock: u64(u.lock),
    });
  },

  async deleteUser(id) {
    const user = await this.getUser(id);
    if (!user) return;
    await q(`
      DECLARE $id AS Utf8; DECLARE $email AS Utf8;
      DELETE FROM users WHERE id = $id;
      DELETE FROM emails WHERE email = $email;
    `, { $id: utf8(id), $email: utf8(user.email) });
  },

  // ── Коды подтверждения ──
  async getCode(email) {
    const [res] = await q(`
      DECLARE $email AS Utf8;
      SELECT chash, purpose, exp, tries, sent FROM codes WHERE email = $email;
    `, { $email: utf8(email) });
    const r = res[0];
    return r ? { hash: r.chash, purpose: r.purpose, exp: num(r.exp), tries: num(r.tries), sentAt: num(r.sent) } : null;
  },

  async putCode(email, c) {
    await q(`
      DECLARE $email AS Utf8; DECLARE $hash AS Utf8; DECLARE $purpose AS Utf8;
      DECLARE $exp AS Uint64; DECLARE $tries AS Uint32; DECLARE $sent AS Uint64;
      UPSERT INTO codes (email, chash, purpose, exp, tries, sent) VALUES ($email, $hash, $purpose, $exp, $tries, $sent);
    `, {
      $email: utf8(email), $hash: utf8(c.hash), $purpose: utf8(c.purpose), $exp: u64(c.exp),
      $tries: u32(c.tries), $sent: u64(c.sentAt),
    });
  },

  async deleteCode(email) {
    await q(`DECLARE $email AS Utf8; DELETE FROM codes WHERE email = $email;`, { $email: utf8(email) });
  },

  // ── Сессии ──
  async putSession(tokenHash, userId) {
    await q(`
      DECLARE $token AS Utf8; DECLARE $uid AS Utf8; DECLARE $ts AS Uint64;
      UPSERT INTO sessions (token, uid, ts) VALUES ($token, $uid, $ts);
      UPSERT INTO user_sessions (uid, token) VALUES ($uid, $token);
    `, { $token: utf8(tokenHash), $uid: utf8(userId), $ts: u64(Date.now()) });
  },

  async getSession(tokenHash) {
    const [res] = await q(`DECLARE $token AS Utf8; SELECT uid FROM sessions WHERE token = $token;`,
      { $token: utf8(tokenHash) });
    return res[0] ? res[0].uid : null;
  },

  async deleteSession(tokenHash) {
    const uid = await this.getSession(tokenHash);
    await q(`
      DECLARE $token AS Utf8; DECLARE $uid AS Utf8;
      DELETE FROM user_sessions WHERE uid = $uid AND token = $token;
      DELETE FROM sessions WHERE token = $token;
    `, { $token: utf8(tokenHash), $uid: utf8(uid || '') });
  },

  async deleteUserSessions(userId) {
    const [res] = await q(`DECLARE $uid AS Utf8; SELECT token FROM user_sessions WHERE uid = $uid;`,
      { $uid: utf8(userId) });
    if (!res.length) return;
    await q(`
      DECLARE $uid AS Utf8; DECLARE $tokens AS List<Struct<id: Utf8>>;
      DELETE FROM sessions ON SELECT id AS token FROM AS_TABLE($tokens);
      DELETE FROM user_sessions WHERE uid = $uid;
    `, { $uid: utf8(userId), $tokens: idRows(res.map((r) => r.token)) });
  },

  // ── Соединения ──
  async bindConn(conn, userId) {
    await q(`
      DECLARE $conn AS Utf8; DECLARE $uid AS Utf8; DECLARE $ts AS Uint64;
      -- lids не трогаем: при повторном входе в том же соединении подписки сохраняются
      UPSERT INTO conns (conn, uid, ts) VALUES ($conn, $uid, $ts);
      UPSERT INTO user_conns (uid, conn) VALUES ($uid, $conn);
    `, { $conn: utf8(conn), $uid: utf8(userId), $ts: u64(Date.now()) });
  },

  async getConnUser(conn) {
    const [res] = await q(`DECLARE $conn AS Utf8; SELECT uid FROM conns WHERE conn = $conn;`, { $conn: utf8(conn) });
    return res[0] ? res[0].uid || null : null;
  },

  async userConns(userId) {
    const [res] = await q(`DECLARE $uid AS Utf8; SELECT conn FROM user_conns WHERE uid = $uid;`,
      { $uid: utf8(userId) });
    return res.map((r) => r.conn);
  },

  /** Отключение или выход: удалить соединение и все его подписки. */
  async unbindConn(conn) {
    const [res] = await q(`DECLARE $conn AS Utf8; SELECT uid, lids FROM conns WHERE conn = $conn;`,
      { $conn: utf8(conn) });
    const row = res[0];
    if (!row) return;
    const lids = parseJson(row.lids) || [];
    await q(`
      DECLARE $conn AS Utf8; DECLARE $uid AS Utf8; DECLARE $lids AS List<Struct<id: Utf8>>;
      DELETE FROM subs ON SELECT id AS lid, $conn AS conn FROM AS_TABLE($lids);
      DELETE FROM user_conns WHERE uid = $uid AND conn = $conn;
      DELETE FROM conns WHERE conn = $conn;
    `, { $conn: utf8(conn), $uid: utf8(row.uid || ''), $lids: idRows(lids) });
  },

  async subscribe(conn, listIds) {
    if (!listIds.length) return;
    await withSession(async (session) => {
      const read = await session.executeQuery(`
        DECLARE $conn AS Utf8; SELECT lids FROM conns WHERE conn = $conn;
      `, { $conn: utf8(conn) }, BEGIN_RW);
      const [row] = rows(read.resultSets[0]);
      const all = Array.from(new Set([...(parseJson(row && row.lids) || []), ...listIds]));
      await session.executeQuery(`
        DECLARE $conn AS Utf8; DECLARE $lids AS Json; DECLARE $ts AS Uint64;
        DECLARE $subs AS List<Struct<id: Utf8>>;
        UPDATE conns SET lids = $lids, ts = $ts WHERE conn = $conn;
        UPSERT INTO subs (lid, conn, ts) SELECT id AS lid, $conn AS conn, $ts AS ts FROM AS_TABLE($subs);
      `, {
        $conn: utf8(conn), $lids: json(all), $ts: u64(Date.now()), $subs: idRows(listIds),
      }, { txId: read.txMeta.id, commitTx: true });
    });
  },

  async unsubscribe(conn, listIds) {
    await withSession(async (session) => {
      const read = await session.executeQuery(`
        DECLARE $conn AS Utf8; SELECT lids FROM conns WHERE conn = $conn;
      `, { $conn: utf8(conn) }, BEGIN_RW);
      const [row] = rows(read.resultSets[0]);
      const remaining = (parseJson(row && row.lids) || []).filter((id) => !listIds.includes(id));
      await session.executeQuery(`
        DECLARE $conn AS Utf8; DECLARE $lids AS Json; DECLARE $subs AS List<Struct<id: Utf8>>;
        UPDATE conns SET lids = $lids WHERE conn = $conn;
        DELETE FROM subs ON SELECT id AS lid, $conn AS conn FROM AS_TABLE($subs);
      `, { $conn: utf8(conn), $lids: json(remaining), $subs: idRows(listIds) },
      { txId: read.txMeta.id, commitTx: true });
    });
  },

  async subscribers(listId) {
    const [res] = await q(`DECLARE $lid AS Utf8; SELECT conn FROM subs WHERE lid = $lid;`, { $lid: utf8(listId) });
    return res.map((r) => r.conn);
  },

  async dropSubs(listId, conns) {
    if (!conns.length) return;
    await q(`
      DECLARE $lid AS Utf8; DECLARE $conns AS List<Struct<id: Utf8>>;
      DELETE FROM subs ON SELECT $lid AS lid, id AS conn FROM AS_TABLE($conns);
    `, { $lid: utf8(listId), $conns: idRows(conns) });
  },

  // ── Списки и участники ──
  async userLists(userId) {
    const [res] = await q(`
      DECLARE $uid AS Utf8;
      SELECT ul.lid AS id, l.rev AS rev
      FROM user_lists AS ul INNER JOIN lists AS l ON l.id = ul.lid
      WHERE ul.uid = $uid;
    `, { $uid: utf8(userId) });
    return res.map((r) => ({ id: r.id, rev: num(r.rev) }));
  },

  async isMember(listId, userId) {
    const [res] = await q(`
      DECLARE $lid AS Utf8; DECLARE $uid AS Utf8;
      SELECT ts FROM members WHERE lid = $lid AND uid = $uid;
    `, { $lid: utf8(listId), $uid: utf8(userId) });
    return res.length > 0;
  },

  async addMember(listId, userId) {
    await q(`
      DECLARE $lid AS Utf8; DECLARE $uid AS Utf8; DECLARE $ts AS Uint64;
      UPSERT INTO members (lid, uid, ts) VALUES ($lid, $uid, $ts);
      UPSERT INTO user_lists (uid, lid) VALUES ($uid, $lid);
    `, { $lid: utf8(listId), $uid: utf8(userId), $ts: u64(Date.now()) });
  },

  /** Убрать участника; если больше никого нет — удалить список с сервера. */
  async removeMember(listId, userId) {
    await q(`
      DECLARE $lid AS Utf8; DECLARE $uid AS Utf8;
      DELETE FROM members WHERE lid = $lid AND uid = $uid;
      DELETE FROM user_lists WHERE uid = $uid AND lid = $lid;
    `, { $lid: utf8(listId), $uid: utf8(userId) });
    const [left] = await q(`DECLARE $lid AS Utf8; SELECT COUNT(*) AS n FROM members WHERE lid = $lid;`,
      { $lid: utf8(listId) });
    if (num(left[0] && left[0].n) === 0) {
      await q(`
        DECLARE $lid AS Utf8;
        DELETE FROM items WHERE lid = $lid;
        DELETE FROM lists WHERE id = $lid;
      `, { $lid: utf8(listId) });
    }
  },

  async memberEmails(listId) {
    const [res] = await q(`
      DECLARE $lid AS Utf8;
      SELECT u.email AS email FROM members AS m INNER JOIN users AS u ON u.id = m.uid
      WHERE m.lid = $lid ORDER BY email;
    `, { $lid: utf8(listId) });
    return res.map((r) => r.email);
  },

  async listRev(listId) {
    const [res] = await q(`DECLARE $id AS Utf8; SELECT rev FROM lists WHERE id = $id;`, { $id: utf8(listId) });
    return res[0] ? num(res[0].rev) : null;
  },

  async getListKey(listId) {
    const [res] = await q(`DECLARE $id AS Utf8; SELECT lkey FROM lists WHERE id = $id;`, { $id: utf8(listId) });
    return res[0] ? res[0].lkey || null : null;
  },

  async setListKey(listId, keyHash) {
    await q(`DECLARE $id AS Utf8; DECLARE $key AS Utf8; UPDATE lists SET lkey = $key WHERE id = $id;`,
      { $id: utf8(listId), $key: utf8(keyHash) });
  },

  async readChanges(listId, since) {
    const [lists, items] = await q(`
      DECLARE $lid AS Utf8; DECLARE $since AS Uint64;
      SELECT rev, data FROM lists WHERE id = $lid;
      SELECT id, rev, data, del FROM items WHERE lid = $lid AND rev > $since;
    `, { $lid: utf8(listId), $since: u64(since) });
    if (!lists[0]) return null;
    return {
      id: listId,
      rev: num(lists[0].rev),
      meta: parseJson(lists[0].data),
      items: items.map((r) => ({
        id: r.id,
        rev: num(r.rev),
        data: r.del ? null : parseJson(r.data),
        del: !!r.del,
      })),
    };
  },

  /** Записать изменения списка: увеличить rev и обновить пункты в одной транзакции. Возвращает новый rev. */
  async writeChanges(listId, { meta, items, owner, ts }) {
    return withSession(async (session) => {
      const read = await session.executeQuery(`
        DECLARE $lid AS Utf8; SELECT rev FROM lists WHERE id = $lid;
      `, { $lid: utf8(listId) }, BEGIN_RW);
      const [list] = rows(read.resultSets[0]);
      const rev = (list ? num(list.rev) : 0) + 1;
      await session.executeQuery(`
        DECLARE $lid AS Utf8; DECLARE $owner AS Utf8; DECLARE $rev AS Uint64; DECLARE $ts AS Uint64;
        DECLARE $meta AS Json?;
        DECLARE $rows AS List<Struct<id: Utf8, data: Json?, del: Bool>>;
        ${list
          ? 'UPDATE lists SET rev = $rev, ts = $ts, data = COALESCE($meta, data) WHERE id = $lid;'
          : 'UPSERT INTO lists (id, owner, rev, data, ts) VALUES ($lid, $owner, $rev, $meta, $ts);'}
        UPSERT INTO items (lid, id, rev, data, del, ts)
        SELECT $lid AS lid, id, $rev AS rev, data, del, $ts AS ts FROM AS_TABLE($rows);
      `, {
        $lid: utf8(listId),
        $owner: utf8(owner),
        $rev: u64(rev),
        $ts: u64(ts),
        $meta: optJson(meta),
        $rows: TypedValues.list(ITEM_ROW, items.map((it) => ({
          id: String(it.id),
          data: it.data === null || it.data === undefined ? null : JSON.stringify(it.data),
          del: it.data === null || it.data === undefined,
        }))),
      }, { txId: read.txMeta.id, commitTx: true });
      return rev;
    });
  },
};
