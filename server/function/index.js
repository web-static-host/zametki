'use strict';

/**
 * Точка входа Cloud Function. Обслуживает WebSocket-шлюз Yandex API Gateway:
 * события CONNECT / MESSAGE / DISCONNECT (requestContext.eventType).
 * Вся логика — в core.js, данные — в YDB (store-ydb.js), письма — mailer.js.
 *
 * Переменные окружения функции:
 *   YDB_ENDPOINT, YDB_DATABASE — база YDB Serverless;
 *   SMTP_USER, SMTP_PASS       — почта для писем с кодами.
 * Сервисному аккаунту функции нужны роли ydb.editor и api-gateway.websocketWriter.
 */

const { createCore } = require('./core');
const store = require('./store-ydb');
const { mail } = require('./mailer');

const SEND_URL = 'https://apigateway-connections.api.cloud.yandex.net/apigateways/websocket/v1/connections';

function iamToken(context) {
  const t = context && context.token;
  if (!t) return null;
  return typeof t === 'string' ? t : t.access_token;
}

/** Отправить сообщение в WebSocket-соединение. false — соединения больше нет. */
function makeSend(context) {
  return async (connectionId, payload) => {
    const token = iamToken(context);
    if (!token) return true;
    const res = await fetch(`${SEND_URL}/${encodeURIComponent(connectionId)}:send`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: Buffer.from(JSON.stringify(payload), 'utf8').toString('base64'),
        type: 'TEXT',
      }),
    });
    if (res.ok) return true;
    if (res.status === 404 || res.status === 400) return false;
    console.warn('send failed', res.status, await res.text().catch(() => ''));
    return true;
  };
}

function reply(payload) {
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    isBase64Encoded: false,
  };
}

module.exports.handler = async (event, context) => {
  const rc = (event && event.requestContext) || {};
  const conn = rc.connectionId;
  const core = createCore({ store, send: makeSend(context), mail });

  try {
    if (rc.eventType === 'CONNECT') return { statusCode: 200 };

    if (rc.eventType === 'DISCONNECT') {
      if (conn) await core.onDisconnect(conn);
      return { statusCode: 200 };
    }

    const raw = event.isBase64Encoded
      ? Buffer.from(event.body || '', 'base64').toString('utf8')
      : (event.body || '');
    let msg = null;
    try { msg = JSON.parse(raw); } catch { /* неверный JSON */ }
    return reply(await core.onMessage(conn, msg));
  } catch (e) {
    console.error('handler error', e);
    return reply({ t: 'err', code: 'server', msg: 'Ошибка сервера, повторите позже' });
  }
};
