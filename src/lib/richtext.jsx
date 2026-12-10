import { Fragment } from 'react'
import { Link } from 'react-router-dom'

// Light formatting for journal text, written in the admin with toolbar buttons:
//   **bold**   *italic*   [link text](/shop or https://…)
// Rendered to React elements (never raw HTML), so pasted text can't inject markup.
const TOKEN = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[[^\]]+\]\([^)\s]+\))/g

export function renderInline(text = '') {
  return String(text || '').split(TOKEN).map((part, i) => {
    if (!part) return null
    // bold / italic can hold a link, e.g. **[Infinity Heart Necklace](/product/…)**
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={i} className="font-semibold text-wine-900">{renderInline(part.slice(2, -2))}</strong>
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) return <em key={i}>{renderInline(part.slice(1, -1))}</em>
    const m = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part)
    if (m) {
      const [, label, href] = m
      const inner = renderInline(label)
      if (href.startsWith('/')) return <Link key={i} to={href} className="link-underline text-wine-700">{inner}</Link>
      if (/^https?:\/\//.test(href)) return <a key={i} href={href} target="_blank" rel="noreferrer" className="link-underline text-wine-700">{inner}</a>
      if (/^(mailto|tel):/.test(href)) return <a key={i} href={href} className="link-underline text-wine-700">{inner}</a>
      return inner
    }
    // keep single line breaks typed inside a paragraph
    return part.split('\n').map((line, j, arr) => <Fragment key={`${i}-${j}`}>{line}{j < arr.length - 1 && <br />}</Fragment>)
  })
}

export const plainText = (text = '') => text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')

// List blocks keep one item per line; table blocks one row per line with cells split by " | " (first row = header).
export const listItems = (text = '') => String(text || '').split('\n').map((s) => s.replace(/^\s*([-•·▪◦*]|\d+[.)])\s+/, '').trim()).filter(Boolean)
export const tableRows = (text = '') => String(text || '').split('\n').filter((r) => r.trim()).map((r) => r.split('|').map((c) => c.trim()))

export function RichList({ items, ordered, className = '' }) {
  const Tag = ordered ? 'ol' : 'ul'
  return (
    <Tag className={`${ordered ? 'list-decimal' : 'list-disc'} space-y-2 pl-6 marker:text-gold-deep ${className}`}>
      {items.map((t, i) => <li key={i} className="pl-1">{renderInline(t)}</li>)}
    </Tag>
  )
}

export function RichTable({ rows, className = '' }) {
  if (!rows.length) return null
  const [head, ...body] = rows
  return (
    <div className={`overflow-x-auto ${className}`}>
      <table className="w-full min-w-[480px] border-collapse text-left text-[14px] leading-relaxed">
        <thead><tr>{head.map((c, i) => <th key={i} className="border-b-2 border-gold/60 px-3 py-2.5 align-bottom text-[12px] font-semibold uppercase tracking-[0.12em] text-wine-900">{renderInline(c)}</th>)}</tr></thead>
        <tbody>{body.map((r, i) => <tr key={i} className="border-b border-wine-900/10">{head.map((_, j) => <td key={j} className="px-3 py-2.5 align-top">{renderInline(r[j] || '')}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

export const PARA_SIZES ={ sm: 'text-[14px]', md: 'text-[15px]', lg: 'font-display text-[19px] leading-[1.6] text-wine-900' }
