# Specification: AI Agent Chat for Multi-Tenant Public Triage and Self-Service

## Problem Statement

Calon pasien dan masyarakat umum yang mengunjungi web rumah sakit seringkali mengalami kesulitan menemukan informasi dokter, mengecek ketersediaan poliklinik, mencari lokasi kamar pasien rawat inap, atau melakukan pendaftaran antrian berobat tanpa harus melewati proses registrasi akun staf atau antre panjang di admisi rumah sakit. Selain itu, sistem SIMRS multi-tenant memerlukan antarmuka publik yang ramah, otomatis terikat ke rumah sakit yang dikunjungi pasien, serta mampu mengeksekusi aksi nyata (seperti registrasi pasien baru dan penerbitan nomor antrian SATUSEHAT) secara aman tanpa membebani petugas admisi.

## Solution

Menyediakan antarmuka **AI Agent Chat** cerdas di halaman depan publik (`/`) pada masing-masing subdomain rumah sakit (misal: `rs-a.domain.com`). AI Agent bertindak sebagai **Agent Tool Harness** yang menggunakan model OpenRouter untuk memandu percakapan pasien dengan *Hospitality Tone*, mengeksekusi service internal SIMRS secara langsung (cek NIK, pendaftaran mandiri pasien baru, jadwal praktek dokter, pembuatan encounter antrian rawat jalan, dan pencarian aman kamar rawat inap), menampilkan komponen interaktif (*Rich Interactive Cards*), serta mendeteksi kegawatdaruratan (*Emergency Escalation*) untuk segera mengarahkan pasien ke IGD.

## User Stories

1. As a prospective patient, I want to be immediately greeted by an AI assistant when I visit the hospital website, so that I can easily ask for help without needing to create an account or log in.
2. As a prospective patient, I want to see quick menu options ("Mau Periksa", "Tanya Jadwal", "Cek Pasien Rawat Inap") upon opening the chat, so that I can quickly initiate my desired workflow.
3. As a prospective patient wanting to register for an outpatient visit, I want to enter my NIK, so that the system can verify my existing medical record in SIMRS and SATUSEHAT.
4. As a prospective patient whose NIK is registered, I want the AI to show my masked name for confirmation, so that I can ensure my identity is correct without exposing full personal details on screen.
5. As a new patient whose NIK is not yet in the system, I want the AI to guide me through a self-registration form inside the chat (asking for Name, Date of Birth, Gender, Address, and Phone Number), so that I can be registered as a master Patient in SIMRS and SATUSEHAT immediately.
6. As a patient registering for an appointment, I want to specify my health complaints and preferred clinic/poliklinik, so that I can be routed to the appropriate specialist.
7. As a patient booking an appointment, I want to view available doctor schedules for today (H-0) or advance booking up to 7 days ahead (H+7), so that I can pick a convenient time slot.
8. As a patient confirming my booking, I want to review all appointment details before final submission, so that I can correct any mistakes.
9. As a patient completing a registration, I want to receive an official Encounter Queue Number and a digital Queue Struk card with a QR Code, so that I have a valid entry pass when arriving at the clinic.
10. As a patient with a digital Queue Struk, I want to be able to download or print the struk, so that I can bring it with me to the hospital.
11. As a visitor asking for doctor schedules, I want to select a poliklinik and view all practicing doctors and their hours, so that I can plan my visit without registering as a patient.
12. As a relative visiting an inpatient, I want to search for the patient's room by providing their Full Name and Date of Birth (or last 4 digits of NIK), so that I can safely find their building and room number without violating patient privacy.
13. As a patient experiencing severe acute symptoms (e.g. severe chest pain, breathing difficulty, heavy bleeding), I want the AI to immediately detect my emergency condition and display direct emergency ambulance/IGD contact buttons, so that I can receive life-saving medical attention without delay.
14. As a hospital staff member, I want to access the internal SIMRS administrative portal via `/login`, so that public visitors and hospital staff have distinct, secure entry points.
15. As a multi-tenant hospital administrator, I want the AI chat on our hospital's subdomain to strictly interact with our own hospital's doctors, facilities, and queues, so that data from other hospitals in the platform remains completely isolated.
16. As a user refreshing the browser during a chat session, I want my ongoing conversation to be retained via localStorage session ID, so that I do not lose my progress mid-registration.
17. As a hospital compliance officer, I want public chat transcripts to be automatically purged after 30 days, so that our hospital complies with medical privacy and data protection laws (UU PDP).
18. As a system operator, I want public chat requests to be rate-limited per IP/session, so that our OpenRouter API usage is protected from spam and denial-of-service attempts.

