// Turn a Word document (an uploaded .docx, or text pasted from Word / Google Docs) into journal blocks.
// Keeps headings, paragraphs, bold, italic, links, bulleted and numbered lists and tables, written in the
// journal's light markup: **bold**  *italic*  [link text](/path or https://…)
//
// The client's article template starts with a "Field | Value" table (URL, SEO title, meta description,
// category…); when present it fills the post's settings instead of becoming a table in the article.

const SITE = /^https?:\/\/(www\.)?kridhyabydevanshi\.com(?=\/|$)/i

// ───────────────────────── inline text → markup ─────────────────────────
// segments: [{ text, b, i, href }]
function cleanHref(href = '') {
  const h = href.trim()
  if (SITE.test(h)) return h.replace(SITE, '') || '/'
  if (/^https?:\/\/\S+$/i.test(h) || h.startsWith('/')) return h
  if (/^mailto:|^tel:/i.test(h)) return h
  return ''
}

export function segmentsToText(segs) {
  // merge neighbours with the same formatting
  const merged = []
  for (const s of segs) {
    if (!s.text) continue
    const last = merged[merged.length - 1]
    if (last && last.b === s.b && last.i === s.i && last.href === s.href) last.text += s.text
    else merged.push({ ...s })
  }
  // a link made only of a space (common in Word) is just a space
  for (const s of merged) if (s.href && !s.text.trim()) s.href = ''
  let out = ''
  for (const s of merged) {
    const text = s.text
    const lead = text.match(/^\s*/)[0]
    const trail = text.slice(lead.length).match(/\s*$/)[0]
    let core = text.slice(lead.length, text.length - trail.length)
    if (!core) { out += text; continue }
    if (s.href) core = `[${core.replace(/\[/g, '(').replace(/\]/g, ')')}](${s.href})`
    if (s.i) core = `*${core}*`
    if (s.b) core = `**${core}**`
    out += lead + core + trail
  }
  return out.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim()
}

// ───────────────────────── shape the raw items into a post ─────────────────────────
// raw: [{ kind: 'heading', level, text } | { kind: 'p', text } | { kind: 'li', ordered, text } | { kind: 'quote', text } | { kind: 'table', rows }]
const META_KEYS = [
  ['url', 'url'], ['web address', 'url'], ['slug', 'url'],
  ['seo title', 'seoTitle'], ['meta title', 'seoTitle'],
  ['meta description', 'seoDescription'], ['seo description', 'seoDescription'],
  ['category', 'category'], ['title', 'title'], ['excerpt', 'excerpt'], ['introduction', 'excerpt'],
]
const metaKey = (label) => {
  const l = label.replace(/\*|\[|\]|\(.*?\)/g, '').trim().toLowerCase()
  return META_KEYS.find(([k]) => l === k || l.startsWith(`${k} `))?.[1]
}
const plain = (t = '') => t.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim()

