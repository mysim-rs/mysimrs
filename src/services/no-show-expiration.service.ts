import { sql } from 'drizzle-orm'

import { db } from '#/db'
import type { SatusehatOrganization } from '#/config/account-seed'
import { TENANTS } from '#/lib/tenant'
import { logger } from '#/lib/logger'

type QueryExecutor = Pick<typeof db, 'execute'>

export async function expireNoShowEncounters(
  organization: SatusehatOrganization,
  now = new Date(),
  executor: QueryExecutor = db,
): Promise<number> {
  logger.info('encounter.no_show_expiration_started', { organization })

  try {
    const result = await executor.execute(sql`
      UPDATE encounters AS encounter
      SET status = 'cancelled',
          cancellation_reason = 'Tidak Hadir / No Show',
          updated_at = ${now}
      WHERE encounter.satusehat_organization = ${organization}
        AND encounter.encounter_type = 'ambulatory'
        AND encounter.status = 'planned'
        AND encounter.schedule_id IS NOT NULL
        AND encounter.booking_date IS NOT NULL
        AND EXISTS (
          SELECT 1
          FROM practitioner_schedules AS schedule
          LEFT JOIN schedule_overrides AS schedule_override
            ON schedule_override.schedule_id = schedule.id
            AND schedule_override.override_date = encounter.booking_date
            AND schedule_override.satusehat_organization = ${organization}
          WHERE schedule.id = encounter.schedule_id
            AND schedule.satusehat_organization = ${organization}
            AND (
              (encounter.booking_date || ' ' || COALESCE(schedule_override.end_time, schedule.end_time))::timestamp
              AT TIME ZONE ${TENANTS[organization].timeZone}
            ) < ${now}
        )
      RETURNING encounter.id
    `)

    logger.success('encounter.no_show_expiration_completed', {
      organization,
      count: result.rows.length,
    })
    return result.rows.length
  } catch (error) {
    logger.error('encounter.no_show_expiration_failed', {
      organization,
      error: error instanceof Error ? error.message : String(error),
    })
    throw error
  }
}
