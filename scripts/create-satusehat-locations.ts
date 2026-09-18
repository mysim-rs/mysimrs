import { getSatusehatCredentials } from '../src/config/account-seed'
import type { SatusehatOrganization } from '../src/config/account-seed'

type TokenResponse = {
  access_token?: string
}

type LocationBundle = {
  entry?: Array<{ resource?: { id?: string } }>
}

const log = (
  level: 'info' | 'error' | 'success',
  event: string,
  data: Record<string, unknown> = {},
) => console.log(JSON.stringify({ level, event, ...data }))

const organizations: SatusehatOrganization[] = ['A', 'B']
const locations = [
  { identifier: 'POLI-UMUM', name: 'Poliklinik Umum' },
  { identifier: 'POLI-GIGI', name: 'Poliklinik Gigi' },
  { identifier: 'POLI-ANAK', name: 'Poliklinik Anak' },
  {
    identifier: 'POLI-PENYAKIT-DALAM',
    name: 'Poliklinik Penyakit Dalam',
  },
  { identifier: 'POLI-KEBIDANAN', name: 'Poliklinik Kebidanan' },
]

async function getAccessToken(organization: SatusehatOrganization) {
  const credentials = getSatusehatCredentials(organization)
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
  const body = (await response.json()) as TokenResponse

  if (!response.ok || !body.access_token) {
    throw new Error(
      `Token request failed for Organization ${organization}: HTTP ${response.status}`,
    )
  }

  return { credentials, token: body.access_token }
}

for (const organization of organizations) {
  const { credentials, token } = await getAccessToken(organization)
  const identifierSystem = `http://sys-ids.kemkes.go.id/location/${credentials.organizationId}`
  for (const location of locations) {
    const lookupUrl = new URL(`${credentials.fhirUrl}/Location`)
    lookupUrl.searchParams.set(
      'identifier',
      `${identifierSystem}|${location.identifier}`,
    )

    log('info', 'satusehat_location_lookup_started', {
      organization,
      location: location.name,
    })
    const lookupResponse = await fetch(lookupUrl, {
      headers: {
        Accept: 'application/fhir+json',
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(15_000),
    })

    if (!lookupResponse.ok) {
      throw new Error(
        `Location lookup failed for Organization ${organization}: HTTP ${lookupResponse.status}`,
      )
    }

    const lookupBody = (await lookupResponse.json()) as LocationBundle
    const existingLocation = lookupBody.entry?.[0]?.resource?.id

    if (existingLocation) {
      log('success', 'satusehat_location_already_exists', {
        organization,
        location: location.name,
        locationId: existingLocation,
      })
      continue
    }

    log('info', 'satusehat_location_create_started', {
      organization,
      location: location.name,
    })
    const createResponse = await fetch(`${credentials.fhirUrl}/Location`, {
      method: 'POST',
      headers: {
        Accept: 'application/fhir+json',
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/fhir+json',
      },
      body: JSON.stringify({
        resourceType: 'Location',
        identifier: [{ system: identifierSystem, value: location.identifier }],
        status: 'active',
        name: location.name,
        description: location.name,
        mode: 'instance',
        physicalType: {
          coding: [
            {
              system:
                'http://terminology.hl7.org/CodeSystem/location-physical-type',
              code: 'ro',
              display: 'Room',
            },
          ],
        },
        managingOrganization: {
          reference: `Organization/${credentials.organizationId}`,
        },
      }),
      signal: AbortSignal.timeout(15_000),
    })

    const createBody = (await createResponse.json()) as { id?: string }

    if (!createResponse.ok || !createBody.id) {
      throw new Error(
        `Location creation failed for Organization ${organization}: HTTP ${createResponse.status}`,
      )
    }

    log('success', 'satusehat_location_created', {
      organization,
      location: location.name,
      locationId: createBody.id,
    })
  }
}