function readMeta(table) {
  const meta = {}
  let hits = 0
  for (const row of table.rows) {
    if (row.length < 2) continue
    const key = metaKey(plain(row[0]))
    if (!key) continue
    hits++
    const value = plain(row.slice(1).join(' '))
    if (!value) continue
    if (key === 'url') {
      const path = value.replace(SITE, '').replace(/[?#].*$/, '').replace(/\/+$/, '')
      const slug = path.split('/').pop()
      if (slug) meta.slug = slug
    } else meta[key] = value
  }
  return hits >= 2 ? meta : null
}

export function shapePost(raw, { whole = true } = {}) {
  let items = raw.filter((x) => (x.kind === 'table' ? x.rows.length : (x.text || '').trim()))
  const meta = {}
  let title = ''
  if (whole) {
    // the client's "Field | Value" table: settings, not article content
    const at = items.findIndex((x) => x.kind === 'table' && readMeta(x))
    if (at >= 0) {
      Object.assign(meta, readMeta(items[at]))
      // headings above the table are the document's own label ("Article 1 - …"): skip them
      items = items.slice(at + 1)
    }
    const h = items.findIndex((x) => x.kind === 'heading')
    const firstText = items.findIndex((x) => x.kind !== 'heading')
    if (h >= 0 && (firstText < 0 || h < firstText)) {
      title = plain(items[h].text)
      items.splice(h, 1)
    }
    if (meta.title) { title = meta.title; delete meta.title }
  }

  // heading levels: the biggest used becomes Heading, the rest Subheading
  const levels = [...new Set(items.filter((x) => x.kind === 'heading').map((x) => x.level))].sort((a, b) => a - b)
  let excerpt = ''
  if (whole && !meta.excerpt) {
    // the first paragraph before any heading is the introduction (shown at the top of the post)
    const firstP = items.findIndex((x) => x.kind === 'p')
    const firstH = items.findIndex((x) => x.kind === 'heading')
    if (firstP >= 0 && (firstH < 0 || firstP < firstH)) excerpt = plain(items.splice(firstP, 1)[0].text)
  }

  const blocks = []
  for (const x of items) {
    const last = blocks[blocks.length - 1]
    if (x.kind === 'li') {
      const type = x.ordered ? 'ol' : 'ul'
      if (last?.type === type && last._open) last.text += `\n${x.text.replace(/\n/g, ' ')}`
      else blocks.push({ type, text: x.text.replace(/\n/g, ' '), _open: true })
      continue
    }
    if (last) delete last._open
    if (x.kind === 'heading') blocks.push({ type: x.level === levels[0] ? 'h2' : 'h3', text: plain(x.text) })
    else if (x.kind === 'table') blocks.push({ type: 'table', text: x.rows.map((r, ri) => (ri ? r : r.map((c) => c.replace(/\*\*([^*]+)\*\*/g, '$1')))).map((r) =>r.map((c) => c.replace(/\n/g, ' ').replace(/\|/g, '/')).join(' | ')).join('\n') })
    else if (x.kind === 'quote') blocks.push({ type: 'quote', text: x.text })
    else blocks.push({ type: 'p', text: x.text, size: 'md' })
  }
  blocks.forEach((b) => delete b._open)
  return { title, excerpt: meta.excerpt || excerpt, meta, blocks }
}

// ───────────────────────── pasted HTML (Word, Google Docs, web pages) ─────────────────────────
const BLOCK_TAGS = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'TABLE', 'BLOCKQUOTE', 'DIV', 'SECTION', 'ARTICLE', 'BODY', 'HEADER', 'FOOTER', 'MAIN', 'PRE'])
const hasBlockChild = (el) => [...el.children].some((c) => BLOCK_TAGS.has(c.tagName))

function htmlSegments(node, fmt = { b: false, i: false, href: '' }, out = []) {
  for (const n of node.childNodes) {
    if (n.nodeType === 3) {
      out.push({ ...fmt, text: n.nodeValue.replace(/ /g, ' ').replace(/\s+/g, ' ') })
      continue
    }
    if (n.nodeType !== 1) continue
    const tag = n.tagName
    if (['STYLE', 'SCRIPT', 'META', 'TITLE'].includes(tag)) continue
    const style = (n.getAttribute('style') || '').toLowerCase()
    if (/mso-list:\s*ignore/.test(style)) continue // Word's typed bullet / number
    if (tag === 'BR') { out.push({ ...fmt, text: '\n' }); continue }
    const f = { ...fmt }
    const weight = /font-weight:\s*([a-z0-9]+)/.exec(style)?.[1]
    if (tag === 'B' || tag === 'STRONG') f.b = !(weight && /normal|[1-4]00/.test(weight))
    else if (weight) f.b = /bold|[6-9]00/.test(weight)
    const fstyle = /font-style:\s*([a-z]+)/.exec(style)?.[1]
    if (tag === 'I' || tag === 'EM') f.i = fstyle !== 'normal'
    else if (fstyle) f.i = fstyle === 'italic'
    if (tag === 'A' && n.getAttribute('href')) f.href = cleanHref(n.getAttribute('href'))
    htmlSegments(n, f, out)
  }
  return out
}
const inlineHtml = (el) => segmentsToText(htmlSegments(el))

