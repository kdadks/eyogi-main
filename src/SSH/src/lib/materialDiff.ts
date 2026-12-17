export interface DiffSegment {
  type: 'unchanged' | 'added' | 'removed'
  text: string
}

/**
 * Computes a clean token-preserving word diff between baseline and updated text
 * so reviewers (e.g., Teacher Admin) can visually inspect additions & removals
 * prior to publishing, while Published materials render without markup.
 */
export function computeWordDiff(previousText: string, currentText: string): DiffSegment[] {
  const prev = previousText || ''
  const next = currentText || ''
  if (prev === next) {
    return prev ? [{ type: 'unchanged', text: prev }] : []
  }
  if (!prev) {
    return next ? [{ type: 'added', text: next }] : []
  }
  if (!next) {
    return [{ type: 'removed', text: prev }]
  }

  const tokenize = (input: string) => input.split(/(\s+)/).filter((t) => t.length > 0)
  const a = tokenize(prev)
  const b = tokenize(next)

  // Guard very large inputs with line-level LCS so browser rendering stays instant
  if (a.length * b.length > 80000) {
    const aLines = prev.split('\n')
    const bLines = next.split('\n')
    if (aLines.length * bLines.length > 80000) {
      return [
        { type: 'removed', text: prev },
        { type: 'added', text: `\n${next}` },
      ]
    }
    return lcsDiff(aLines.map((l, idx) => (idx < aLines.length - 1 ? `${l}\n` : l)), bLines.map((l, idx) => (idx < bLines.length - 1 ? `${l}\n` : l)))
  }

  return lcsDiff(a, b)
}

function lcsDiff(a: string[], b: string[]): DiffSegment[] {
  const m = a.length
  const n = b.length
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0))

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1]
      }
    }
  }

  const raw: DiffSegment[] = []
  let i = 0
  let j = 0
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      raw.push({ type: 'unchanged', text: a[i] })
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ type: 'removed', text: a[i] })
      i++
    } else {
      raw.push({ type: 'added', text: b[j] })
      j++
    }
  }
  while (i < m) {
    raw.push({ type: 'removed', text: a[i++] })
  }
  while (j < n) {
    raw.push({ type: 'added', text: b[j++] })
  }

  const merged: DiffSegment[] = []
  for (const seg of raw) {
    const last = merged[merged.length - 1]
    if (last && last.type === seg.type) {
      last.text += seg.text
    } else {
      merged.push({ ...seg })
    }
  }
  return merged
}

export function countDiffChanges(segments: DiffSegment[]): { added: number; removed: number } {
  let added = 0
  let removed = 0
  for (const seg of segments) {
    if (seg.type === 'added' && seg.text.trim()) added++
    if (seg.type === 'removed' && seg.text.trim()) removed++
  }
  return { added, removed }
}

/**
 * Strips HTML tags into normalized plain text for readable tracked-change comparison
 * on rich-text WYSIWYG authored course materials.
 */
export function stripHtmlForDiff(value: string): string {
  if (!value) return ''
  if (!/<[a-z][\s\S]*>/i.test(value)) return value
  return value
    .replace(/<\/(p|div|li|h[1-6]|blockquote|tr)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

