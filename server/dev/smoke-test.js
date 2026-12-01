'use strict';

/**
 * Сквозная проверка протокола на ядре с хранилищем в памяти (без сети):
 * регистрация → код → вход → список → приглашение → мгновенная доставка правки → выход из списка.
 *   node smoke-test.js
 */

const assert = require('assert');
const { createCore } = require('../function/core');
const { createMemoryStore } = require('./memory-store');

const store = createMemoryStore();
const inbox = {};       // почта → последний код
const delivered = {};   // соединение → сообщения, пришедшие «сами»

const core = createCore({
  store,
  async send(conn, payload) { (delivered[conn] = delivered[conn] || []).push(payload); return true; },
  async mail(to, subject, text) { inbox[to] = text.match(/\d{6}/)[0]; },
});

let rid = 0;
const call = (conn, msg) => core.onMessage(conn, { rid: ++rid, ...msg });

(async () => {
  // Регистрация и подтверждение
  let r = await call('c1', { t: 'register', email: 'Mama@Example.ru', password: 'secret123' });
  assert.strictEqual(r.t, 'code_sent');
  r = await call('c1', { t: 'verify', email: 'mama@example.ru', code: '000000' === inbox['mama@example.ru'] ? '111111' : '000000' });
  assert.strictEqual(r.code, 'bad_code');
  r = await call('c1', { t: 'verify', email: 'mama@example.ru', code: inbox['mama@example.ru'] });
  assert.strictEqual(r.t, 'authed');
  const mamaToken = r.token;

  // Повторный вход по паролю и по токену
  r = await call('c9', { t: 'login', email: 'mama@example.ru', password: 'wrong-pass' });
  assert.strictEqual(r.code, 'bad_login');
  r = await call('c9', { t: 'login', email: 'mama@example.ru', password: 'secret123' });
  assert.strictEqual(r.t, 'authed');
  r = await call('c1', { t: 'auth', token: mamaToken });
  assert.strictEqual(r.t, 'authed');

  // Без входа данные недоступны
  r = await call('anon', { t: 'sub', lists: [] });
  assert.strictEqual(r.code, 'unauthorized');

  // Мама создаёт список
  r = await call('c1', { t: 'create', id: 'list0001', meta: { name: 'Продукты', preset: 'quick' },
    items: [{ id: 'it000001', data: { name: 'Молоко', isBought: false } }] });
  assert.deepStrictEqual([r.t, r.rev], ['ack', 1]);

  // Папа регистрируется
  await call('c2', { t: 'register', email: 'papa@example.ru', password: 'secret456' });
  r = await call('c2', { t: 'verify', email: 'papa@example.ru', code: inbox['papa@example.ru'] });
  assert.strictEqual(r.t, 'authed');
  assert.strictEqual(r.lists.length, 0);

  // Чужой список недоступен
  r = await call('c2', { t: 'put', id: 'list0001', items: [{ id: 'x0000001', data: { name: 'взлом' } }] });
  assert.strictEqual(r.code, 'no_access');

  // Мама приглашает папу по почте — папе сразу приходит «added»
  r = await call('c1', { t: 'invite', id: 'list0001', email: 'PAPA@example.ru' });
  assert.strictEqual(r.t, 'ack');
  assert.strictEqual(delivered.c2.at(-1).t, 'added');

  // Папа подписывается и получает весь список
  r = await call('c2', { t: 'sub', lists: [{ id: 'list0001', rev: 0 }] });
  assert.strictEqual(r.lists[0].items[0].data.name, 'Молоко');
  assert.strictEqual(r.lists[0].meta.name, 'Продукты');

  // Мама подписана тоже; папа добавляет пункт — маме приходит мгновенно
  await call('c1', { t: 'sub', lists: [{ id: 'list0001', rev: 1 }] });
  r = await call('c2', { t: 'put', id: 'list0001', items: [{ id: 'it000002', data: { name: 'Хлеб', isBought: false } }] });
  assert.deepStrictEqual([r.t, r.rev], ['ack', 2]);
  const pushed = delivered.c1.at(-1);
  assert.strictEqual(pushed.t, 'sync');
  assert.strictEqual(pushed.lists[0].items[0].data.name, 'Хлеб');
  assert.strictEqual(pushed.lists[0].rev, 2);

  // Удаление пункта доходит как del
  await call('c1', { t: 'put', id: 'list0001', items: [{ id: 'it000001', data: null }] });
  assert.strictEqual(delivered.c2.at(-1).lists[0].items[0].del, true);

  // Ссылка-приглашение
  r = await call('c1', { t: 'share_link', id: 'list0001', key: 'k'.repeat(24) });
  assert.strictEqual(r.t, 'ack');
  await call('c3', { t: 'register', email: 'son@example.ru', password: 'secret789' });
  await call('c3', { t: 'verify', email: 'son@example.ru', code: inbox['son@example.ru'] });
  r = await call('c3', { t: 'join', id: 'list0001', key: 'wrong-key-wrong-key' });
  assert.strictEqual(r.code, 'bad_link');
  r = await call('c3', { t: 'join', id: 'list0001', key: 'k'.repeat(24) });
  assert.strictEqual(r.joined, 'list0001');
  assert.strictEqual(r.lists[0].items.find((i) => i.id === 'it000002').data.name, 'Хлеб');

  r = await call('c1', { t: 'members', id: 'list0001' });
  assert.deepStrictEqual(r.emails, ['mama@example.ru', 'papa@example.ru', 'son@example.ru']);

  // Личное пространство: только своё
  r = await call('c2', { t: 'create', id: 'u_somebody', items: [] });
  assert.strictEqual(r.code, 'no_access');

  // Второе устройство мамы узнаёт о новом списке сразу
  await call('c1b', { t: 'auth', token: mamaToken });
  await call('c1', { t: 'create', id: 'list0002', meta: { name: 'Дача' }, items: [] });
  assert.deepStrictEqual(delivered.c1b.at(-1), { t: 'added', lists: [{ id: 'list0002', rev: 0 }] });
  await call('c1', { t: 'leave', id: 'list0002' });
  assert.deepStrictEqual(delivered.c1b.at(-1), { t: 'removed', id: 'list0002' });

  // Выход из списка: список остаётся у остальных
  r = await call('c3', { t: 'leave', id: 'list0001' });
  assert.strictEqual(r.t, 'ack');
  r = await call('c1', { t: 'members', id: 'list0001' });
  assert.strictEqual(r.emails.length, 2);

  // Сброс пароля
  await call('c4', { t: 'reset_request', email: 'papa@example.ru' });
  r = await call('c4', { t: 'reset', email: 'papa@example.ru', code: inbox['papa@example.ru'], password: 'newpass000' });
  assert.strictEqual(r.t, 'authed');
  r = await call('c5', { t: 'login', email: 'papa@example.ru', password: 'secret456' });
  assert.strictEqual(r.code, 'bad_login');

  // Удаление аккаунта
  r = await call('c4', { t: 'delete_account', password: 'newpass000' });
  assert.strictEqual(r.t, 'ack');
  r = await call('c1', { t: 'members', id: 'list0001' });
  assert.deepStrictEqual(r.emails, ['mama@example.ru']);

  console.log('✔ Все проверки протокола пройдены');
})().catch((e) => {
  console.error('✘', e);
  process.exit(1);
});
