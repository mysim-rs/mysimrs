import { describe, expect, it } from 'bun:test'
import { runDoctorAiAgentGraph } from '#/services/doctor-ai'
import { searchIcd10 } from '#/config/icd10-dataset'

describe('Doctor AI Agent - Layman / Everyday Language ICD-10 Resolution', () => {
  const laymanTestCases = [
    {
      description: 'Pusing muter-muter / tujuh keliling (Vertigo / Dizziness)',
      prompt: 'pasien mengeluh pusing tujuh keliling muter muter kepalanya dok',
      expectedPrefixes: ['R42', 'H81'],
    },
    {
      description: 'Batuk pilek meriang sumeng ingusan (ISPA / Common Cold)',
      prompt: 'badan anget meriang sumeng batuk berdahak ingusan sudah 3 hari',
      expectedPrefixes: ['J00', 'J06', 'J20', 'J02', 'R50'],
    },
    {
      description: 'Perut melilit begah perih ulu hati (Gastritis / Dispepsia / Maag)',
      prompt: 'perut kembung begah perih melilit sering sendawa habis makan pedes',
      expectedPrefixes: ['K29', 'K30', 'R10'],
    },
    {
      description: 'Mencret buang air besar cair bolak balik WC (Diare / Gastroenteritis)',
      prompt: 'mencret terus buang air besar cair bolak balik ke wc badan terasa lemas',
      expectedPrefixes: ['A09', 'K52', 'R19'],
    },
    {
      description: 'Kencing manis / gula darah tinggi (Diabetes Mellitus)',
      prompt: 'riwayat kencing manis gula darah melonjak tinggi kaki sering kesemutan',
      expectedPrefixes: ['E11', 'E14', 'E10'],
    },
    {
      description: 'Biduran bentol merah gatal habis makan seafood (Urtikaria)',
      prompt: 'kulit gatal gatal biduran bentol merah sebadan sehabis makan udang',
      expectedPrefixes: ['L50', 'T78', 'L29'],
    },
    {
      description: 'Sesak napas mengi bunyi ngik-ngik kena dingin (Asma Bronkial)',
      prompt: 'dada sesak napas mengi bunyi ngik ngik kumat kalau kena udara dingin',
      expectedPrefixes: ['J45', 'R06'],
    },
    {
      description: 'Sakit gigi nyut-nyutan bolong gusi bengkak (Karies Gigi / Pulpitis)',
      prompt: 'gigi geraham bawah nyut nyutan bolong terus gusinya bengkak',
      expectedPrefixes: ['K02', 'K04', 'K05'],
    },
    {
      description: 'Darah tinggi / tensi melonjak (Hipertensi Esensial)',
      prompt: 'tensi darah tinggi tengkuk leher terasa kaku berat tegang',
      expectedPrefixes: ['I10', 'M54'],
    },
    {
      description: 'Demam tipes / badan panas sore hari (Demam Tifoid)',
      prompt: 'gejala tipes badan panas kalau malam lidah putih kotor lidah pahit',
      expectedPrefixes: ['A01', 'R50'],
    },
  ]

  for (const tc of laymanTestCases) {
    it(`correctly resolves ICD-10 from layman phrase: "${tc.description}"`, async () => {
      // 1. Direct dataset lookup test
      const icdResults = searchIcd10(tc.prompt, 5)
      expect(icdResults.length).toBeGreaterThan(0)
      
      const foundMatchingCode = icdResults.some((res) =>
        tc.expectedPrefixes.some((prefix) => res.code.startsWith(prefix)),
      )
      expect(foundMatchingCode).toBe(true)

      // 2. Doctor AI LangGraph Agent State Machine ReAct loop test
      const agentResult = await runDoctorAiAgentGraph({
        userInput: tc.prompt,
        encounter: {
          encounterId: 'enc-layman-test',
          patientName: 'Pasien Uji Coba',
          queueNumber: '005',
          locationName: 'Poliklinik Umum',
        },
      })

      // Verification of agent outputs:
      expect(agentResult.matchedIcd.length).toBeGreaterThan(0)
      const primaryCode = agentResult.matchedIcd[0].code
      const anyMatchedCodeMatches = agentResult.matchedIcd.some((res) =>
        tc.expectedPrefixes.some((prefix) => res.code.startsWith(prefix)),
      )
      expect(anyMatchedCodeMatches).toBe(true)

      // Step check: ReAct reasoning and method steps were executed
      expect(agentResult.steps.length).toBeGreaterThan(0)
      expect(agentResult.content.length).toBeGreaterThan(0)

      // Intermediate step check: Since this is just a complaint/anamnesis without final therapy/save,
      // clinicalCard MUST be null and SATUSEHAT save option MUST NOT be present
      expect(agentResult.clinicalCard).toBeNull()
      expect(agentResult.quickReplies.some((q) => q.label.includes('SATUSEHAT'))).toBe(false)
    })
  }

  it('correctly creates clinicalCard and SatuSehat save option when layman complaint is accompanied by final prescription/completion', async () => {
    const finalResult = await runDoctorAiAgentGraph({
      userInput: 'Pasien pusing muter muter tensi 130/85. Resepkan Betahistine Mesylate 6mg 3x1 tablet sesudah makan. Pemeriksaan selesai.',
      encounter: {
        encounterId: 'enc-layman-final',
        patientName: 'Ny. Marlina',
        queueNumber: '006',
        patientNik: '3201015501900002',
        locationName: 'Poliklinik Umum',
      },
    })

    // Clinical card MUST appear for final step
    expect(finalResult.clinicalCard).toBeDefined()
    expect(finalResult.clinicalCard?.patientName).toBe('Ny. Marlina')
    expect(finalResult.clinicalCard?.prescription).toContain('Betahistine')
    expect(finalResult.clinicalCard?.sistole).toBe(130)
    expect(finalResult.clinicalCard?.diastole).toBe(85)
    
    // Diagnosis must match vertigo / dizziness
    expect(finalResult.clinicalCard?.diagnosisCode.startsWith('R42') || finalResult.clinicalCard?.diagnosisCode.startsWith('H81')).toBe(true)

    // Quick replies must contain SATUSEHAT save button
    expect(finalResult.quickReplies.some((q) => q.label.includes('SATUSEHAT'))).toBe(true)
  })
})
