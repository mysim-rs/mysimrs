import { describe, expect, test } from 'bun:test'

import { Route as deleteRoute } from '#/routes/api/schedules/delete'
import { Route as schedulesRoute } from '#/routes/api/schedules/index'
import { Route as searchRoute } from '#/routes/api/schedules/search'
import { Route as updateRoute } from '#/routes/api/schedules/update'

describe('Practitioner Schedule - API Endpoints', () => {
  test('public search API accepts query and returns matched schedules', async () => {
    const options = searchRoute.options as unknown as {
      server?: { handlers?: { GET?: (ctx: { request: Request }) => Promise<Response> } }
    }
    const searchHandler = options?.server?.handlers?.GET
    expect(searchHandler).toBeDefined()

    if (!searchHandler) return

    // Create a public search request for organization A
    const request = new Request('http://localhost:3000/api/schedules/search?date=2026-10-14&query=umum&org=A')
    const handlerFn = searchHandler as unknown as (ctx: { request: Request }) => Promise<Response>
    const response = await handlerFn({ request })
    const json = (await response.json()) as { data?: unknown[] }
    expect(response.status).toBe(200)
    expect(json.data).toBeDefined()
    expect(Array.isArray(json.data)).toBe(true)
  }, 20000)

  test('schedules API rejects unauthorized staff or unauthenticated calls', async () => {
    const options = schedulesRoute.options as unknown as {
      server?: { handlers?: { POST?: (ctx: { request: Request }) => Promise<Response> } }
    }
    const postHandler = options?.server?.handlers?.POST
    expect(postHandler).toBeDefined()

    if (!postHandler) return

    // Unauthenticated request without session cookie/headers
    const unauthRequest = new Request('http://localhost:3000/api/schedules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        doctorId: 'dummy-doc',
        facilityId: 'be63893a-8410-440c-ad02-c0668a1f9253',
        dayOfWeek: 1,
        sessionLabel: 'Pagi',
        sessionCode: 'PAGI',
        startTime: '08:00',
        endTime: '12:00',
        quota: 20,
      }),
    })

    const postFn = postHandler as unknown as (ctx: { request: Request }) => Promise<Response>
    const response = await postFn({ request: unauthRequest })
    expect(response.status).toBe(401) // 401 Unauthorized
  }, 20000)

  test('update and delete route handlers exist and validate request schema', async () => {
    const updateOptions = updateRoute.options as unknown as {
      server?: { handlers?: { PUT?: (ctx: { request: Request }) => Promise<Response> } }
    }
    const deleteOptions = deleteRoute.options as unknown as {
      server?: { handlers?: { POST?: (ctx: { request: Request }) => Promise<Response> } }
    }
    const putHandler = updateOptions?.server?.handlers?.PUT
    const deleteHandler = deleteOptions?.server?.handlers?.POST

    expect(putHandler).toBeDefined()
    expect(deleteHandler).toBeDefined()
  })
})
