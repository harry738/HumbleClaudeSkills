// Subagent model triage. Pure: no engine, no files.
export type Tier = 'haiku' | 'sonnet' | 'opus'

const OPUS = /\b(architect\w*|security|auth\w*|audit\w*|threat|vulnerab\w*|root[- ]cause|multi-file|migrat\w*|race condition|concurren\w*|design|ultra ?code)\b/i
const HAIKU = /\b(find|grep|search|locate|list|which file|format|formatting|lint|rename|boilerplate|typo|docs?|readme|summari[sz]e|discover)\b/i
const SONNET = /\b(implement\w*|tests?|api|endpoints?|fix(?:es|ed)?|bugs?|wire\w*|features?|add)\b/i

/** Opus words win; a long prompt is at least Sonnet; Haiku only for work with no Sonnet words; else Sonnet. */
export const classify = (prompt: string): Tier => {
  if (OPUS.test(prompt)) return 'opus'
  if (prompt.length > 4000) return 'sonnet'
  if (HAIKU.test(prompt) && !SONNET.test(prompt)) return 'haiku'
  return 'sonnet'
}

/** The band's letter for a subagent's model: O, S or H. An unknown model counts as S. */
export const letterOf = (model: string | undefined): 'O' | 'S' | 'H' => {
  const m = (model ?? '').toLowerCase()
  if (m.includes('opus')) return 'O'
  if (m.includes('haiku')) return 'H'
  return 'S'
}
