'use strict';

/**
 * Логика сервера синхронизации «Списки.Заметки» — без привязки к хранилищу и транспорту.
 * Один и тот же код работает в Yandex Cloud Functions (store-ydb.js) и в локальном
 * сервере для разработки (server/dev, хранилище в памяти).
 *
 * Протокол: JSON-сообщения по WebSocket. Поле t — тип, rid — номер запроса клиента
 * (сервер возвращает его в ответе, чтобы клиент сопоставил ответ с запросом).
 *
 * Аккаунт (до входа):
 *   register {email,password}     → code_sent           — письмо с кодом подтверждения
 *   verify   {email,code}         → authed {token,user,lists}
 *   login    {email,password}     → authed | err not_verified (письмо с кодом отправлено заново)
 *   reset_request {email}         → code_sent           — код для сброса пароля
 *   reset    {email,code,password}→ authed
 *   auth     {token}              → authed              — вход по сохранённому токену
 * После входа:
 *   logout, delete_account {password}
 *   sub    {lists:[{id,rev}]}     → sync (+ порции)      — изменения после rev и подписка
 *   create {id,meta,items}        → ack {id,rev}         — новый список на сервере
 *   put    {id,meta?,items}       → ack {id,rev}         — изменения (data:null — пункт удалён)
 *   share_link {id,key}           → ack                  — ключ для приглашения по ссылке
 *   join   {id,key}               → sync                 — войти в список по ссылке
 *   invite {id,email}             → ack                  — добавить участника по почте
 *   members {id}                  → members {emails}
 *   leave  {id}                   → ack                  — выйти из списка (у других он остаётся)
 *   ping                          → pong
 * Сервер сам присылает: sync {lists:[{id,rev,meta,items}]} — изменения от других устройств,
 *   added {lists:[{id,rev}]} — вас добавили в список (или вы создали его на другом устройстве),
 *   removed {id} — вы вышли из списка или удалили его на другом устройстве.
 */

const crypto = require('crypto');

const MAX_REPLY_CHARS = 90_000;
const MAX_ITEMS_PER_PUT = 200;
const CODE_TTL_MS = 15 * 60 * 1000;
const CODE_RESEND_MS = 60 * 1000;
const CODE_MAX_TRIES = 5;
const LOGIN_MAX_FAILS = 10;
const LOGIN_LOCK_MS = 15 * 60 * 1000;

// ─── Утилиты ────────────────────────────────────────────────────────────────

const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');
const randomId = () => crypto.randomBytes(12).toString('base64url');

function scrypt(password, salt) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(String(password), salt, 64, { N: 16384, r: 8, p: 1 }, (err, key) => {
      if (err) reject(err); else resolve(key.toString('hex'));
    });
  });
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

const normEmail = (e) => String(e || '').trim().toLowerCase();
const validEmail = (e) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/.test(e);
const validPassword = (p) => typeof p === 'string' && p.length >= 8 && p.length <= 200;
const validId = (v) => typeof v === 'string' && /^[0-9A-Za-z_-]{4,64}$/.test(v);
const validKey = (v) => typeof v === 'string' && v.length >= 16 && v.length <= 128;
const validItems = (items) => Array.isArray(items) && items.length <= MAX_ITEMS_PER_PUT
  && items.every((it) => it && validId(it.id));

const personalId = (userId) => `u_${userId}`;

/** Разбивает изменения списка на порции, чтобы каждое сообщение уложилось в лимит WebSocket. */
function chunkSync(rid, entry) {
  const chunks = [];
  let current = [];
  let size = JSON.stringify(entry.meta || null).length;
  for (const it of entry.items) {
    const s = JSON.stringify(it).length + 1;
    if (current.length && size + s > MAX_REPLY_CHARS) {
      chunks.push(current);
      current = [];
      size = 0;
    }
    current.push(it);
    size += s;
  }
  chunks.push(current);
  return chunks.map((items, i) => ({
    t: 'sync',
    rid,
    lists: [{
      id: entry.id,
      // rev — только в последней порции: клиент запоминает его, когда получил всё
      rev: i === chunks.length - 1 ? entry.rev : null,
      meta: i === 0 ? entry.meta : undefined,
      items,
    }],
  }));
}

// ─── Ядро ──────────────────────────────────────────────────────────────────

/**
 * @param {object} deps
 * @param {object} deps.store  — хранилище (см. store-ydb.js / server/dev/memory-store.js)
 * @param {(conn:string, payload:object) => Promise<boolean>} deps.send — отправить в соединение; false — его уже нет
 * @param {(to:string, subject:string, text:string) => Promise<void>} deps.mail — отправить письмо
 * @param {() => number} [deps.now]
 */
