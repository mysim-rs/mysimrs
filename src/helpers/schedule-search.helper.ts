// #ScheduleSearchHelper

export function resolveLaymanSearchTerms(rawTerm: string): string[] {
  const term = rawTerm.trim().toLowerCase()
  if (!term) return []

  const searchTerms = [term]

  if (
    term.includes('anak') ||
    term.includes('pediatri') ||
    term.includes('bayi') ||
    term.includes('balita') ||
    term.includes('imunisasi') ||
    term.includes('spa') ||
    term.includes('sp.a')
  ) {
    searchTerms.push('anak', 'pediatri', 'sp.a', 'spa')
  } else if (
    term.includes('dalam') ||
    term.includes('internis')
  ) {
    searchTerms.push('penyakit dalam', 'internis', 'sp.pd')
  } else if (
    term.includes('kandungan') ||
    term.includes('kebidanan') ||
    term.includes('obgyn') ||
    term.includes('hamil') ||
    term.includes('usg') ||
    term.includes('spog') ||
    term.includes('sp.og')
  ) {
    searchTerms.push('kebidanan', 'kandungan', 'obgyn', 'sp.og', 'spog')
  } else if (term.includes('gigi')) {
    searchTerms.push('gigi', 'drg')
  } else if (term.includes('umum')) {
    searchTerms.push('umum')
  } else if (term.includes('mata')) {
    searchTerms.push('mata', 'sp.m')
  }

  return searchTerms
}
