'use strict';

/**
 * Хранилище в памяти для локального сервера разработки.
 * Интерфейс совпадает с server/function/store-ydb.js.
 * Данные можно сохранять в файл между перезапусками (см. local-server.js).
 */

function createMemoryStore(initial) {
  const db = initial || {
    users: {}, emails: {}, codes: {}, sessions: {},
    lists: {}, items: {}, members: {}, conns: {}, subs: {},
  };
  const itemsOf = (lid) => (db.items[lid] = db.items[lid] || {});
  const membersOf = (lid) => (db.members[lid] = db.members[lid] || {});
  const subsOf = (lid) => (db.subs[lid] = db.subs[lid] || {});

  return {
    dump: () => db,

    async getUserByEmail(email) {
      const id = db.emails[email];
      return id ? { ...db.users[id] } : null;
    },
    async getUser(id) { return db.users[id] ? { ...db.users[id] } : null; },
    async createUser(u) { db.users[u.id] = { ...u }; db.emails[u.email] = u.id; },
    async updateUser(id, patch) { if (db.users[id]) Object.assign(db.users[id], patch); },
    async deleteUser(id) {
      const u = db.users[id];
      if (!u) return;
      delete db.emails[u.email];
      delete db.users[id];
    },

    async getCode(email) { return db.codes[email] ? { ...db.codes[email] } : null; },
    async putCode(email, c) { db.codes[email] = { ...c }; },
    async deleteCode(email) { delete db.codes[email]; },

    async putSession(tokenHash, userId) { db.sessions[tokenHash] = userId; },
    async getSession(tokenHash) { return db.sessions[tokenHash] || null; },
    async deleteSession(tokenHash) { delete db.sessions[tokenHash]; },
    async deleteUserSessions(userId) {
      for (const [k, v] of Object.entries(db.sessions)) if (v === userId) delete db.sessions[k];
    },

    async bindConn(conn, userId) {
      db.conns[conn] = { uid: userId, lids: (db.conns[conn] && db.conns[conn].lids) || [] };
    },
    async getConnUser(conn) { return db.conns[conn] ? db.conns[conn].uid : null; },
    async userConns(userId) {
      return Object.entries(db.conns).filter(([, c]) => c.uid === userId).map(([k]) => k);
    },
    async unbindConn(conn) {
      const c = db.conns[conn];
      if (!c) return;
      for (const lid of c.lids) delete subsOf(lid)[conn];
      delete db.conns[conn];
    },
    async subscribe(conn, listIds) {
      const c = db.conns[conn] || (db.conns[conn] = { uid: null, lids: [] });
      for (const lid of listIds) {
        subsOf(lid)[conn] = true;
        if (!c.lids.includes(lid)) c.lids.push(lid);
      }
    },
    async unsubscribe(conn, listIds) {
      const c = db.conns[conn];
      for (const lid of listIds) delete subsOf(lid)[conn];
      if (c) c.lids = c.lids.filter((l) => !listIds.includes(l));
    },
    async subscribers(listId) { return Object.keys(subsOf(listId)); },
    async dropSubs(listId, conns) { for (const c of conns) delete subsOf(listId)[c]; },

    async userLists(userId) {
      return Object.keys(db.members)
        .filter((lid) => db.members[lid][userId] && db.lists[lid])
        .map((lid) => ({ id: lid, rev: db.lists[lid].rev }));
    },
    async isMember(listId, userId) { return !!membersOf(listId)[userId]; },
    async addMember(listId, userId) { membersOf(listId)[userId] = true; },
    async removeMember(listId, userId) {
      delete membersOf(listId)[userId];
      if (!Object.keys(membersOf(listId)).length) {
        delete db.lists[listId];
        delete db.items[listId];
        delete db.members[listId];
      }
    },
    async memberEmails(listId) {
      return Object.keys(membersOf(listId)).map((uid) => db.users[uid] && db.users[uid].email).filter(Boolean).sort();
    },
    async listRev(listId) { return db.lists[listId] ? db.lists[listId].rev : null; },
    async getListKey(listId) { return db.lists[listId] ? db.lists[listId].key || null : null; },
    async setListKey(listId, keyHash) { if (db.lists[listId]) db.lists[listId].key = keyHash; },

    async readChanges(listId, since) {
      const l = db.lists[listId];
      if (!l) return null;
      return {
        id: listId,
        rev: l.rev,
        meta: l.data,
        items: Object.entries(itemsOf(listId))
          .filter(([, it]) => it.rev > since)
          .map(([id, it]) => ({ id, rev: it.rev, data: it.del ? null : it.data, del: it.del })),
      };
    },
    async writeChanges(listId, { meta, items, owner, ts }) {
      const l = db.lists[listId] || (db.lists[listId] = { owner, key: null, rev: 0, data: null, ts });
      l.rev += 1;
      l.ts = ts;
      if (meta) l.data = meta;
      const store = itemsOf(listId);
      for (const it of items) {
        const del = it.data === null || it.data === undefined;
        store[it.id] = { rev: l.rev, data: del ? null : it.data, del, ts };
      }
      return l.rev;
    },
  };
}

module.exports = { createMemoryStore };
