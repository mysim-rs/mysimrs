import { getSatusehatCredentials } from '#/config/account-seed'
import { logger } from '#/lib/logger'

import type { SatusehatOrganization } from '#/config/account-seed'

type JsonObject = Record<string, unknown>

type TokenCacheEntry = {
  accessToken: string
  expiresAt: number
}

type SatusehatResponse = {
  body: JsonObject
  status: number
}

function remoteErrorMessage(body: JsonObject) {
  const issues = body.issue
  if (Array.isArray(issues)) {
    const messages = issues.flatMap((issue) => {
      if (!issue || typeof issue !== 'object') return []

      const issueObject = issue as JsonObject
      const details = issueObject.details
      if (details && typeof details === 'object') {
        const text = (details as JsonObject).text
        if (typeof text === 'string' && text.trim()) return [text]

        const coding = (details as JsonObject).coding
        if (Array.isArray(coding)) {
          const displays = coding.flatMap((item) => {
            if (item && typeof item === 'object') {
              const display = (item as JsonObject).display
              if (typeof display === 'string' && display.trim()) return [display]
            }
            return []
          })
          if (displays.length > 0) return displays
        }
      }

      const diagnostics = issueObject.diagnostics
      return typeof diagnostics === 'string' && diagnostics.trim()
        ? [diagnostics]
        : []
    })

    if (messages.length > 0) return messages.join('; ')
  }

  const fault = body.fault
  if (fault && typeof fault === 'object') {
    const faultstring = (fault as JsonObject).faultstring
    if (typeof faultstring === 'string' && faultstring.trim()) return faultstring
  }

  for (const key of ['message', 'error', 'error_description', 'description'] as const) {
    const message = body[key]
    if (typeof message === 'string' && message.trim()) return message
  }

  return undefined
}

const tokenCache = new Map<SatusehatOrganization, TokenCacheEntry>()

async function getAccessToken(
  organization: SatusehatOrganization,
): Promise<string> {
  const cached = tokenCache.get(organization)

  if (cached && cached.expiresAt > Date.now() + 60_000) {
    return cached.accessToken
  }

  const credentials = getSatusehatCredentials(organization)
  logger.info('satusehat.token_request_started', { organization })

  const response = await fetch(
    `${credentials.authUrl}/accesstoken?grant_type=client_credentials`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: credentials.clientId,
        client_secret: credentials.clientSecret,
      }),
      signal: AbortSignal.timeout(15_000),
    },
  )

  const body = (await response.json()) as {
    access_token?: string
    expires_in?: number
  }

  if (!response.ok || !body.access_token) {
    logger.error('satusehat.token_request_failed', {
      organization,
      status: response.status,
    })
    throw new Error('SATUSEHAT authentication failed')
  }

  tokenCache.set(organization, {
    accessToken: body.access_token,
    expiresAt: Date.now() + (body.expires_in ?? 900) * 1000,
  })

  logger.success('satusehat.token_received', {
    organization,
    status: response.status,
  })

  return body.access_token
}

async function requestPatient(
  organization: SatusehatOrganization,
  method: 'POST' | 'PUT',
  body: JsonObject,
  patientId?: string,
): Promise<SatusehatResponse> {
  const credentials = getSatusehatCredentials(organization)
  const accessToken = await getAccessToken(organization)
  const path = patientId ? `/Patient/${patientId}` : '/Patient'

  logger.info('satusehat.patient_request_started', {
    organization,
    method,
    path,
  })

  const response = await fetch(`${credentials.fhirUrl}${path}`, {
    method,
    headers: {
      Accept: 'application/fhir+json',
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  })

  if (response.status === 401) {
    tokenCache.delete(organization)
  }

  const responseText = await response.text()
  let responseBody: JsonObject = {}
  try {
    const parsed = JSON.parse(responseText)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      responseBody = parsed as JsonObject
    }
  } catch {
    responseBody = responseText ? { message: responseText } : {}
  }

  if (!response.ok) {
    const message = remoteErrorMessage(responseBody)
    logger.error('satusehat.patient_request_failed', {
      organization,
      method,
      path,
      status: response.status,
      remoteMessage: message,
    })
    throw new Error(
      `SATUSEHAT Patient request failed with HTTP ${response.status}${message ? `: ${message}` : ''}`,
    )
  }

  logger.success('satusehat.patient_request_succeeded', {
    organization,
    method,
    path,
    status: response.status,
  })

  return { body: responseBody, status: response.status }
}