function walkHtml(el, raw) {
  for (const n of el.childNodes) {
    if (n.nodeType === 3) {
      const t = n.nodeValue.replace(/\s+/g, ' ').trim()
      if (t) raw.push({ kind: 'p', text: t })
      continue
    }
    if (n.nodeType !== 1) continue
    const tag = n.tagName
    const cls = n.getAttribute('class') || ''
    const style = n.getAttribute('style') || ''
    if (['STYLE', 'SCRIPT', 'META', 'TITLE', 'HEAD'].includes(tag)) continue
    if (/^H[1-6]$/.test(tag)) raw.push({ kind: 'heading', level: Number(tag[1]), text: inlineHtml(n) })
    else if (tag === 'UL' || tag === 'OL') {
      for (const li of n.children) {
        if (li.tagName !== 'LI') { walkHtml(li, raw); continue }
        // nested lists are flattened into the same list
        const nested = [...li.children].filter((c) => c.tagName === 'UL' || c.tagName === 'OL')
        nested.forEach((c) => c.remove())
        raw.push({ kind: 'li', ordered: tag === 'OL', text: inlineHtml(li) })
        nested.forEach((c) => walkHtml({ childNodes: [c] }, raw))
      }
    } else if (tag === 'TABLE') {
      const rows = [...n.querySelectorAll('tr')].map((tr) => [...tr.children].filter((c) => /^T[DH]$/.test(c.tagName)).map((c) => inlineHtml(c)))
      raw.push({ kind: 'table', rows: rows.filter((r) => r.some((c) => c.trim())) })
    } else if (tag === 'BLOCKQUOTE' && !hasBlockChild(n)) raw.push({ kind: 'quote', text: inlineHtml(n) })
    else if (tag === 'P' || tag === 'LI' || !hasBlockChild(n)) {
      // Word lists arrive as <p class="MsoListParagraph…" style="mso-list:…"> with a typed marker
      if (/MsoListParagraph/i.test(cls) || /mso-list:\s*l\d/i.test(style)) {
        const marker = n.querySelector('[style*="mso-list"]')?.textContent.trim() || ''
        raw.push({ kind: 'li', ordered: /^(\d+|[a-z]|[ivx]+)[.)]/i.test(marker), text: inlineHtml(n) })
      } else if (/MsoTitle/i.test(cls)) raw.push({ kind: 'heading', level: 1, text: inlineHtml(n) })
      else if (/MsoQuote|MsoIntenseQuote/i.test(cls)) raw.push({ kind: 'quote', text: inlineHtml(n) })
      else if (BLOCK_TAGS.has(tag) || n.textContent.trim()) raw.push({ kind: 'p', text: inlineHtml(n) })
    } else walkHtml(n, raw)
  }
  return raw
}

export function htmlToRaw(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return walkHtml(doc.body, [])
}

// ───────────────────────── .docx upload ─────────────────────────
// A .docx is a zip; the browser's own DecompressionStream unpacks it (no extra library).
async function unzip(buf, wanted) {
  const v = new DataView(buf)
  let eocd = -1
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break }
  if (eocd < 0) throw new Error('This file is not a Word document (.docx).')
  const count = v.getUint16(eocd + 10, true)
  let p = v.getUint32(eocd + 16, true)
  const files = {}
  const dec = new TextDecoder()
  for (let k = 0; k < count; k++) {
    const method = v.getUint16(p + 10, true)
    const size = v.getUint32(p + 20, true)
    const nameLen = v.getUint16(p + 28, true)
    const extraLen = v.getUint16(p + 30, true)
    const commentLen = v.getUint16(p + 32, true)
    const local = v.getUint32(p + 42, true)
    const name = dec.decode(new Uint8Array(buf, p + 46, nameLen))
    p += 46 + nameLen + extraLen + commentLen
    if (!wanted.includes(name)) continue
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true)
    const data = new Uint8Array(buf, start, size)
    if (method === 0) files[name] = dec.decode(data)
    else if (method === 8) files[name] = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()
  }
  return files
}

const kids = (el, name) => [...(el?.childNodes || [])].filter((n) => n.nodeName === name)
const kid = (el, name) => kids(el, name)[0]
const attr = (el, name) => el?.getAttribute(name) ?? null
const isOn = (el) => !!el && !['0', 'false', 'off'].includes(attr(el, 'w:val'))

