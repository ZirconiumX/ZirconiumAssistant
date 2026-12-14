import { createApp, type App } from './app.js'
import { toErrorMessage } from './core/errors.js'

async function main(): Promise<void> {
  let app: App | undefined
  let shuttingDown = false

  const shutdown = async (code: number): Promise<void> => {
    if (shuttingDown) return
    shuttingDown = true
    try {
      await app?.stop()
    } finally {
      process.exit(code)
    }
  }

  app = await createApp({
    onFatal: (error) => {
      console.error(error.message)
      void shutdown(1)
    },
  })

  process.on('SIGINT', () => void shutdown(0))
  process.on('SIGTERM', () => void shutdown(0))

  await app.start()
}

main().catch((error: unknown) => {
  console.error(`Failed to start ZirconiumAssistant: ${toErrorMessage(error)}`)
  process.exit(1)
})
