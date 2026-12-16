import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createEmailSender, type EmailPayload, type SmtpOptions } from './email.service.js'

const smtp: SmtpOptions = { host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: 'sender@gmail.com', pass: 'abcdefghijklmnop' } }
const payload: EmailPayload = { from: 'BookStores <sender@gmail.com>', to: 'reader@example.com', subject: 'BookStores · Kiểm thử SMTP', html: '<p>Hello</p>' }

test('email fallback logs summary and skips SMTP when credentials are missing', async () => {
  const logs: unknown[][] = []
  let transporterCalls = 0
  const send = createEmailSender({ configured: false, smtp, from: payload.from }, () => { transporterCalls += 1; return { sendMail: async () => undefined } }, (...args) => logs.push(args))
  const result = await send(payload)
  assert.deepEqual(result, { sent: false, fallback: true })
  assert.equal(transporterCalls, 0)
  assert.deepEqual(logs, [['[Email Fallback]', { to: payload.to, subject: payload.subject }]])
})

test('production refuses to report a successful verification-email fallback without SMTP credentials', async () => {
  const send = createEmailSender({ configured: false, production: true, smtp, from: payload.from }, () => assert.fail('SMTP is not configured'))
  await assert.rejects(send(payload), (error: unknown) => Boolean(error && typeof error === 'object' && 'code' in error && error.code === 'EMAIL_NOT_CONFIGURED'))
})

test('configured SMTP uses Gmail options and sends the expected recipient and subject', async () => {
  let options: SmtpOptions | undefined
  let sent: EmailPayload | undefined
  const send = createEmailSender({ configured: true, smtp, from: payload.from }, (value) => {
    options = value
    return { sendMail: async (message) => { sent = message } }
  }, () => assert.fail('configured SMTP must not use fallback'))
  const result = await send({ to: payload.to, subject: payload.subject, html: payload.html })
  assert.deepEqual(result, { sent: true, fallback: false })
  assert.deepEqual(options, smtp)
  assert.deepEqual(sent, payload)
})

test('configured SMTP failures are surfaced to the caller', async () => {
  const send = createEmailSender({ configured: true, smtp, from: payload.from }, () => ({ sendMail: async () => { throw new Error('authentication failed') } }))
  await assert.rejects(send(payload), /authentication failed/)
})
