import { resolve } from 'node:path'
import { migrate } from 'drizzle-orm/postgres-js/migrator'

/** Apply pending migrations when the server starts. */
export default defineNitroPlugin(async () => {
  if (!process.env.DATABASE_URL?.trim()) {
    console.warn('[db] DATABASE_URL is not set: the app cannot store anything. Add your Supabase connection string to .env.')
    return
  }
  try {
    await migrate(useDB(), { migrationsFolder: resolve('drizzle') })
  }
  catch (e) {
    console.error('[db] Migrations failed:', (e as Error).message)
  }
})
