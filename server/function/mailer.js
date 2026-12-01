'use strict';

/**
 * Отправка писем с кодами через SMTP Яндекс Почты.
 * SMTP_USER — адрес отправителя (almos.app@yandex.com),
 * SMTP_PASS — пароль приложения (id.yandex.ru → Безопасность → Пароли приложений → «Почта»).
 * Обычный пароль от аккаунта здесь не работает.
 */

const nodemailer = require('nodemailer');

let transport = null;

function getTransport() {
  if (!transport) {
    transport = nodemailer.createTransport({
      host: 'smtp.yandex.ru',
      port: 465,
      secure: true,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transport;
}

async function mail(to, subject, text) {
  await getTransport().sendMail({
    from: `"Списки.Заметки" <${process.env.SMTP_USER}>`,
    to,
    subject,
    text,
  });
}

module.exports = { mail };
