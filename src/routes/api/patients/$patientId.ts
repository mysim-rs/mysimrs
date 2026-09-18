import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

import { requireSessionOrganization } from '#/lib/auth-session'
import {
  deletePatient,
  getPatient,
  PatientSyncError,
  patientPayloadSchema,
  updatePatient,
} from '#/services/patient.service'

function errorResponse(error: unknown) {
  if (error instanceof PatientSyncError) {
    return json(
      { error: error.message, patientId: error.patientId },
      { status: error.status },
    )
  }

  if (error instanceof Error && 'status' in error) {
    return json({ error: error.message }, { status: error.status as number })
  }

  return json({ error: 'Internal server error' }, { status: 500 })
}

export const Route = createFileRoute('/api/patients/$patientId')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          return json({
            data: await getPatient(organization, params.patientId),
          })
        } catch (error) {
          return errorResponse(error)
        }
      },
      PUT: async ({ request, params }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          const parsed = patientPayloadSchema.safeParse(await request.json())

          if (!parsed.success) {
            return json(
              { error: 'Invalid Patient payload', issues: parsed.error.issues },
              { status: 400 },
            )
          }

          return json({
            data: await updatePatient(
              organization,
              params.patientId,
              parsed.data,
            ),
          })
        } catch (error) {
          return errorResponse(error)
        }
      },
      DELETE: async ({ request, params }) => {
        try {
          const { organization } = await requireSessionOrganization(request)
          await deletePatient(organization, params.patientId)
          return new Response(null, { status: 204 })
        } catch (error) {
          return errorResponse(error)
        }
      },
    },
  },
})