function createCore({ store, send, mail, now = () => Date.now() }) {

  async function sendCode(email, purpose) {
    const prev = await store.getCode(email);
    if (prev && prev.purpose === purpose && now() - prev.sentAt < CODE_RESEND_MS) return; // не чаще раза в минуту
    const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
    await store.putCode(email, { hash: sha256(`${email}:${code}`), purpose, exp: now() + CODE_TTL_MS, tries: 0, sentAt: now() });
    const subject = purpose === 'reset' ? 'Сброс пароля — Списки.Заметки' : 'Код подтверждения — Списки.Заметки';
    const text = purpose === 'reset'
      ? `Код для сброса пароля: ${code}\n\nКод действует 15 минут. Если вы не запрашивали сброс, просто проигнорируйте это письмо.`
      : `Код подтверждения почты: ${code}\n\nКод действует 15 минут. Если вы не регистрировались в «Списки.Заметки», просто проигнорируйте это письмо.`;
    await mail(email, subject, text);
  }

  /** Проверить код. Возвращает null или код ошибки. */
  async function checkCode(email, code, purpose) {
    const row = await store.getCode(email);
    if (!row || row.purpose !== purpose) return 'bad_code';
    if (now() > row.exp) return 'code_expired';
    if (row.tries >= CODE_MAX_TRIES) return 'too_many_tries';
    if (!safeEqual(row.hash, sha256(`${email}:${String(code || '').trim()}`))) {
      await store.putCode(email, { ...row, tries: row.tries + 1 });
      return 'bad_code';
    }
    await store.deleteCode(email);
    return null;
  }

  async function startSession(conn, user, rid) {
    const token = randomToken();
    await store.putSession(sha256(token), user.id);
    if (conn) await store.bindConn(conn, user.id);
    return { t: 'authed', rid, token, user: { id: user.id, email: user.email }, lists: await store.userLists(user.id) };
  }

  async function connUser(conn) {
    return conn ? store.getConnUser(conn) : null;
  }

  /** Разослать изменения всем подписчикам списка, кроме автора. */
  async function broadcast(sender, listId, rev, meta, items) {
    const conns = (await store.subscribers(listId)).filter((c) => c !== sender);
    if (!conns.length) return;
    const messages = chunkSync(undefined, {
      id: listId,
      rev,
      meta: meta || undefined,
      items: items.map((it) => ({
        id: String(it.id),
        rev,
        data: it.data === undefined ? null : it.data,
        del: it.data === null || it.data === undefined,
      })),
    });
    const gone = [];
    await Promise.all(conns.map(async (conn) => {
      for (const m of messages) {
        const ok = await send(conn, m).catch(() => true);
        if (!ok) { gone.push(conn); return; }
      }
    }));
    if (gone.length) await store.dropSubs(listId, gone);
  }

  /** Сообщение на все устройства пользователя, кроме текущего соединения. */
  async function notifyUser(userId, exceptConn, payload) {
    for (const c of await store.userConns(userId)) {
      if (c !== exceptConn) await send(c, payload).catch(() => {});
    }
  }

  /** Отправить ответ из нескольких порций: все, кроме последней, — через send, последнюю — вернуть. */
  async function replyChunks(conn, messages, extra) {
    const last = messages.pop() || { t: 'sync', lists: [] };
    for (const m of messages) await send(conn, m);
    return { ...last, ...extra };
  }

  const handlers = {
    // ── Аккаунт ──
    async register(msg) {
      const email = normEmail(msg.email);
      if (!validEmail(email)) return { code: 'bad_email', msg: 'Проверьте адрес почты' };
      if (!validPassword(msg.password)) return { code: 'bad_password', msg: 'Пароль — не меньше 8 символов' };
      const existing = await store.getUserByEmail(email);
      if (existing && existing.verified) return { code: 'exists', msg: 'Эта почта уже зарегистрирована. Войдите или сбросьте пароль' };
      const salt = randomToken(16);
      const pass = await scrypt(msg.password, salt);
      if (existing) await store.updateUser(existing.id, { pass, salt });
      else await store.createUser({ id: randomId(), email, pass, salt, verified: false, fails: 0, lock: 0, ts: now() });
      await sendCode(email, 'verify');
      return { reply: { t: 'code_sent', email } };
    },

    async verify(msg, conn) {
      const email = normEmail(msg.email);
      const user = await store.getUserByEmail(email);
      if (!user) return { code: 'bad_code', msg: 'Неверный код' };
      const e = await checkCode(email, msg.code, 'verify');
      if (e) return codeError(e);
      await store.updateUser(user.id, { verified: true });
      return { reply: await startSession(conn, user) };
    },

    async login(msg, conn) {
      const email = normEmail(msg.email);
      const user = await store.getUserByEmail(email);
      if (!user) return { code: 'bad_login', msg: 'Неверная почта или пароль' };
      if (user.lock && now() < user.lock) return { code: 'locked', msg: 'Слишком много попыток. Попробуйте через 15 минут' };
      const ok = safeEqual(user.pass, await scrypt(msg.password || '', user.salt));
      if (!ok) {
        const fails = (user.fails || 0) + 1;
        await store.updateUser(user.id, fails >= LOGIN_MAX_FAILS ? { fails: 0, lock: now() + LOGIN_LOCK_MS } : { fails });
        return { code: 'bad_login', msg: 'Неверная почта или пароль' };
      }
      if (user.fails || user.lock) await store.updateUser(user.id, { fails: 0, lock: 0 });
      if (!user.verified) {
        await sendCode(email, 'verify');
        return { code: 'not_verified', msg: 'Подтвердите почту — мы отправили код' };
      }
      return { reply: await startSession(conn, user) };
    },

    async reset_request(msg) {
      const email = normEmail(msg.email);
      if (!validEmail(email)) return { code: 'bad_email', msg: 'Проверьте адрес почты' };
      const user = await store.getUserByEmail(email);
      if (user) await sendCode(email, 'reset');
      // Одинаковый ответ, есть такой аккаунт или нет — чтобы нельзя было перебирать почты.
      return { reply: { t: 'code_sent', email } };
    },

    async reset(msg, conn) {
      const email = normEmail(msg.email);
      if (!validPassword(msg.password)) return { code: 'bad_password', msg: 'Пароль — не меньше 8 символов' };
      const user = await store.getUserByEmail(email);
      if (!user) return { code: 'bad_code', msg: 'Неверный код' };
      const e = await checkCode(email, msg.code, 'reset');
      if (e) return codeError(e);
      const salt = randomToken(16);
      await store.updateUser(user.id, { pass: await scrypt(msg.password, salt), salt, verified: true, fails: 0, lock: 0 });
      await store.deleteUserSessions(user.id); // выйти на всех устройствах
      return { reply: await startSession(conn, user) };
    },

    async auth(msg, conn) {
      if (typeof msg.token !== 'string') return { code: 'unauthorized', msg: 'Войдите заново' };
      const userId = await store.getSession(sha256(msg.token));
      const user = userId && await store.getUser(userId);
      if (!user) return { code: 'unauthorized', msg: 'Войдите заново' };
      if (conn) await store.bindConn(conn, user.id);
      return { reply: { t: 'authed', user: { id: user.id, email: user.email }, lists: await store.userLists(user.id) } };
    },

    // ── После входа ──
    async logout(msg, conn, userId) {
      if (typeof msg.token === 'string') await store.deleteSession(sha256(msg.token));
      if (conn) await store.unbindConn(conn);
      return { reply: { t: 'ack' } };
    },

    async delete_account(msg, conn, userId) {
      const user = await store.getUser(userId);
      if (!user || !safeEqual(user.pass, await scrypt(msg.password || '', user.salt))) {
        return { code: 'bad_login', msg: 'Неверный пароль' };
      }
      for (const { id } of await store.userLists(userId)) await store.removeMember(id, userId);
      await store.deleteUserSessions(userId);
      if (conn) await store.unbindConn(conn);
      await store.deleteUser(userId);
      return { reply: { t: 'ack' } };
    },

    async sub(msg, conn, userId) {
      const lists = Array.isArray(msg.lists) ? msg.lists.slice(0, 500) : [];
      const entries = [];
      const denied = [];
      for (const l of lists) {
        if (!l || !validId(l.id) || !(await store.isMember(l.id, userId))) { denied.push(l && l.id); continue; }
        const entry = await store.readChanges(l.id, Math.max(0, Number(l.rev) || 0));
        if (!entry) { denied.push(l.id); continue; }
        entries.push(entry);
      }
      if (conn) await store.subscribe(conn, entries.map((e) => e.id));
      return { reply: await replyChunks(conn, entries.flatMap((e) => chunkSync(msg.rid, e)), { denied }) };
    },

    async create(msg, conn, userId) {
      return write(msg, conn, userId, true);
    },

    async put(msg, conn, userId) {
      return write(msg, conn, userId, false);
    },

    async share_link(msg, conn, userId) {
      if (!validId(msg.id) || !validKey(msg.key) || msg.id.startsWith('u_')) return badRequest();
      if (!(await store.isMember(msg.id, userId))) return noAccess();
      await store.setListKey(msg.id, sha256(msg.key));
      return { reply: { t: 'ack', id: msg.id } };
    },

    async join(msg, conn, userId) {
      if (!validId(msg.id) || !validKey(msg.key) || msg.id.startsWith('u_')) return badRequest();
      const keyHash = await store.getListKey(msg.id);
      if (!keyHash || !safeEqual(keyHash, sha256(msg.key))) {
        return { code: 'bad_link', msg: 'Ссылка недействительна: список удалён или доступ по ссылке отключён' };
      }
      await store.addMember(msg.id, userId);
      const entry = await store.readChanges(msg.id, 0);
      if (conn) await store.subscribe(conn, [msg.id]);
      return { reply: await replyChunks(conn, chunkSync(msg.rid, entry), { joined: msg.id }) };
    },

    async invite(msg, conn, userId) {
      if (!validId(msg.id) || msg.id.startsWith('u_')) return badRequest();
      if (!(await store.isMember(msg.id, userId))) return noAccess();
      const target = await store.getUserByEmail(normEmail(msg.email));
      if (!target || !target.verified) {
        return { code: 'no_user', msg: 'Пользователь с такой почтой не найден. Отправьте приглашение ссылкой' };
      }
      await store.addMember(msg.id, target.id);
      const rev = (await store.listRev(msg.id)) || 0;
      for (const c of await store.userConns(target.id)) {
        await send(c, { t: 'added', lists: [{ id: msg.id, rev: 0, latest: rev }] }).catch(() => {});
      }
      return { reply: { t: 'ack', id: msg.id } };
    },

    async members(msg, conn, userId) {
      if (!validId(msg.id) || !(await store.isMember(msg.id, userId))) return noAccess();
      return { reply: { t: 'members', id: msg.id, emails: await store.memberEmails(msg.id) } };
    },

    async leave(msg, conn, userId) {
      if (!validId(msg.id) || msg.id.startsWith('u_')) return badRequest();
      await store.removeMember(msg.id, userId);
      if (conn) await store.unsubscribe(conn, [msg.id]);
      // Другие устройства этого пользователя тоже убирают список
      await notifyUser(userId, conn, { t: 'removed', id: msg.id });
      return { reply: { t: 'ack', id: msg.id } };
    },
  };

  async function write(msg, conn, userId, create) {
    if (!validId(msg.id)) return badRequest();
    const items = msg.items || [];
    if (!validItems(items)) return badRequest();
    const isPersonal = msg.id.startsWith('u_');
    if (isPersonal && msg.id !== personalId(userId)) return noAccess();

    const member = await store.isMember(msg.id, userId);
    if (!member) {
      if (!create) return noAccess();
      if (await store.listRev(msg.id) !== null) return noAccess(); // чужой список с таким id
    }
    const rev = await store.writeChanges(msg.id, { meta: msg.meta || null, items, owner: userId, ts: now() });
    if (!member) {
      await store.addMember(msg.id, userId);
      if (conn) await store.subscribe(conn, [msg.id]);
      await notifyUser(userId, conn, { t: 'added', lists: [{ id: msg.id, rev: 0 }] });
    }
    await broadcast(conn, msg.id, rev, msg.meta, items);
    return { reply: { t: 'ack', id: msg.id, rev } };
  }

  const PUBLIC = new Set(['register', 'verify', 'login', 'reset_request', 'reset', 'auth', 'ping']);

  return {
    personalId,

    /** Обработать сообщение клиента. Возвращает ответ (объект) — его нужно отправить в это же соединение. */
    async onMessage(conn, msg) {
      const rid = msg && msg.rid;
      if (!msg || typeof msg.t !== 'string') return { t: 'err', code: 'bad_request', msg: 'Неверный формат' };
      if (msg.t === 'ping') return { t: 'pong', rid };
      const handler = Object.prototype.hasOwnProperty.call(handlers, msg.t) ? handlers[msg.t] : null;
      if (!handler) return { t: 'err', rid, code: 'bad_request', msg: 'Неизвестное сообщение' };

      let userId = null;
      if (!PUBLIC.has(msg.t)) {
        userId = await connUser(conn);
        if (!userId) return { t: 'err', rid, code: 'unauthorized', msg: 'Войдите заново' };
      }
      const res = await handler(msg, conn, userId);
      if (res.reply) return { ...res.reply, rid };
      return { t: 'err', rid, code: res.code, msg: res.msg };
    },

    async onDisconnect(conn) {
      await store.unbindConn(conn);
    },
  };
}

function codeError(e) {
  const text = {
    bad_code: 'Неверный код',
    code_expired: 'Код устарел — запросите новый',
    too_many_tries: 'Слишком много попыток — запросите новый код',
  }[e] || 'Неверный код';
  return { code: e, msg: text };
}
const badRequest = () => ({ code: 'bad_request', msg: 'Неверный запрос' });
const noAccess = () => ({ code: 'no_access', msg: 'Нет доступа к списку' });

module.exports = { createCore, chunkSync, personalId };
