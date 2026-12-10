import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Bold, BookOpen, CalendarClock, ChevronDown, ChevronUp, ExternalLink, FileUp, Heading2, Heading3, Image as ImageIcon, Italic, Link2, List, ListOrdered, Newspaper, Pilcrow, Quote, Table, Trash2 } from 'lucide-react'
import { POST_CATEGORIES, isScheduled, newPost, readTime, slugify, uid, useAdmin } from '../store'
import { RichList, RichTable, listItems, plainText, renderInline, tableRows } from '../../lib/richtext'
import { docxToRaw, htmlToRaw, shapePost } from '../wordImport'
import { Button, Chooser, Confirm, Field, ImageManager, Input, PageHeader, Pill, Section, Select, StatusPill, Textarea, Toast } from '../ui'

const KINDS = [
  { value: 'journal', label: 'Journal post', hint: 'A story for the Journal page: styling notes, care tips, gifting ideas.', icon: BookOpen },
  { value: 'vogue', label: 'Vogue India article', hint: 'Press coverage shown on the Vogue India page, with a “Read article” link to the original.', icon: Newspaper },
]
const isUrl = (s) => /^https?:\/\/\S+\.\S+/.test((s || '').trim())

const BLOCKS = [
  { type: 'h2', label: 'Heading', icon: Heading2 },
  { type: 'h3', label: 'Subheading', icon: Heading3 },
  { type: 'p', label: 'Paragraph', icon: Pilcrow },
  { type: 'ul', label: 'Bulleted list', icon: List },
  { type: 'ol', label: 'Numbered list', icon: ListOrdered },
  { type: 'table', label: 'Table', icon: Table },
  { type: 'quote', label: 'Quote', icon: Quote },
  { type: 'img', label: 'Image', icon: ImageIcon },
]
const FAMILY = { h2: 'h', h3: 'h', ul: 'list', ol: 'list' }
const sameFamily = (a, b) => a === b || (FAMILY[a] && FAMILY[a] === FAMILY[b])
const linkTarget = (s) => {
  const t = (s || '').trim()
  if (/^https?:\/\/(www\.)?kridhyabydevanshi\.com(\/|$)/i.test(t)) return t.replace(/^https?:\/\/(www\.)?kridhyabydevanshi\.com/i, '') || '/'
  return /^(https?:\/\/\S+|\/\S*|mailto:\S+|tel:\S+)$/i.test(t) ? t : ''
}

// Paste into any text box:
//  - a link pasted over selected words turns them into a link
//  - text copied from Word / Google Docs keeps its bold, italic, links, lists and tables;
//    several paragraphs / a list / a table become blocks of their own (onBlocks), otherwise the text goes in at the cursor
function smartPaste(e, { value, type, onText, onBlocks, plainOnly = false }) {
  const el = e.currentTarget
  const a = el.selectionStart ?? value.length
  const b = el.selectionEnd ?? a
  const text = e.clipboardData.getData('text/plain')
  const html = e.clipboardData.getData('text/html')
  const href = linkTarget(text)
  if (href && a !== b && !plainOnly) {
    e.preventDefault()
    const label = value.slice(a, b).replace(/\[/g, '(').replace(/\]/g, ')')
    onText(`${value.slice(0, a)}[${label}](${href})${value.slice(b)}`)
    return
  }
  if (!html) return
  const { blocks } = shapePost(htmlToRaw(html), { whole: false })
  if (!blocks.length) return
  e.preventDefault()
  if (blocks.length > 1 || !sameFamily(blocks[0].type, type) && blocks[0].type !== 'p') {
    if (onBlocks) return onBlocks(blocks, value.slice(0, a), value.slice(b))
  }
  let t = blocks.map((x) => x.text).join(type === 'ul' || type === 'ol' || type === 'table' ? '\n' : plainOnly ? ' ' : '\n\n')
  if (plainOnly) t = plainText(t).replace(/\s*\n+\s*/g, ' ')
  onText(value.slice(0, a) + t + value.slice(b))
}

