import type { ReactNode } from 'react'
import { Term } from './Term'

const TERM_RE = /\b(LD|NEOs?|DSN|UTC|L2|PHA|Sol)\b/g

/** Plain text in, with every known piece of space jargon turned into an explainable <Term>. */
export function RichText({ text }: { text: string }) {
  const parts: ReactNode[] = []
  let last = 0
  for (const m of text.matchAll(TERM_RE)) {
    const i = m.index ?? 0
    if (i > last) parts.push(text.slice(last, i))
    parts.push(
      <Term key={`${i}-${m[0]}`} k={m[0]}>
        {m[0]}
      </Term>,
    )
    last = i + m[0].length
  }
  if (last < text.length) parts.push(text.slice(last))
  return <>{parts}</>
}
