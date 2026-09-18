import { test } from 'bun:test'

const SATUSEHAT_SANDBOX_AUTH_URL =
  'https://api-satusehat-stg.dto.kemkes.go.id/oauth2/v1/accesstoken'
const SATUSEHAT_SANDBOX_FHIR_URL =
  'https://api-satusehat-stg.dto.kemkes.go.id/fhir-r4/v1'

type TokenResponse = {
  access_token?: string
}

type OrganizationResponse = {
  resourceType?: string
  id?: string
  name?: string
  [key: string]: unknown
}

function log(
  level: 'debug' | 'info' | 'error' | 'success',
  event: string,
  data: Record<string, unknown> = {},
) {
  console.log(JSON.stringify({ level, event, ...data }))
}

function requiredEnv(name: string) {
  const value = process.env[name]

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }

  return value
}

test('connects to SATUSEHAT sandbox with Organization A', async () => {
  const organizationId = requiredEnv('SSP_ORG_A_ID')
  const clientId = requiredEnv('SSP_ORG_A_CLIENT_ID')
  const clientSecret = requiredEnv('SSP_ORG_A_CLIENT_SECRET')
  const organizationName = process.env.SSP_ORG_A_NAME ?? 'Organization A'

  log('debug', 'satusehat_config_loaded', {
    environment: process.env.SSP_ENV ?? 'sandbox',
    organizationId,
    organizationName,
  })

  const form = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
  })

  log('info', 'satusehat_token_request_started')
  const tokenResponse = await fetch(
    `${SATUSEHAT_SANDBOX_AUTH_URL}?grant_type=client_credentials`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form,
      signal: AbortSignal.timeout(15_000),
    },
  )

  const tokenBody = (await tokenResponse.json()) as TokenResponse

  if (!tokenResponse.ok || !tokenBody.access_token) {
    log('error', 'satusehat_token_request_failed', {
      status: tokenResponse.status,
      response: tokenBody,
    })
    throw new Error(
      `SATUSEHAT token request failed with HTTP ${tokenResponse.status}`,
    )
  }

  log('success', 'satusehat_token_received', { status: tokenResponse.status })

  log('info', 'satusehat_organization_request_started', { organizationId })
  const organizationResponse = await fetch(
    `${SATUSEHAT_SANDBOX_FHIR_URL}/Organization/${organizationId}`,
    {
      headers: {
        Accept: 'application/fhir+json',
        Authorization: `Bearer ${tokenBody.access_token}`,
      },
      signal: AbortSignal.timeout(15_000),
    },
  )

  if (!organizationResponse.ok) {
    const response = await organizationResponse.text()
    log('error', 'satusehat_organization_request_failed', {
      status: organizationResponse.status,
      response,
    })
    throw new Error(
      `SATUSEHAT Organization request failed with HTTP ${organizationResponse.status}`,
    )
  }

  const organizationBody =
    (await organizationResponse.json()) as OrganizationResponse

  log('success', 'satusehat_organization_received', {
    data: organizationBody,
  })

  log('success', 'satusehat_connection_verified', {
    organizationId,
    status: organizationResponse.status,
  })
})