// How the block will look on the site (only when it has formatting, a list or a table).
function Preview({ block }) {
  const t = block.text || ''
  const list = block.type === 'ul' || block.type === 'ol'
  if (!t.trim() || (!list && block.type !== 'table' && !/\*|\]\(/.test(t))) return null
  return (
    <div className="pointer-events-none mt-2 border border-dashed border-wine-900/15 bg-white/60 p-3 text-[14px] leading-relaxed text-wine-900/80">
      <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-wine-900/40">Preview</p>
      {list ? <RichList items={listItems(t)} ordered={block.type === 'ol'} /> : block.type === 'table' ? <RichTable rows={tableRows(t)} /> : <p>{renderInline(t)}</p>}
    </div>
  )
}

// Upload a .docx or paste a whole article: fills the title, introduction, SEO fields, web address and content.
function WordImport({ onImport }) {
  const file = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (getRaw) => {
    setError('')
    setBusy(true)
    try {
      const r = shapePost(await getRaw())
      if (!r.blocks.length && !r.title) throw new Error('Nothing to import was found. Copy the article text and try again.')
      onImport(r)
    } catch (err) {
      setError(err.message || 'Could not read that document.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="border border-dashed border-gold/60 bg-gold/[0.06] p-4">
      <p className="text-[13.5px] font-semibold text-wine-900">Import from Word</p>
      <p className="mt-0.5 text-[12.5px] leading-snug text-wine-900/60">Headings, bold, links, bullet points and tables are kept. The SEO details table at the top of the client's document fills the SEO title, meta description, category and web address.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-[auto_1fr]">
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => file.current?.click()}><FileUp size={14} /> {busy ? 'Reading…' : 'Upload .docx'}</Button>
        <textarea rows={1} value="" readOnly={busy} onChange={() => {}} aria-label="Paste the whole article here"
          onPaste={(e) => {
            const html = e.clipboardData.getData('text/html')
            const text = e.clipboardData.getData('text/plain')
            e.preventDefault()
            run(async () => (html ? htmlToRaw(html) : text.split(/\n{2,}|\r?\n/).map((t) => ({ kind: 'p', text: t.trim() }))))
          }}
          placeholder="…or click here and paste (Ctrl+V) the whole article copied from Word / Google Docs"
          className="h-9 w-full resize-none border border-wine-900/20 bg-ivory/80 px-3 py-2 text-[13px] placeholder:text-wine-900/45 focus:border-wine-700 focus:outline-none" />
      </div>
      <input ref={file} type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) run(() => docxToRaw(f)) }} />
      {error && <p role="alert" className="mt-2 text-[12.5px] font-medium text-[#9b2335]">{error}</p>}
    </div>
  )
}

const fmtWhen = (v) => (v ? new Date(v).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '')

// Text block with a small formatting toolbar: wraps the selected text in **bold**, *italic* or [link](url).
function RichText({ block, onChange, onBlocks, rows = 4, placeholder, className = '', sizes = false }) {
  const ref = useRef(null)
  const [linking, setLinking] = useState(false)
  const [url, setUrl] = useState('')
  const wrap = (before, after = before, placeholder = 'text') => {
    const el = ref.current
    const { selectionStart: a, selectionEnd: b, value } = el
    const sel = value.slice(a, b) || placeholder
    onChange({ text: value.slice(0, a) + before + sel + after + value.slice(b) })
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + before.length, a + before.length + sel.length) })
  }
  const addLink = () => {
    const href = linkTarget(url) || url.trim()
    if (href) wrap('[', `](${href})`, 'link text')
    setLinking(false)
    setUrl('')
  }
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-1">
        <Button size="sm" variant="ghost" onMouseDown={(e) => e.preventDefault()} onClick={() => wrap('**')} aria-label="Bold" title="Bold"><Bold size={14} /></Button>
        <Button size="sm" variant="ghost" onMouseDown={(e) => e.preventDefault()} onClick={() => wrap('*')} aria-label="Italic" title="Italic"><Italic size={14} /></Button>
        <Button size="sm" variant="ghost" onMouseDown={(e) => e.preventDefault()} onClick={() => setLinking((v) => !v)} aria-label="Add link" title="Link"><Link2 size={14} /></Button>
        {sizes && (
          <Select value={block.size || 'md'} onChange={(e) => onChange({ size: e.target.value })} aria-label="Text size" className="!h-8 !w-auto text-[12.5px]">
            <option value="sm">Small text</option>
            <option value="md">Regular text</option>
            <option value="lg">Large text</option>
          </Select>
        )}
        <span className="ml-1 hidden text-[11.5px] text-wine-900/45 sm:inline">Tip: select words, then paste a link to link them</span>
      </div>
      {linking && (
        <div className="mb-2 flex gap-2">
          <Input autoFocus value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addLink())} placeholder="Link address, e.g. /shop or https://…" />
          <Button size="sm" onMouseDown={(e) => e.preventDefault()} onClick={addLink}>Add</Button>
        </div>
      )}
      <Textarea ref={ref} rows={rows} value={block.text} onChange={(e) => onChange({ text: e.target.value })}
        onPaste={(e) => smartPaste(e, { value: block.text, type: block.type, onText: (text) => onChange({ text }), onBlocks })}
        placeholder={placeholder || 'Write a paragraph… Select words, then press B or I to style them.'}
        className={`${className} ${block.size === 'lg' ? 'font-display text-[17px]' : block.size === 'sm' ? 'text-[13px]' : ''}`} />
      <Preview block={block} />
    </div>
  )
}