function docxParagraph(p, ctx) {
  const segs = []
  const field = { instr: '', href: '', inResult: false, depth: 0 }
  const run = (r, href) => {
    const rPr = kid(r, 'w:rPr')
    const rStyle = attr(kid(rPr, 'w:rStyle'), 'w:val') || ''
    const b = isOn(kid(rPr, 'w:b')) || /strong|bold/i.test(rStyle)
    const i = isOn(kid(rPr, 'w:i')) || /emphasis|italic/i.test(rStyle)
    for (const c of r.childNodes) {
      if (c.nodeName === 'w:fldChar') {
        const t = attr(c, 'w:fldCharType')
        if (t === 'begin') { field.depth++; field.instr = ''; field.inResult = false }
        else if (t === 'separate') { field.inResult = true; field.href = cleanHref(/HYPERLINK\s+"([^"]+)"/.exec(field.instr)?.[1] || '') }
        else if (t === 'end') { field.depth = Math.max(0, field.depth - 1); field.href = ''; field.inResult = false }
      } else if (c.nodeName === 'w:instrText') field.instr += c.textContent
      else if (field.depth && !field.inResult) continue
      else if (c.nodeName === 'w:t') segs.push({ text: c.textContent, b, i, href: href || field.href })
      else if (c.nodeName === 'w:tab') segs.push({ text: ' ', b, i, href: href || field.href })
      else if (c.nodeName === 'w:br' || c.nodeName === 'w:cr') segs.push({ text: '\n', b: false, i: false, href: '' })
    }
  }
  const walk = (el, href = '') => {
    for (const c of el.childNodes) {
      if (c.nodeName === 'w:r') run(c, href)
      else if (c.nodeName === 'w:hyperlink') walk(c, cleanHref(ctx.rels[attr(c, 'r:id')] || ''))
      else if (c.nodeName === 'w:fldSimple') walk(c, cleanHref(/HYPERLINK\s+"([^"]+)"/.exec(attr(c, 'w:instr') || '')?.[1] || '') || href)
      else if (['w:ins', 'w:smartTag', 'w:sdt', 'w:sdtContent', 'w:customXml'].includes(c.nodeName)) walk(c, href)
    }
  }
  walk(p)
  return segmentsToText(segs)
}

function docxBody(body, ctx, raw) {
  for (const el of body.childNodes) {
    if (el.nodeName === 'w:p') {
      const pPr = kid(el, 'w:pPr')
      const style = attr(kid(pPr, 'w:pStyle'), 'w:val') || ''
      const text = docxParagraph(el, ctx)
      const h = /^heading\s?(\d)$/i.exec(style) || /^berschrift(\d)$/i.exec(style)
      const numPr = kid(pPr, 'w:numPr')
      if (h) raw.push({ kind: 'heading', level: Number(h[1]), text })
      else if (/^title$/i.test(style)) raw.push({ kind: 'heading', level: 0, text })
      else if (numPr || /^list/i.test(style)) {
        const numId = attr(kid(numPr, 'w:numId'), 'w:val')
        const ilvl = attr(kid(numPr, 'w:ilvl'), 'w:val') || '0'
        const fmt = ctx.numFmt(numId, ilvl)
        raw.push({ kind: 'li', ordered: fmt ? fmt !== 'bullet' : /number/i.test(style), text })
      } else if (/quote/i.test(style)) raw.push({ kind: 'quote', text })
      else raw.push({ kind: 'p', text })
    } else if (el.nodeName === 'w:tbl') {
      const rows = kids(el, 'w:tr').map((tr) => kids(tr, 'w:tc').map((tc) => kids(tc, 'w:p').map((p) => docxParagraph(p, ctx)).filter(Boolean).join(' ')))
      raw.push({ kind: 'table', rows: rows.filter((r) => r.some((c) => c.trim())) })
    } else if (el.nodeName === 'w:sdt') docxBody(kid(el, 'w:sdtContent') || el, ctx, raw)
  }
  return raw
}

export async function docxToRaw(file) {
  const files = await unzip(await file.arrayBuffer(), ['word/document.xml', 'word/_rels/document.xml.rels', 'word/numbering.xml'])
  if (!files['word/document.xml']) throw new Error('Could not read this Word file. Save it as .docx and try again.')
  const xml = (s) => new DOMParser().parseFromString(s, 'application/xml')
  const rels = {}
  if (files['word/_rels/document.xml.rels']) for (const r of xml(files['word/_rels/document.xml.rels']).getElementsByTagName('Relationship')) rels[r.getAttribute('Id')] = r.getAttribute('Target')
  // list numbering: numId → abstractNum → level format ('bullet' or 'decimal', …)
  const num = files['word/numbering.xml'] ? xml(files['word/numbering.xml']) : null
  const numFmt = (numId, ilvl) => {
    if (!num || !numId) return ''
    const n = [...num.getElementsByTagName('w:num')].find((x) => attr(x, 'w:numId') === numId)
    const absId = attr(kid(n, 'w:abstractNumId'), 'w:val')
    const abs = [...num.getElementsByTagName('w:abstractNum')].find((x) => attr(x, 'w:abstractNumId') === absId)
    const lvl = kids(abs, 'w:lvl').find((x) => attr(x, 'w:ilvl') === ilvl)
    return attr(kid(lvl, 'w:numFmt'), 'w:val') || ''
  }
  const doc = xml(files['word/document.xml'])
  const body = doc.getElementsByTagName('w:body')[0]
  return docxBody(body, { rels, numFmt }, [])
}
