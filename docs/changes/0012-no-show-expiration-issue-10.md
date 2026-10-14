# No-Show Expiration (Issue #10)

Added a Vercel Cron Job that runs every five minutes and expires only `planned` ambulatory encounters after the effective Practice Session end. Override end times take precedence; comparisons use each tenant's configured IANA time zone (`Asia/Jakarta` for both current tenants). Arrived and later statuses remain unchanged.

The endpoint requires `CRON_SECRET`; configure it in the Vercel deployment environment so Cron requests authenticate with `Authorization: Bearer $CRON_SECRET`.

Added database-backed coverage for before, exact-boundary, after, override, status, and tenant-isolation behavior.
