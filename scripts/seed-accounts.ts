import { auth } from '../src/lib/auth'
import {
  getSatusehatCredentials,
  seedAccounts,
} from '../src/config/account-seed'

const password = process.env.SEED_ACCOUNT_PASSWORD ?? '123'

const context = await auth.$context

for (const account of seedAccounts) {
  const satusehat = getSatusehatCredentials(account.satusehatOrganization)
  const existing = await context.internalAdapter.findUserByEmail(
    account.email,
    {
      includeAccounts: false,
    },
  )

  const user =
    existing?.user ??
    (
      await auth.api.signUpEmail({
        body: {
          email: account.email,
          name: account.name,
          password,
        },
      })
    ).user

  await context.internalAdapter.updateUser(user.id, {
    role: account.role,
    satusehatOrganization: account.satusehatOrganization,
  })

  console.log(
    JSON.stringify({
      level: 'success',
      event: existing ? 'account_updated' : 'account_created',
      email: account.email,
      role: account.role,
      satusehatOrganization: account.satusehatOrganization,
      satusehatOrganizationId: satusehat.organizationId,
    }),
  )
}
