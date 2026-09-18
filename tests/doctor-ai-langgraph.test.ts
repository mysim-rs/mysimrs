import { describe, expect, it } from 'bun:test'
import { HumanMessage } from '@langchain/core/messages'

import {
  buildDoctorAiGraph,
  createDoctorAiGraphTools,
  runDoctorAiAgentGraph,
  DoctorAgentStateAnnotation,
} from '#/services/doctor-ai'

describe('Doctor AI Agent - LangGraph & LangChain State Machine', () => {
  describe('Graph Architecture & Tools', () => {
    it('initializes and compiles the LangGraph StateGraph workflow', () => {
      const graph = buildDoctorAiGraph()
      expect(graph).toBeDefined()
      expect(typeof graph.invoke).toBe('function')
    })

    it('defines all LangChain connector tools with validated schemas', () => {
      const tools = createDoctorAiGraphTools()
      const toolNames = tools.map((t) => t.name)

      expect(toolNames).toContain('tool_query_icd10')
      expect(toolNames).toContain('tool_kirim_resep_farmasi')
      expect(toolNames).toContain('tool_rujukan_internal')
      expect(toolNames).toContain('tool_rujukan_eksternal')
      expect(toolNames).toContain('tool_rawat_inap')
      expect(toolNames).toContain('tool_selesaikan_pasien')
      expect(toolNames).toContain('tool_revisi_resep_farmasi')
      expect(toolNames).toContain('tool_revisi_rujukan')
    })

    it('executes tool_query_icd10 directly through LangChain tool interface', async () => {
      const tools = createDoctorAiGraphTools()
      const icdTool = tools.find((t) => t.name === 'tool_query_icd10')
      expect(icdTool).toBeDefined()

      const result = await icdTool!.invoke({ query: 'asma bronkial', limit: 3 })
      const parsed = JSON.parse(result)

      expect(parsed.count).toBeGreaterThan(0)
      expect(parsed.results[0].code).toBe('J45.9')
    })
  })

  describe('LangGraph ReAct Execution Flows', () => {
    it('executes direct match path in LangGraph for concise input with finalization', async () => {
      const result = await runDoctorAiAgentGraph({
        userInput: 'Hipertensi tensi 140/90 nadi 82, pemeriksaan selesai',
        encounter: {
          encounterId: 'enc-test-01',
          patientName: 'Budi Santoso',
          queueNumber: '001',
          patientNik: '3301012345670001',
          locationName: 'Poliklinik Umum',
        },
      })

      expect(result.clinicalCard).toBeDefined()
      expect(result.clinicalCard?.patientName).toBe('Budi Santoso')
      expect(result.clinicalCard?.sistole).toBe(140)
      expect(result.clinicalCard?.diastole).toBe(90)
      expect(result.clinicalCard?.heartRate).toBe(82)
      expect(result.clinicalCard?.diagnosisCode).toBe('I10')

      const stepTypes = result.steps.map((s) => s.type)
      expect(stepTypes).toContain('decision') // Mikir
      expect(stepTypes).toContain('method') // Eksekusi
      expect(stepTypes).toContain('observation') // Observasi (Success)
      expect(result.quickReplies.some((q) => q.label.includes('SATUSEHAT'))).toBe(true)
    })

    it('executes ReAct execution flow in LangGraph for natural conversational input (intermediate step without premature card)', async () => {
      const result = await runDoctorAiAgentGraph({
        userInput: 'Pasien mengeluh kepala sangat pusing berputar sejak kemarin dok tolong',
        encounter: {
          encounterId: 'enc-test-02',
          patientName: 'Siti Aminah',
          queueNumber: '002',
        },
      })

      // Intermediate step: clinical card should NOT appear prematurely, no SATUSEHAT save button
      expect(result.clinicalCard).toBeNull()
      expect(result.matchedIcd.length).toBeGreaterThan(0)
      expect(result.matchedIcd[0].code).not.toBe('Z00.0')
      expect(result.quickReplies.some((q) => q.label.includes('SATUSEHAT'))).toBe(false)

      const stepTypes = result.steps.map((s) => s.type)
      expect(stepTypes).toContain('decision') // Mikir
      expect(stepTypes).toContain('method') // Eksekusi
      expect(stepTypes).toContain('observation') // Observasi
    })

    it('executes self-correction on incomplete referral command in LangGraph', async () => {
      const result = await runDoctorAiAgentGraph({
        userInput: 'Rujuk pasien ini segera',
        encounter: {
          encounterId: 'enc-test-03',
          patientName: 'Ahmad Fauzi',
          queueNumber: '003',
        },
      })

      const stepTypes = result.steps.map((s) => s.type)
      expect(stepTypes).toContain('observation')
      expect(stepTypes).toContain('reflection')

      const observationStep = result.steps.find(
        (s) => s.type === 'observation' && s.status === 'failed',
      )
      expect(observationStep).toBeDefined()
      expect(observationStep?.title).toContain('Perintah Rujukan Belum Lengkap')

      const reflectionStep = result.steps.find((s) => s.type === 'reflection')
      expect(reflectionStep?.title).toContain('Evaluasi Command Rujukan')
    })

    it('processes prescription input and prompts doctor for disposition choices without premature card', async () => {
      const result = await runDoctorAiAgentGraph({
        userInput: 'Resepkan Paracetamol 500mg 3x1 tablet sesudah makan dan Amoxicillin 500mg 3x1',
        encounter: {
          encounterId: 'enc-test-04',
          patientName: 'Dewi Lestari',
          queueNumber: '004',
        },
      })

      // Prescription recorded, prompt for next disposition step
      expect(result.clinicalCard).toBeNull()
      expect(result.quickReplies.some((q) => q.label.includes('Farmasi'))).toBe(true)
      expect(result.quickReplies.some((q) => q.label.includes('Rujukan Internal'))).toBe(true)
      expect(result.quickReplies.some((q) => q.label.includes('Rujukan Eksternal'))).toBe(true)
      expect(result.quickReplies.some((q) => q.label.includes('Rawat Inap'))).toBe(true)
    })

    it('finalizes examination when disposition to Farmasi is selected and asks for confirmation', async () => {
      const result = await runDoctorAiAgentGraph({
        userInput: 'Kirim resep ke Farmasi & selesaikan pemeriksaan',
        encounter: {
          encounterId: 'enc-test-05',
          patientName: 'Dewi Lestari',
          queueNumber: '005',
        },
      })

      expect(result.clinicalCard).toBeDefined()
      expect(result.clinicalCard?.actionType).toBe('resep_obat')
      expect(result.quickReplies.some((q) => q.label.includes('Semua Sudah Benar'))).toBe(true)
      expect(result.quickReplies.some((q) => q.label.includes('Ubah Rencana Tindakan'))).toBe(true)
    })

    it('handles revision when doctor requests changes', async () => {
      const result = await runDoctorAiAgentGraph({
        userInput: 'Belum, ubah rencana tindakan pasien ini',
        encounter: {
          encounterId: 'enc-test-06',
          patientName: 'Dewi Lestari',
          queueNumber: '006',
        },
      })

      // Card reset for revision
      expect(result.clinicalCard).toBeNull()
      expect(result.quickReplies.some((q) => q.label.includes('Farmasi'))).toBe(true)
      expect(result.quickReplies.some((q) => q.label.includes('Rujukan Internal'))).toBe(true)
    })
  })
})
