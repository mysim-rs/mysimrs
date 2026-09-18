import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { tanstackStartCookies } from 'better-auth/tanstack-start'

import { db } from '#/db'

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: 'pg' }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 3,
  },
  user: {
    additionalFields: {
      role: {
        type: 'string',
        required: true,
        defaultValue: 'pending',
        input: false,
      },
      satusehatOrganization: {
        type: 'string',
        required: true,
        defaultValue: 'unassigned',
        input: false,
      },
    },
  },
  plugins: [tanstackStartCookies()],
})
