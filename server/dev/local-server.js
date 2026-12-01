'use strict';

/**
 * Локальный сервер синхронизации для разработки и проверки без Yandex Cloud.
 * Та же логика (../function/core.js), база в памяти (сохраняется в dev-data.json),
 * письма с кодами печатаются в консоль.
 *
 *   cd server/dev && npm install && node local-server.js
 *   → ws://localhost:8787/ws   (в приложении: VITE_SYNC_URL=ws://localhost:8787/ws)
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { createCore } = require('../function/core');
const { createMemoryStore } = require('./memory-store');

const PORT = Number(process.env.PORT) || 8787;
const DATA_FILE = path.join(__dirname, 'dev-data.json');

let initial = null;
try { initial = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch { /* первый запуск */ }
const store = createMemoryStore(initial);
// Соединения прошлого запуска уже не живы
store.dump().conns = {};
store.dump().subs = {};

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => fs.writeFile(DATA_FILE, JSON.stringify(store.dump(), null, 1), () => {}), 300);
}

const sockets = new Map(); // connectionId → ws

const core = createCore({
  store,
  async send(conn, payload) {
    const ws = sockets.get(conn);
    if (!ws || ws.readyState !== ws.OPEN) return false;
    ws.send(JSON.stringify(payload));
    return true;
  },
  async mail(to, subject, text) {
    console.log(`\n📧 Письмо для ${to}\n   ${subject}\n   ${text.split('\n')[0]}\n`);
  },
});

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Списки.Заметки — локальный сервер синхронизации. WebSocket: /ws');
});
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  const conn = crypto.randomBytes(9).toString('base64url');
  sockets.set(conn, ws);
  console.log(`+ ${conn}`);

  ws.on('message', async (data) => {
    let msg = null;
    try { msg = JSON.parse(String(data)); } catch { /* неверный JSON */ }
    try {
      const reply = await core.onMessage(conn, msg);
      if (msg && msg.t !== 'ping') console.log(`  ${conn} ${msg.t} → ${reply.t}${reply.code ? ` (${reply.code})` : ''}`);
      if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(reply));
      save();
    } catch (e) {
      console.error(e);
      ws.send(JSON.stringify({ t: 'err', rid: msg && msg.rid, code: 'server', msg: 'Ошибка сервера' }));
    }
  });

  ws.on('close', async () => {
    sockets.delete(conn);
    await core.onDisconnect(conn);
    console.log(`- ${conn}`);
    save();
  });
});

server.listen(PORT, () => {
  console.log(`Локальный сервер синхронизации: ws://localhost:${PORT}/ws`);
});
