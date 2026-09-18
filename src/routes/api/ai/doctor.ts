import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { resolveTenantFromHost } from '#/lib/tenant'
import {
  runDoctorAiAgentGraph,
  type DoctorEncounterContext,
  type DoctorHospitalContext,
} from '#/services/doctor-ai'

const doctorChatPostSchema = z.object({
  message: z.string().min(1),
  encounter: z
    .object({
      encounterId: z.string(),
      patientName: z.string(),
      queueNumber: z.string(),
      patientNik: z.string().optional(),
      locationName: z.string().optional(),
      gender: z.string().optional(),
      birthDate: z.string().optional(),
    })
    .nullable()
    .optional(),
  hospital: z
    .object({
      organization: z.enum(['A', 'B', 'C']).optional(),
      hospitalName: z.string().optional(),
      doctorName: z.string().optional(),
      poliName: z.string().optional(),
      poliIdentifier: z.string().optional(),
    })
    .optional(),
})

export const Route = createFileRoute('/api/ai/doctor')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const url = new URL(request.url)
          const hostHeader =
            request.headers.get('x-forwarded-host') || request.headers.get('host')
          const tenant = resolveTenantFromHost(hostHeader || url.hostname, url.searchParams)

          const body = await request.json()
          const parsed = doctorChatPostSchema.safeParse(body)

          if (!parsed.success) {
            return json(
              { error: 'Invalid doctor AI payload', details: parsed.error.format() },
              { status: 400 },
            )
          }

          const hospitalContext: DoctorHospitalContext = {
            organization: (parsed.data.hospital?.organization as any) || tenant.organization,
            hospitalName: parsed.data.hospital?.hospitalName || tenant.name,
            doctorName: parsed.data.hospital?.doctorName || 'dr. Spesialis Jaga',
            poliName: parsed.data.hospital?.poliName || 'Poliklinik Umum',
            poliIdentifier: parsed.data.hospital?.poliIdentifier || 'POLI-UMUM',
          }

          const result = await runDoctorAiAgentGraph({
            userInput: parsed.data.message,
            encounter: parsed.data.encounter || null,
            hospital: hospitalContext,
            useLiveModel: true,
          })

          return json({
            data: result,
          })
        } catch (error) {
          return json(
            {
              error:
                error instanceof Error
                  ? error.message
                  : 'Failed to process Doctor AI request',
            },
            { status: 500 },
          )
        }
      },
    },
  },
})
