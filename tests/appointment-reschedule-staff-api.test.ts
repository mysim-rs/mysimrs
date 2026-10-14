import { expect, mock, test } from 'bun:test'

mock.module('#/lib/auth-session', () => ({
  requireSessionOrganization: async () => ({
    session: { user: { id: 'unauthorized-staff', role: 'dokter' } },
    organization: 'A',
  }),
}))

// Auth boundary must be mocked before route module loads.
const { Route } = await import('#/routes/api/encounters/staff-reschedule')
const handlers = (
  Route.options as unknown as {
    server?: {
      handlers?: {
        GET?: (context: { request: Request }) => Promise<Response>
        POST?: (context: { request: Request }) => Promise<Response>
      }
    }
  }
).server?.handlers

test('staff without reschedule permission cannot list or move appointments', async () => {
  expect(handlers?.GET).toBeDefined()
  expect(handlers?.POST).toBeDefined()
  if (!handlers?.GET || !handlers.POST) return

  const listResponse = await handlers.GET({
    request: new Request('http://localhost/api/encounters/staff-reschedule'),
  })
  const moveResponse = await handlers.POST({
    request: new Request('http://localhost/api/encounters/staff-reschedule', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    }),
  })

  expect(listResponse.status).toBe(403)
  expect(moveResponse.status).toBe(403)
  expect(await listResponse.json()).toEqual({
    error: 'Staf tidak berwenang memindahkan kunjungan',
  })
})
