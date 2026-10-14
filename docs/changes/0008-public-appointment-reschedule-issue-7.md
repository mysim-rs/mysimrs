# Public Appointment Reschedule (Issue #7)

Added public rescheduling endpoint requiring NIK, birth date, queue number, encounter ID, and available target schedule/date. Redis limits requests to five attempts per IP per 15 minutes; limiter failure rejects requests. Planned appointments at least three hours before their saved session start can be moved atomically, with old encounter cancellation reason, `rescheduledFromId`, and a new quota-checked queue number.

Migration adds `rescheduled_from_id` and `cancellation_reason` to encounters.
