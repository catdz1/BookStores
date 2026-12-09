import { app } from './app.js'
import { env } from './config/env.js'
import { prisma } from './lib/prisma.js'
import { startPaymentExpiryJob } from './jobs/expire-pending-payments.js'

const stopPaymentExpiryJob = startPaymentExpiryJob()
const server = app.listen(env.PORT, () => {
  console.info(`BookStores API listening on port ${env.PORT}`)
})

async function shutdown(signal: string) {
  console.info(`${signal} received; closing server`)
  server.close(async () => {
    stopPaymentExpiryJob()
    await prisma.$disconnect()
    process.exit(0)
  })
  setTimeout(() => process.exit(1), 10_000).unref()
}

process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))