async function requestEncounter(
  organization: SatusehatOrganization,
  method: 'POST' | 'PUT',
  body: JsonObject,
  encounterId?: string,
): Promise<SatusehatResponse> {
  const credentials = getSatusehatCredentials(organization)
  const accessToken = await getAccessToken(organization)
  const path = encounterId ? `/Encounter/${encounterId}` : '/Encounter'

  logger.info('satusehat.encounter_request_started', {
    organization,
    method,
    path,
  })

  const response = await fetch(`${credentials.fhirUrl}${path}`, {
    method,
    headers: {
      Accept: 'application/fhir+json',
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  })

  if (response.status === 401) {
    tokenCache.delete(organization)
  }

  const responseText = await response.text()
  let responseBody: JsonObject = {}
  try {
    const parsed = JSON.parse(responseText)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      responseBody = parsed as JsonObject
    }
  } catch {
    responseBody = responseText ? { message: responseText } : {}
  }

  if (!response.ok) {
    const message = remoteErrorMessage(responseBody)
    logger.error('satusehat.encounter_request_failed', {
      organization,
      method,
      path,
      status: response.status,
      remoteMessage: message,
    })
    throw new Error(
      `SATUSEHAT Encounter request failed with HTTP ${response.status}${message ? `: ${message}` : ''}`,
    )
  }

  logger.success('satusehat.encounter_request_succeeded', {
    organization,
    method,
    path,
    status: response.status,
  })

  return { body: responseBody, status: response.status }
}

export async function requestFhirResource(
  organization: SatusehatOrganization,
  resourceType: string,
  method: 'POST' | 'PUT' | 'GET',
  body?: JsonObject,
  resourceId?: string,
): Promise<SatusehatResponse> {
  const credentials = getSatusehatCredentials(organization)
  const accessToken = await getAccessToken(organization)
  const path = resourceId ? `/${resourceType}/${resourceId}` : `/${resourceType}`

  logger.info('satusehat.resource_request_started', {
    organization,
    resourceType,
    method,
    path,
  })

  const response = await fetch(`${credentials.fhirUrl}${path}`, {
    method,
    headers: {
      Accept: 'application/fhir+json',
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15_000),
  })

  if (response.status === 401) {
    tokenCache.delete(organization)
  }

  const responseText = await response.text()
  let responseBody: JsonObject = {}
  try {
    const parsed = JSON.parse(responseText)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      responseBody = parsed as JsonObject
    }
  } catch {
    responseBody = responseText ? { message: responseText } : {}
  }

  if (!response.ok) {
    const message = remoteErrorMessage(responseBody)
    logger.error('satusehat.resource_request_failed', {
      organization,
      resourceType,
      method,
      path,
      status: response.status,
      remoteMessage: message,
    })
    throw new Error(
      `SATUSEHAT ${resourceType} request failed with HTTP ${response.status}${message ? `: ${message}` : ''}`,
    )
  }

  logger.success('satusehat.resource_request_succeeded', {
    organization,
    resourceType,
    method,
    path,
    status: response.status,
  })

  return { body: responseBody, status: response.status }
}

export function createSatusehatObservation(
  organization: SatusehatOrganization,
  observation: JsonObject,
) {
  return requestFhirResource(organization, 'Observation', 'POST', observation)
}

export function createSatusehatCondition(
  organization: SatusehatOrganization,
  condition: JsonObject,
) {
  return requestFhirResource(organization, 'Condition', 'POST', condition)
}

export function createSatusehatMedication(
  organization: SatusehatOrganization,
  medication: JsonObject,
) {
  return requestFhirResource(organization, 'Medication', 'POST', medication)
}

export function createSatusehatMedicationRequest(
  organization: SatusehatOrganization,
  medicationRequest: JsonObject,
) {
  return requestFhirResource(organization, 'MedicationRequest', 'POST', medicationRequest)
}

export function updateSatusehatMedicationRequest(
  organization: SatusehatOrganization,
  medicationRequestId: string,
  medicationRequest: JsonObject,
) {
  return requestFhirResource(organization, 'MedicationRequest', 'PUT', medicationRequest, medicationRequestId)
}

export function createSatusehatMedicationDispense(
  organization: SatusehatOrganization,
  medicationDispense: JsonObject,
) {
  return requestFhirResource(organization, 'MedicationDispense', 'POST', medicationDispense)
}

export function createSatusehatServiceRequest(
  organization: SatusehatOrganization,
  serviceRequest: JsonObject,
) {
  return requestFhirResource(organization, 'ServiceRequest', 'POST', serviceRequest)
}

export function createSatusehatProcedure(
  organization: SatusehatOrganization,
  procedure: JsonObject,
) {
  return requestFhirResource(organization, 'Procedure', 'POST', procedure)
}

export function createSatusehatEncounter(
  organization: SatusehatOrganization,
  encounter: JsonObject,
) {
  return requestEncounter(organization, 'POST', encounter)
}

export function updateSatusehatEncounter(
  organization: SatusehatOrganization,
  encounterId: string,
  encounter: JsonObject,
) {
  return requestEncounter(organization, 'PUT', encounter, encounterId)
}

export function createSatusehatLocation(
  organization: SatusehatOrganization,
  location: JsonObject,
) {
  return requestFhirResource(organization, 'Location', 'POST', location)
}

export function updateSatusehatLocation(
  organization: SatusehatOrganization,
  locationId: string,
  location: JsonObject,
) {
  return requestFhirResource(organization, 'Location', 'PUT', location, locationId)
}

