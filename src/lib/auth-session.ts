import { z } from 'zod'

import { auth } from '#/lib/auth'
import { logger } from './logger'

const organizationSchema = z.enum(['A', 'B'])

export type SatusehatOrganization = z.infer<typeof organizationSchema>

export class AuthenticationError extends Error {
  status = 401
}

export class OrganizationAssignmentError extends Error {
  status = 403
}

export async function requireSessionOrganization(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })

  if (!session) {
    logger.warn('api.authentication_required')
    throw new AuthenticationError('Authentication is required')
  }

  const organization = organizationSchema.safeParse(
    (session.user as { satusehatOrganization?: unknown }).satusehatOrganization,
  )

  if (!organization.success) {
    logger.warn('api.organization_assignment_missing', {
      userId: session.user.id,
    })
    throw new OrganizationAssignmentError(
      'User is not assigned to a SATUSEHAT organization',
    )
  }

  return { session, organization: organization.data }
}