// New entry: first ask whether it is a journal post or a Vogue India article, then open the editor.
export default function PostEditor() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const kind = params.get('kind')
  if (!id && !KINDS.some((k) => k.value === kind))
    return (
      <Chooser
        back={<Link to="/admin/journal" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-wine-900/60 hover:text-wine-900"><ArrowLeft size={14} /> Journal</Link>}
        title="What are you adding?"
        subtitle="Journal posts appear on the Journal page; Vogue India articles appear on the Vogue India page."
        options={KINDS}
        onPick={(v) => setParams({ kind: v }, { replace: true })}
      />
    )
  return <Editor key={id || kind} id={id} kind={kind || 'journal'} />
}

function Editor({ id, kind: newKind }) {
  const { data, savePost, deletePost } = useAdmin()
  const existing = data.posts.find((p) => p.id === id)
  const nav = useNavigate()
  const [p, setP] = useState(() => (existing ? structuredClone(existing) : newPost(newKind)))
  const vogue = p.kind === 'vogue'
  const home = vogue ? { to: '/admin/vogue?tab=articles', label: 'Vogue India' } : { to: '/admin/journal', label: 'Journal' }
  const path = vogue ? '/vogue-india' : '/blog'
  const [slugTouched, setSlugTouched] = useState(!!existing)
  const [errors, setErrors] = useState({})
  const [toast, setToast] = useState('')
  const [del, setDel] = useState(false)
  const dirty = useMemo(() => JSON.stringify(p) !== JSON.stringify(existing ?? newPost(newKind)), [p, existing, newKind])

  if (id && !existing) return <p className="py-16 text-center text-wine-900/60">That post no longer exists. <Link className="font-semibold underline" to="/admin/journal">Back to journal</Link></p>

  const set = (k, v) => setP((x) => ({ ...x, [k]: v }))
  const setBlock = (bid, patch) => setP((x) => ({ ...x, body: x.body.map((b) => (b.id === bid ? { ...b, ...patch } : b)) }))
  const addBlock = (type) => setP((x) => ({ ...x, body: [...x.body, { id: uid(), type, text: '', src: '', alt: '', cite: '', size: 'md' }] }))
  const moveBlock = (i, d) => setP((x) => { const b = [...x.body]; [b[i], b[i + d]] = [b[i + d], b[i]]; return { ...x, body: b } })
  const removeBlock = (bid) => setP((x) => ({ ...x, body: x.body.filter((b) => b.id !== bid) }))
  const blank = { src: '', alt: '', cite: '', size: 'md' }
  // pasted content that spans several blocks: split the current block around it
  const pasteBlocks = (bid, blocks, before, after) => setP((x) => {
    const i = x.body.findIndex((b) => b.id === bid)
    const cur = x.body[i]
    const out = []
    if (before.trim()) out.push({ ...cur, text: before.trimEnd() })
    out.push(...blocks.map((b) => ({ id: uid(), ...blank, ...b })))
    if (after.trim()) out.push({ ...cur, id: uid(), text: after.trimStart() })
    return { ...x, body: [...x.body.slice(0, i), ...out, ...x.body.slice(i + 1)] }
  })
  // whole document from Word
  const [pendingImport, setPendingImport] = useState(null)
  const hasContent = p.title.trim() || p.excerpt.trim() || p.body.some((b) => (b.text || b.src || '').trim())
  const applyImport = (r) => {
    // "Style" in the document → the site's "Styling" category
    const want = (r.meta.category || '').trim().toLowerCase()
    const cat = !want ? '' : POST_CATEGORIES.find((c) => c.toLowerCase() === want) || POST_CATEGORIES.find((c) => c.toLowerCase().startsWith(want.slice(0, 4))) || r.meta.category.trim()
    if (r.meta.slug) setSlugTouched(true)
    setP((x) => ({
      ...x,
      title: r.title || x.title,
      slug: r.meta.slug ? slugify(r.meta.slug) : slugTouched ? x.slug : slugify(r.title || x.title),
      excerpt: r.excerpt || x.excerpt,
      seoTitle: r.meta.seoTitle || x.seoTitle,
      seoDescription: r.meta.seoDescription || x.seoDescription,
      ...(cat && !vogue ? { category: cat } : {}),
      body: r.blocks.length ? r.blocks.map((b) => ({ id: uid(), ...blank, ...b })) : x.body,
    }))
    const filled = [r.title && 'title', r.excerpt && 'introduction', r.meta.seoTitle && 'SEO title', r.meta.seoDescription && 'meta description', r.meta.slug && 'web address', cat && !vogue && 'category'].filter(Boolean)
    setToast(`Imported ${r.blocks.length} blocks${filled.length ? ` + ${filled.join(', ')}` : ''}. Add the cover image, check, then publish.`)
  }
  const importDoc = (r) => (hasContent ? setPendingImport(r) : applyImport(r))

  const validate = (post) => {
    const e = {}
    if (!post.title.trim()) e.title = vogue ? 'Add the article headline.' : 'Give the post a title.'
    if (!post.slug) e.slug = 'A web address is required.'
    else if (data.posts.some((x) => x.slug === post.slug && x.id !== post.id)) e.slug = 'Another post already uses this address.'
    if (post.status === 'published') {
      if (!post.excerpt.trim()) e.excerpt = 'Add a short introduction before publishing.'
      if (!post.cover) e.cover = 'Add a cover image before publishing.'
      const hasBody = post.body.some((b) => (b.type === 'img' ? b.src : b.text.trim()))
      if (vogue) {
        if (!(post.source || '').trim()) e.source = 'Name the publication.'
        if (post.sourceUrl && !isUrl(post.sourceUrl)) e.sourceUrl = 'Paste the full link, starting with https://'
        if (!post.sourceUrl && !hasBody) e.sourceUrl = 'Paste the link to the original article (or write the article text below).'
      } else if (!hasBody) e.body = 'Write some content before publishing.'
      if (post.cover && !(post.coverAlt || '').trim()) e.coverAlt = 'Describe the cover photo before publishing.'
      post.body.forEach((b) => { if (b.type === 'img' && b.src && !(b.alt || '').trim()) e[`alt-${b.id}`] = 'Add alt text before publishing.' })
    }
    setErrors(e)
    return !Object.keys(e).length
  }

  const save = (status) => {
    const next = { ...p, status, slug: slugify(p.slug || p.title), body: p.body.filter((b) => (b.type === 'img' ? b.src : b.text.trim())), ...(vogue ? { sourceUrl: (p.sourceUrl || '').trim(), source: (p.source || '').trim() } : {}) }
    if (!next.body.length) next.body = p.body
    if (!validate(next)) return
    setP(next)
    savePost(next)
    setToast(status !== 'published' ? 'Saved as draft' : isScheduled(next) ? `Scheduled for ${fmtWhen(next.publishAt)}` : 'Saved and published')
    if (!existing) nav(`/admin/journal/${next.id}`, { replace: true })
  }

  return (
    <div className="space-y-5 pb-24">
      <Link to={home.to} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-wine-900/60 hover:text-wine-900"><ArrowLeft size={14} /> {home.label}</Link>
      <PageHeader title={existing ? p.title || (vogue ? 'Untitled article' : 'Untitled post') : vogue ? 'New Vogue India article' : 'New journal post'} subtitle={vogue ? 'Shown on the Vogue India page under “The Coverage”.' : `${readTime(p)} · ${p.body.length} blocks`}>
        {vogue && <Pill tone="gold">Vogue India article</Pill>}
        {isScheduled(p) ? <Pill tone="gold">Scheduled · {fmtWhen(p.publishAt)}</Pill> : <StatusPill status={p.status} />}
        {existing?.status === 'published' && !isScheduled(existing) && (
          <Link to={vogue ? '/vogue-india' : `/blog/${existing.slug}`} target="_blank" className="inline-flex h-10 items-center gap-1.5 px-2 text-[13px] font-semibold text-wine-700 hover:underline"><ExternalLink size={14} /> {vogue ? 'View page' : 'View post'}</Link>
        )}
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          <Section title={vogue ? 'Article' : 'Post'}>
            <div className="grid gap-4">
              <Field label={vogue ? 'Headline' : 'Title'} required error={errors.title}>
                <Input value={p.title} onChange={(e) => setP((x) => ({ ...x, title: e.target.value, slug: slugTouched ? x.slug : slugify(e.target.value) }))}
                  onPaste={(e) => smartPaste(e, { value: p.title, type: 'h2', plainOnly: true, onText: (t) => setP((x) => ({ ...x, title: t, slug: slugTouched ? x.slug : slugify(t) })) })} placeholder={vogue ? 'The headline as it appears in the publication' : 'e.g. How to care for gold-plated jewellery'} className="text-[15px]" />
              </Field>
              <Field label={vogue ? 'Short description' : 'Introduction'} hint={vogue ? 'Shown under the headline on the Vogue India page' : 'Shown on the journal page and at the top of the post'} error={errors.excerpt}>
                <Textarea rows={3} value={p.excerpt} onChange={(e) => set('excerpt', e.target.value)} onPaste={(e) => smartPaste(e, { value: p.excerpt, type: 'p', onText: (t) => set('excerpt', t.replace(/\s*\n+\s*/g, ' ')) })} placeholder={vogue ? 'One or two sentences about the article - use the approved excerpt where possible.' : 'One or two sentences that invite the reader in.'} />
              </Field>
            </div>
          </Section>

          {vogue && (
            <Section title="Original article" hint="Where the article was published. Use the real link supplied by the publication.">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Publication / source" required error={errors.source}>
                  <Input value={p.source || ''} onChange={(e) => set('source', e.target.value)} placeholder="Vogue India" />
                </Field>
                <Field label="Publication date">
                  <Input type="date" value={(p.publishAt || p.date || '').slice(0, 10)} onChange={(e) => e.target.value && setP((x) => ({ ...x, date: e.target.value, publishAt: `${e.target.value}T00:00` }))} />
                </Field>
                <Field label="Link to the original article" hint="Opens from “Read article”" error={errors.sourceUrl} className="sm:col-span-2">
                  <Input type="url" inputMode="url" value={p.sourceUrl || ''} onChange={(e) => set('sourceUrl', e.target.value)} placeholder="https://www.vogue.in/…" />
                </Field>
              </div>
            </Section>
          )}

          <Section title={vogue ? 'Article text (optional)' : 'Content'} hint={vogue ? `Only needed when there is no link above - the article is then published on this website at ${path}/${slugify(p.slug || p.title) || '…'}.` : 'Build the article from blocks - reorder them with the arrows.'} aside={errors.body && <span className="text-[12.5px] font-medium text-[#9b2335]">{errors.body}</span>}>
            <div className="mb-4"><WordImport onImport={importDoc} /></div>
            <ol className="space-y-3">
              {p.body.map((b, i) => {
                const meta = BLOCKS.find((x) => x.type === b.type)
                return (
                  <li key={b.id} className="border border-gold/30 bg-ivory/70 p-3">
                    <div className="mb-2 flex items-center justify-between">
                      {b.type === 'img' ? (
                        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-wine-900/50"><meta.icon size={14} /> {meta.label}</span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-wine-900/50"><meta.icon size={14} />
                          <Select value={b.type} onChange={(e) => setBlock(b.id, { type: e.target.value })} aria-label="Block type" className="!h-7 !w-auto !border-transparent !bg-transparent !px-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-wine-900/60 hover:!border-wine-900/20">
                            {BLOCKS.filter((x) => x.type !== 'img').map((x) => <option key={x.type} value={x.type}>{x.label}</option>)}
                          </Select>
                        </span>
                      )}
                      <div className="flex gap-0.5">
                        <Button size="sm" variant="quiet" disabled={i === 0} onClick={() => moveBlock(i, -1)} aria-label="Move up"><ChevronUp size={14} /></Button>
                        <Button size="sm" variant="quiet" disabled={i === p.body.length - 1} onClick={() => moveBlock(i, 1)} aria-label="Move down"><ChevronDown size={14} /></Button>
                        <Button size="sm" variant="quiet" onClick={() => removeBlock(b.id)} aria-label="Remove block"><Trash2 size={14} /></Button>
                      </div>
                    </div>
                    {b.type === 'img' ? (
                      <div className="space-y-2">
                        <ImageManager multiple={false} label="Image" images={b.src ? [b.src] : []} onChange={(v) => setBlock(b.id, { src: v[0] || '' })} />
                        <Field label="Alt text" hint="Describes the photo for Google and screen readers" error={errors[`alt-${b.id}`]}>
                          <Input value={b.alt || ''} onChange={(e) => setBlock(b.id, { alt: e.target.value })} placeholder="e.g. Rose gold infinity necklace on ivory satin" />
                        </Field>
                        <Input value={b.text} onChange={(e) => setBlock(b.id, { text: e.target.value })} placeholder="Caption shown under the photo (optional)" />
                      </div>
                    ) : b.type === 'p' ? (
                      <RichText sizes block={b} onChange={(patch) => setBlock(b.id, patch)} onBlocks={(bl, before, after) => pasteBlocks(b.id, bl, before, after)} />
                    ) : b.type === 'ul' || b.type === 'ol' ? (
                      <RichText block={b} rows={Math.min(10, Math.max(3, b.text.split('\n').length + 1))} onChange={(patch) => setBlock(b.id, patch)} onBlocks={(bl, before, after) => pasteBlocks(b.id, bl, before, after)}
                        placeholder={'One point per line, e.g.\nThe base layer sits high, close to the collarbone.\nThe middle layer falls just below it.'} />
                    ) : b.type === 'table' ? (
                      <div>
                        <RichText block={b} rows={Math.min(10, Math.max(4, b.text.split('\n').length + 1))} onChange={(patch) => setBlock(b.id, patch)} onBlocks={(bl, before, after) => pasteBlocks(b.id, bl, before, after)} className="font-mono text-[12.5px]"
                          placeholder={'One row per line, cells separated by |  (first row = headings)\nNeckline | What works | Try\nV-neck | A Y-shape that echoes the V | Eternal Love Infinity Necklace'} />
                        <p className="mt-1 text-[12px] text-wine-900/50">One row per line; separate the cells with a | sign. The first row is the heading row.</p>
                      </div>
                    ) : b.type === 'quote' ? (
                      <div className="space-y-2">
                        <RichText block={b} rows={3} onChange={(patch) => setBlock(b.id, patch)} placeholder="A line worth highlighting…" className="font-display text-[17px]" />
                        <Input value={b.cite || ''} onChange={(e) => setBlock(b.id, { cite: e.target.value })} placeholder="Who said it (optional)" />
                      </div>
                    ) : (
                      <Input value={b.text} onChange={(e) => setBlock(b.id, { text: e.target.value })}
                        onPaste={(e) => smartPaste(e, { value: b.text, type: b.type, onText: (text) => setBlock(b.id, { text }), onBlocks: (bl, before, after) => pasteBlocks(b.id, bl, before, after) })}
                        placeholder={b.type === 'h2' ? 'Section heading' : 'Subheading'} className={b.type === 'h2' ? 'font-display text-[18px]' : 'font-display text-[16px]'} />
                    )}
                  </li>
                )
              })}
            </ol>
            <div className="mt-3 flex flex-wrap gap-2">
              {BLOCKS.map(({ type, label, icon: I }) => (
                <Button key={type} size="sm" variant="ghost" onClick={() => addBlock(type)}><I size={14} /> {label}</Button>
              ))}
            </div>
          </Section>

          {(!vogue || !p.sourceUrl) && <Section title="SEO" hint="How the post appears on Google. Optional - defaults to the title and introduction.">
            <div className="mb-4 border border-wine-900/10 bg-white p-4">
              <p className="truncate text-[12.5px] text-[#4d5156]">kridhyabydevanshi.com › {vogue ? 'vogue-india' : 'blog'} › {slugify(p.slug || p.title) || 'post'}</p>
              <p className="mt-0.5 truncate text-[18px] leading-snug text-[#1a0dab]">{p.seoTitle || `${p.title || 'Post title'} | ${vogue ? 'Kridhya × Vogue India' : 'Kridhya Journal'}`}</p>
              <p className="mt-1 line-clamp-2 text-[13.5px] leading-snug text-[#4d5156]">{p.seoDescription || plainText(p.excerpt) || 'Your meta description appears here.'}</p>
            </div>
            <div className="grid gap-4">
              <Field label="SEO title" hint={`${(p.seoTitle || '').length}/60`}>
                <Input maxLength={70} value={p.seoTitle} onChange={(e) => set('seoTitle', e.target.value)} placeholder={`${p.title || 'Post title'} | Kridhya Journal`} />
              </Field>
              <Field label="Meta description" hint={`${(p.seoDescription || '').length}/160`}>
                <Textarea rows={2} maxLength={170} value={p.seoDescription} onChange={(e) => set('seoDescription', e.target.value)} placeholder={p.excerpt || 'A one-sentence summary shown in Google results.'} />
              </Field>
            </div>
          </Section>}
        </div>

        <div className="space-y-5 lg:sticky lg:top-20 lg:self-start">
          <Section title="Cover image" aside={errors.cover && <span className="text-[12px] font-medium text-[#9b2335]">Required</span>}>
            <ImageManager multiple={false} label="Cover" images={p.cover ? [p.cover] : []} onChange={(v) => set('cover', v[0] || '')} />
            <Field label="Cover alt text" hint="For Google and screen readers" error={errors.coverAlt} className="mt-3">
              <Input value={p.coverAlt} onChange={(e) => set('coverAlt', e.target.value)} placeholder="What the photo shows" />
            </Field>
          </Section>
          <Section title="Settings">
            <div className="grid gap-4">
              {!vogue && <>
              <Field label="Category">
                <Select value={p.category} onChange={(e) => set('category', e.target.value)}>
                  {[...new Set([...POST_CATEGORIES, p.category])].map((c) => <option key={c}>{c}</option>)}
                </Select>
              </Field>
              <Field label="Publish on" hint="Pick a future time to schedule">
                <Input type="datetime-local" value={p.publishAt || `${p.date}T09:00`} onChange={(e) => setP((x) => ({ ...x, publishAt: e.target.value, date: e.target.value.slice(0, 10) }))} />
              </Field>
              {p.publishAt && new Date(p.publishAt) > new Date() && (
                <p className="-mt-2 flex items-center gap-1.5 text-[12.5px] text-gold-deep"><CalendarClock size={14} /> Goes live automatically on {fmtWhen(p.publishAt)}</p>
              )}
              </>}
              {vogue && <p className="text-[12.5px] leading-snug text-wine-900/60">Change the order of articles in <Link to="/admin/vogue?tab=articles" className="font-semibold text-wine-700 hover:underline">Vogue India › Articles</Link>.</p>}
              <Field label="Web address" hint={`${path}/${slugify(p.slug) || '…'}`} error={errors.slug}>
                <Input value={p.slug} onChange={(e) => { setSlugTouched(true); set('slug', e.target.value) }} />
              </Field>
            </div>
          </Section>
          {existing && (
            <Button variant="quiet" className="w-full text-[#9b2335] hover:bg-[#f8e3e6] hover:text-[#9b2335]" onClick={() => setDel(true)}><Trash2 size={15} /> {vogue ? 'Delete article' : 'Delete post'}</Button>
          )}
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-gold/30 bg-ivory/95 backdrop-blur lg:left-[248px]">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <p className="text-[13px] text-wine-900/60">{dirty ? 'You have unsaved changes' : 'No unsaved changes'}</p>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => save('draft')}>{p.status === 'published' ? 'Unpublish' : 'Save draft'}</Button>
            <Button onClick={() => save('published')}>{p.publishAt && new Date(p.publishAt) > new Date() ? 'Schedule' : existing?.status === 'published' ? 'Save changes' : 'Publish'}</Button>
          </div>
        </div>
      </div>

      <Confirm open={del} title={`Delete “${p.title}”?`} body={vogue ? "This removes the article from the Vogue India page and can't be undone." : "This removes the post from the journal and can't be undone."} onConfirm={() => { deletePost(p.id); nav(home.to) }} onClose={() => setDel(false)} />
      <Confirm open={!!pendingImport} title="Replace with the Word document?" body="The title, introduction, SEO details and all content blocks will be replaced by what is in the document. The cover image stays." confirmLabel="Replace" onConfirm={() => applyImport(pendingImport)} onClose={() => setPendingImport(null)} />
      <Toast message={toast} onDone={() => setToast('')} />
    </div>
  )
}
