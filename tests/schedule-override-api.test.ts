import { describe, expect, test } from 'bun:test'

import { Route as deleteOverrideRoute } from '#/routes/api/schedules/overrides/delete'
import { Route as overridesRoute } from '#/routes/api/schedules/overrides/index'
import { Route as updateOverrideRoute } from '#/routes/api/schedules/overrides/update'

describe('Schedule Override - API Endpoints', () => {
  test('overrides GET and POST handlers reject unauthenticated calls with 401', async () => {
    const options = overridesRoute.options as unknown as {
      server?: {
        handlers?: {
          GET?: (ctx: { request: Request }) => Promise<Response>
          POST?: (ctx: { request: Request }) => Promise<Response>
        }
      }
    }

    const getHandler = options.server?.handlers?.GET
    const postHandler = options.server?.handlers?.POST
    expect(getHandler).toBeDefined()
    expect(postHandler).toBeDefined()

    if (!getHandler || !postHandler) return

    // Unauthenticated GET request
    const unauthGet = new Request(
      'http://localhost:3000/api/schedules/overrides',
    )
    const getRes = await getHandler({ request: unauthGet })
    expect(getRes.status).toBe(401)

    // Unauthenticated POST request
    const unauthPost = new Request(
      'http://localhost:3000/api/schedules/overrides',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scheduleId: '00000000-0000-0000-0000-000000000000',
          overrideDate: '2026-10-14',
          isClosed: true,
        }),
      },
    )
    const postRes = await postHandler({ request: unauthPost })
    expect(postRes.status).toBe(401)
  }, 20000)

  test('update and delete override route handlers reject unauthenticated calls with 401', async () => {
    const updateOptions = updateOverrideRoute.options as unknown as {
      server?: {
        handlers?: { PUT?: (ctx: { request: Request }) => Promise<Response> }
      }
    }
    const deleteOptions = deleteOverrideRoute.options as unknown as {
      server?: {
        handlers?: { POST?: (ctx: { request: Request }) => Promise<Response> }
      }
    }

    const putHandler = updateOptions.server?.handlers?.PUT
    const deleteHandler = deleteOptions.server?.handlers?.POST
    expect(putHandler).toBeDefined()
    expect(deleteHandler).toBeDefined()

    if (!putHandler || !deleteHandler) return

    const unauthPut = new Request(
      'http://localhost:3000/api/schedules/overrides/update',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: '00000000-0000-0000-0000-000000000000',
          isClosed: true,
        }),
      },
    )
    const putRes = await putHandler({ request: unauthPut })
    expect(putRes.status).toBe(401)

    const unauthDelete = new Request(
      'http://localhost:3000/api/schedules/overrides/delete',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: '00000000-0000-0000-0000-000000000000',
        }),
      },
    )
    const deleteRes = await deleteHandler({ request: unauthDelete })
    expect(deleteRes.status).toBe(401)
  }, 20000)
})
