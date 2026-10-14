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

export class DoctorAuthorizationError extends Error {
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

export async function requireDoctorSessionOrganization(request: Request) {
  const authContext = await requireSessionOrganization(request)
  const role =
    'role' in authContext.session.user &&
    typeof authContext.session.user.role === 'string'
      ? authContext.session.user.role
      : undefined

  if (role !== 'dokter') {
    logger.warn('api.doctor_access_denied', {
      userId: authContext.session.user.id,
      role,
    })
    throw new DoctorAuthorizationError('Doctor access is required')
  }

  return { ...authContext, doctorId: authContext.session.user.id }
}

export function handleApiError(
  error: unknown,
  fallbackMessage = 'Internal server error',
) {
  if (
    error instanceof AuthenticationError ||
    error instanceof OrganizationAssignmentError
  ) {
    return {
      body: { error: error.message },
      status: error.status,
    }
  }

  if (
    error instanceof Error &&
    'status' in error &&
    typeof (error as Record<string, unknown>).status === 'number'
  ) {
    return {
      body: { error: error.message },
      status: (error as Record<string, unknown>).status as number,
    }
  }

  return {
    body: {
      error: error instanceof Error ? error.message : fallbackMessage,
    },
    status: 500,
  }
}