## Implementation Decisions

- **Multi-Tenant Subdomain Resolution**: The system resolves incoming host headers (e.g., `rs-a.domain.com` or local testing aliases) to the corresponding `Tenant Organization` (e.g., Organization `'A'`). All database queries and tool executions are scoped strictly to this tenant.
- **Agent Tool Harness Architecture**: The AI agent operates as a harness directly invoking internal SIMRS services (`patient.service.ts`, `encounter.service.ts`, `facility.service.ts`). Business logic such as queue number generation and SATUSEHAT FHIR sync remain centralized in existing backend services.
- **OpenRouter LLM Integration**: The agent connects to OpenRouter using a single primary low-latency model (`anthropic/claude-3.5-haiku` or `openai/gpt-4o-mini`) with structured tool definitions and explicit system prompts enforcing *Hospitality Tone* and emergency guardrails.
- **Chat State and Session Persistence**: Sessions are tracked by a `conversation_id` stored in the client's `localStorage`. Serverless requests load and persist message history in PostgreSQL database tables (`chat_sessions` and `chat_messages`), ensuring complete compatibility with Vercel and Netlify serverless runtimes.
- **Rich Interactive UI Widgets**: The chat UI supports structured interactive widgets returned in the streaming response:
  - *Quick Reply Chips* for rapid intent selection.
  - *Self-Registration Form Widget* for new patient data entry.
  - *Doctor Schedule Picker* for interactive date and slot selection.
  - *Digital Queue Struk* with QR code and print/download capabilities.
- **Emergency Escalation Protocol**: The prompt and input pre-screener prioritize red-flag symptoms, bypassing normal queue flow and rendering high-priority emergency IGD contact cards.
- **Data Retention & Privacy**: Chat messages have a 30-day retention policy before scheduled cleanup. Inpatient room lookups enforce dual-factor verification (Name + Date of Birth / 4-digit NIK).
- **Payment Method Scope**: Initial scope is dedicated to General/Self-Pay patients (*Pasien Umum/Mandiri*).

## Testing Decisions

- **Testing Principles**: Tests will focus strictly on external behavior, API contracts, state machine transitions, and tenant boundary enforcement, rather than internal LLM token mechanics.
- **Tested Modules**:
  1. *Subdomain Resolver*: Verification that tenant headers correctly isolate hospital data and prevent cross-tenant leakage.
  2. *Agent Tool Harness*: Integration tests verifying that tool invocations correctly trigger `patient.service` lookups, self-registration, and `createEncounter` queue generations.
  3. *Inpatient Privacy Verification*: Negative tests verifying that querying inpatient rooms with insufficient verification data is rejected.
  4. *Rate Limiter*: Tests ensuring requests exceeding 15 messages/minute per IP/session receive HTTP 429.
- **Prior Art**: Existing service tests and SATUSEHAT sync test suites in the repository.

## Out of Scope

- BPJS bridging and automatic SEP generation (planned for Phase 2).
- Integration with online payment gateways (patients pay at the hospital cashier upon arrival).
- WhatsApp automated messaging webhook integration (future expansion).

## Further Notes

- The design adheres to the styling guidelines in `desktop.txt` with `#EFFFEA` background, `#535353` bot bubbles, and `#6CA94C` user bubbles.
- All domain terms align with the definitions in `CONTEXT.md` and architecture decisions in `docs/adr/0002-ai-agent-chat-public-triage.md`.