export function getSatusehatLocationById(
  organization: SatusehatOrganization,
  locationId: string,
) {
  return requestFhirResource(organization, 'Location', 'GET', undefined, locationId)
}

export async function getSatusehatOrganization(
  organization: SatusehatOrganization,
  orgId?: string,
): Promise<JsonObject | undefined> {
  const credentials = getSatusehatCredentials(organization)
  const targetId = orgId || credentials.organizationId
  const accessToken = await getAccessToken(organization)
  const path = `/Organization/${targetId}`

  logger.info('satusehat.organization_request_started', {
    organization,
    organizationId: targetId,
  })

  const response = await fetch(`${credentials.fhirUrl}${path}`, {
    method: 'GET',
    headers: {
      Accept: 'application/fhir+json',
      Authorization: `Bearer ${accessToken}`,
    },
    signal: AbortSignal.timeout(15_000),
  })

  if (response.status === 401) {
    tokenCache.delete(organization)
  }

  if (!response.ok) {
    return undefined
  }

  return (await response.json()) as JsonObject
}

export function updateSatusehatOrganization(
  organization: SatusehatOrganization,
  orgId: string,
  orgPayload: JsonObject,
) {
  return requestFhirResource(organization, 'Organization', 'PUT', orgPayload, orgId)
}

export function createSatusehatPatient(
  organization: SatusehatOrganization,
  patient: JsonObject,
) {
  return requestPatient(organization, 'POST', patient)
}

export function updateSatusehatPatient(
  organization: SatusehatOrganization,
  patientId: string,
  patient: JsonObject,
) {
  return requestPatient(organization, 'PUT', patient, patientId)
}

export async function getSatusehatPatientByIdentifier(
  organization: SatusehatOrganization,
  system: string,
  value: string,
): Promise<JsonObject | undefined> {
  const credentials = getSatusehatCredentials(organization)
  const accessToken = await getAccessToken(organization)
  const path = `/Patient?identifier=${encodeURIComponent(`${system}|${value}`)}`

  logger.info('satusehat.patient_search_started', {
    organization,
    system,
    path,
  })

  const response = await fetch(`${credentials.fhirUrl}${path}`, {
    method: 'GET',
    headers: {
      Accept: 'application/fhir+json',
      Authorization: `Bearer ${accessToken}`,
    },
    signal: AbortSignal.timeout(15_000),
  })

  if (response.status === 401) {
    tokenCache.delete(organization)
  }

  if (!response.ok) {
    logger.warn('satusehat.patient_search_failed', {
      organization,
      path,
      status: response.status,
    })
    return undefined
  }

  const data = (await response.json()) as {
    entry?: Array<{ resource?: JsonObject }>
  }

  if (Array.isArray(data.entry) && data.entry.length > 0 && data.entry[0]?.resource) {
    logger.success('satusehat.patient_search_succeeded', {
      organization,
      path,
      found: true,
    })
    return data.entry[0].resource
  }

  logger.info('satusehat.patient_search_succeeded', {
    organization,
    path,
    found: false,
  })
  return undefined
}

export function getSatusehatPatientByNik(
  organization: SatusehatOrganization,
  nik: string,
) {
  return getSatusehatPatientByIdentifier(
    organization,
    'https://fhir.kemkes.go.id/id/nik',
    nik,
  )
}

export function getSatusehatPatientByNikIbu(
  organization: SatusehatOrganization,
  nikIbu: string,
) {
  return getSatusehatPatientByIdentifier(
    organization,
    'https://fhir.kemkes.go.id/id/nik-ibu',
    nikIbu,
  )
}

export async function getSatusehatPatientByDemographics(
  organization: SatusehatOrganization,
  params: { name: string; birthDate: string; gender?: string },
): Promise<JsonObject | undefined> {
  const credentials = getSatusehatCredentials(organization)
  const accessToken = await getAccessToken(organization)
  const query = new URLSearchParams({
    name: params.name,
    birthdate: params.birthDate,
  })
  if (params.gender && params.gender !== 'unknown' && params.gender !== 'other') {
    query.set('gender', params.gender)
  }
  const path = `/Patient?${query.toString()}`

  logger.info('satusehat.patient_demographics_search_started', {
    organization,
    params,
    path,
  })

  const response = await fetch(`${credentials.fhirUrl}${path}`, {
    method: 'GET',
    headers: {
      Accept: 'application/fhir+json',
      Authorization: `Bearer ${accessToken}`,
    },
    signal: AbortSignal.timeout(15_000),
  })

  if (response.status === 401) {
    tokenCache.delete(organization)
  }

  if (!response.ok) {
    return undefined
  }

  const data = (await response.json()) as {
    entry?: Array<{ resource?: JsonObject }>
  }

  if (Array.isArray(data.entry) && data.entry.length > 0 && data.entry[0]?.resource) {
    return data.entry[0].resource
  }

  return undefined
}

