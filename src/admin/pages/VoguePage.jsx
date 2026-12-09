import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronDown, ChevronUp, ExternalLink, Gem, Link2, Newspaper, Pencil, Plus, X } from 'lucide-react'
import { byArticleOrder, isVogueArticle, isVogueListing, mergeVoguePage, useAdmin } from '../store'
import { VOGUE_SECTIONS } from '../../data/vogue'
import { formatPrice } from '../../data/site'
import { Button, Card, Confirm, Empty, Field, ImageManager, Input, PageHeader, Section, StatusPill, Textarea, Toast, Toggle, cx } from '../ui'

const TABS = [
  ['page', 'Page content'],
  ['articles', 'Articles'],
  ['collection', 'Collection'],
]

// Admin > Vogue India: everything on /vogue-india - page copy & images, section order, articles and products.
export default function VoguePage() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.some(([v]) => v === params.get('tab')) ? params.get('tab') : 'page'
  const { data } = useAdmin()
  const articles = data.posts.filter(isVogueArticle)
  const products = data.products.filter(isVogueListing)
  const count = { articles: articles.length, collection: products.length }
  return (
    <div className="space-y-5 pb-24">
      <PageHeader title="Vogue India" subtitle="The editorial page at /vogue-india: its words and images, the press articles and the jewellery collection.">
        <a href="/vogue-india" target="_blank" rel="noreferrer"><Button variant="ghost"><ExternalLink size={15} /> View page</Button></a>
      </PageHeader>
      <div role="tablist" aria-label="Vogue India" className="scrollbar-none flex gap-1 overflow-x-auto border-b border-wine-900/10">
        {TABS.map(([v, label]) => (
          <button key={v} type="button" role="tab" aria-selected={tab === v} onClick={() => setParams({ tab: v }, { replace: true })}
            className={cx('-mb-px inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 text-[12px] font-semibold uppercase tracking-[0.14em]', tab === v ? 'border-wine-800 text-wine-900' : 'border-transparent text-wine-900/55 hover:text-wine-900')}>
            {label} {count[v] !== undefined && <span className="num rounded-full bg-wine-900/[0.07] px-2 py-0.5 text-[11px]">{count[v]}</span>}
          </button>
        ))}
      </div>
      {tab === 'page' && <PageContent key={data.vogue?.updatedAt || 0} />}
      {tab === 'articles' && <Articles articles={articles} />}
      {tab === 'collection' && <Collection products={products} />}
    </div>
  )
}

/* ---------- page content ---------- */

function PageContent() {
  const { data, saveVogue } = useAdmin()
  const saved = useMemo(() => mergeVoguePage(data.vogue), [data.vogue])
  const [v, setV] = useState(() => structuredClone(saved))
  const [toast, setToast] = useState('')
  const [err, setErr] = useState('')
  const dirty = JSON.stringify(v) !== JSON.stringify(saved)
  const set = (part, k, val) => setV((x) => ({ ...x, [part]: { ...x[part], [k]: val } }))
  const bind = (part, k) => ({ value: v[part][k] || '', onChange: (e) => set(part, k, e.target.value) })
  const moveSection = (i, d) => setV((x) => { const s = [...x.sections]; [s[i], s[i + d]] = [s[i + d], s[i]]; return { ...x, sections: s } })
  const showSection = (id, visible) => setV((x) => ({ ...x, sections: x.sections.map((s) => (s.id === id ? { ...s, visible } : s)) }))
  const setGallery = (list) => setV((x) => ({ ...x, about: { ...x.about, gallery: list, galleryAlt: list.map((src) => x.about.galleryAlt?.[x.about.gallery.indexOf(src)] || '') } }))

  const save = () => {
    setErr('')
    if (!v.hero.title.trim()) return setErr('The hero headline cannot be empty.')
    if (v.hero.image && !v.hero.imageAlt.trim()) return setErr('Describe the hero image (alt text) - it is used by Google and screen readers.')
    if (v.closing.image && !v.closing.imageAlt.trim()) return setErr('Describe the closing banner image (alt text).')
    if ((v.about.gallery || []).some((_, i) => !(v.about.galleryAlt?.[i] || '').trim())) return setErr('Describe each editorial image (alt text).')
    saveVogue(v)
    setToast('Saved - the Vogue India page is updated')
  }
  const cta = 'Use #collection to scroll to the products, a page such as /shop, or a full https:// link.'

  return (
    <>
      {err && <p role="alert" className="border border-[#e8b9c0] bg-[#fdf2f4] px-4 py-3 text-[13.5px] font-medium text-[#9b2335]">{err}</p>}
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-5">
          <Section title="Hero banner" hint="The first thing visitors see: a large photo with the headline.">
            <div className="grid gap-4">
              <Field label="Small line above the headline"><Input {...bind('hero', 'eyebrow')} placeholder="As featured in Vogue India" /></Field>
              <Field label="Headline" required><Input {...bind('hero', 'title')} className="text-[15px]" /></Field>
              <Field label="Introduction"><Textarea rows={3} {...bind('hero', 'intro')} /></Field>
              <Field label="Hero image" hint="Wide photos work best (at least 1920 px)">
                <ImageManager multiple={false} label="Hero image" images={v.hero.image ? [v.hero.image] : []} onChange={(l) => set('hero', 'image', l[0] || '')} />
              </Field>
              <Field label="Phone image (optional)" hint="A portrait (4:5) crop for phones - the wide image is used when empty">
                <ImageManager multiple={false} label="Phone image" images={v.hero.imageMobile ? [v.hero.imageMobile] : []} onChange={(l) => set('hero', 'imageMobile', l[0] || '')} />
              </Field>
              <Field label="Image description (alt text)"><Input {...bind('hero', 'imageAlt')} placeholder="What the photo shows" /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Link text"><Input {...bind('hero', 'ctaLabel')} placeholder="Shop the edit" /></Field>
                <Field label="Link goes to" hint="#collection"><Input {...bind('hero', 'ctaLink')} /></Field>
              </div>
              <p className="-mt-2 text-[12px] text-wine-900/50">{cta}</p>
            </div>
          </Section>

          <Section title="Coverage heading" hint="Above the list of articles. Add the articles themselves in the Articles tab.">
            <Headings bind={(k) => bind('coverage', k)} />
          </Section>

          <Section title="About the feature" hint="The brand story: who Kridhya is, the design philosophy, the craft and what the feature means.">
            <div className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Small line"><Input {...bind('about', 'eyebrow')} /></Field>
                <Field label="Heading"><Input {...bind('about', 'title')} /></Field>
              </div>
              <Field label="Story" hint="Leave a blank line between paragraphs. **bold** and *italic* work.">
                <Textarea rows={10} {...bind('about', 'body')} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Pull quote"><Textarea rows={2} {...bind('about', 'quote')} /></Field>
                <Field label="Quote credit"><Input {...bind('about', 'quoteCite')} /></Field>
              </div>
              <Field label="Editorial images" hint="Any number - laid out as an asymmetric grid">
                <ImageManager label="Images" images={v.about.gallery || []} onChange={setGallery} />
              </Field>
              {(v.about.gallery || []).map((src, i) => (
                <div key={src + i} className="flex items-center gap-3">
                  <img src={src} alt="" className="h-11 w-11 shrink-0 bg-cream object-cover" />
                  <Input aria-label={`Description of editorial image ${i + 1}`} value={v.about.galleryAlt?.[i] || ''} placeholder={`Image ${i + 1}: what the photo shows`}
                    onChange={(e) => setV((x) => { const alt = [...(x.about.galleryAlt || [])]; alt[i] = e.target.value; return { ...x, about: { ...x.about, galleryAlt: alt } } })} />
                </div>
              ))}
            </div>
          </Section>

          <Section title="Collection heading" hint="Above the products. Choose the products in the Collection tab.">
            <Headings bind={(k) => bind('collection', k)} />
          </Section>

          <Section title="Closing banner" hint="A full-width photo with a final line and a button.">
            <div className="grid gap-4">
              <Field label="Headline"><Input {...bind('closing', 'title')} /></Field>
              <Field label="Text"><Textarea rows={2} {...bind('closing', 'body')} /></Field>
              <Field label="Banner image">
                <ImageManager multiple={false} label="Banner image" images={v.closing.image ? [v.closing.image] : []} onChange={(l) => set('closing', 'image', l[0] || '')} />
              </Field>
              <Field label="Image description (alt text)"><Input {...bind('closing', 'imageAlt')} /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Button text"><Input {...bind('closing', 'ctaLabel')} /></Field>
                <Field label="Button goes to" hint="#collection"><Input {...bind('closing', 'ctaLink')} /></Field>
              </div>
              <p className="-mt-2 text-[12px] text-wine-900/50">{cta}</p>
            </div>
          </Section>

          <Section title="SEO & sharing" hint="How the page appears on Google and when shared on WhatsApp or social media.">
            <div className="mb-4 border border-wine-900/10 bg-white p-4">
              <p className="truncate text-[12.5px] text-[#4d5156]">kridhyabydevanshi.com › vogue-india</p>
              <p className="mt-0.5 truncate text-[18px] leading-snug text-[#1a0dab]">{v.seo.title || v.hero.title}</p>
              <p className="mt-1 line-clamp-2 text-[13.5px] leading-snug text-[#4d5156]">{v.seo.description}</p>
            </div>
            <div className="grid gap-4">
              <Field label="Page title" hint={`${(v.seo.title || '').length}/60`}><Input maxLength={70} {...bind('seo', 'title')} /></Field>
              <Field label="Meta description" hint={`${(v.seo.description || '').length}/160`}><Textarea rows={2} maxLength={170} {...bind('seo', 'description')} /></Field>
              <Field label="Share image" hint="Optional - the hero image is used otherwise">
                <ImageManager multiple={false} label="Share image" images={v.seo.image ? [v.seo.image] : []} onChange={(l) => set('seo', 'image', l[0] || '')} />
              </Field>
            </div>
          </Section>
        </div>

        <div className="min-w-0 space-y-5 lg:sticky lg:top-20 lg:self-start">
          <Section title="Sections" hint="Switch sections on or off and change their order.">
            <ol className="divide-y divide-wine-900/10 border border-wine-900/10">
              {v.sections.map((s, i) => (
                <li key={s.id} className="flex items-center gap-2 p-2.5">
                  <Toggle checked={s.visible} onChange={(c) => showSection(s.id, c)} label={`Show ${VOGUE_SECTIONS.find((x) => x.id === s.id)?.label}`} />
                  <span className={cx('flex-1 text-[13.5px] font-semibold', !s.visible && 'text-wine-900/40')}>{VOGUE_SECTIONS.find((x) => x.id === s.id)?.label}</span>
                  <Button size="sm" variant="quiet" disabled={i === 0} onClick={() => moveSection(i, -1)} aria-label="Move up"><ChevronUp size={14} /></Button>
                  <Button size="sm" variant="quiet" disabled={i === v.sections.length - 1} onClick={() => moveSection(i, 1)} aria-label="Move down"><ChevronDown size={14} /></Button>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-[12px] leading-snug text-wine-900/55">Articles and Collection stay hidden on the website until they have at least one published item.</p>
          </Section>
          <Section title="Header link" aside={<Toggle checked={v.showInNav !== false} onChange={(c) => setV((x) => ({ ...x, showInNav: c }))} label="Show Vogue India in the header" />}>
            <p className="text-[13px] text-wine-900/60">Show “Vogue India” in the website’s main menu.</p>
          </Section>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-gold/30 bg-ivory/95 backdrop-blur lg:left-[248px]">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <p className="text-[13px] text-wine-900/60">{dirty ? 'You have unsaved changes' : 'No unsaved changes'}</p>
          <div className="flex gap-2">
            {dirty && <Button variant="ghost" onClick={() => setV(structuredClone(saved))}>Discard</Button>}
            <Button onClick={save} disabled={!dirty}>Save & publish</Button>
          </div>
        </div>
      </div>
      <Toast message={toast} onDone={() => setToast('')} />
    </>
  )
}

function Headings({ bind }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Small line"><Input {...bind('eyebrow')} /></Field>
      <Field label="Heading"><Input {...bind('title')} /></Field>
      <Field label="Introduction" className="sm:col-span-2"><Textarea rows={2} {...bind('intro')} /></Field>
    </div>
  )
}

/* ---------- articles ---------- */

function Articles({ articles }) {
  const { savePosts } = useAdmin()
  const nav = useNavigate()
  const list = [...articles].sort(byArticleOrder)
  // reordering renumbers the whole list 1..n so the order is explicit for every article
  const move = (i, d) => {
    const next = [...list]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    savePosts(next.map((p, n) => ({ ...p, order: n + 1 })).filter((p) => p.order !== articles.find((x) => x.id === p.id)?.order))
  }
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-wine-900/10 px-4 py-3 sm:px-5">
        <p className="text-[13px] text-wine-900/60">The first article is shown large at the top of “The Coverage”. Use the arrows to change the order.</p>
        <Link to="/admin/journal/new?kind=vogue"><Button size="sm"><Plus size={14} /> Add article</Button></Link>
      </div>
      {list.length === 0 ? (
        <Empty icon={Newspaper} title="No Vogue India articles yet" body="Add each article with its headline, a cover image, the publication date and the link to the original. The coverage section appears on the page once one is published."
          action={<Link to="/admin/journal/new?kind=vogue"><Button size="sm"><Plus size={14} /> Add the first article</Button></Link>} />
      ) : (
        <ol className="divide-y divide-wine-900/10">
          {list.map((p, i) => (
            <li key={p.id} className="flex items-center gap-3 px-4 py-3 hover:bg-wine-900/[0.02] sm:px-5">
              <span className="num w-5 shrink-0 text-center text-[12.5px] font-semibold text-wine-900/45">{i + 1}</span>
              <button type="button" onClick={() => nav(`/admin/journal/${p.id}`)} className="flex min-w-0 flex-1 items-center gap-4 text-left">
                <img src={p.cover || '/images/generated/satin-beige.webp'} alt="" className="h-14 w-20 shrink-0 bg-cream object-cover" />
                <span className="min-w-0">
                  <span className="block truncate text-[14.5px] font-semibold hover:underline">{p.title || 'Untitled article'}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 truncate text-[12.5px] text-wine-900/55">
                    {p.source || 'Vogue India'} · {new Date(p.publishAt || p.date).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
                    {p.sourceUrl ? <><Link2 size={12} /> links to original</> : ' · on this website'}
                  </span>
                </span>
              </button>
              <StatusPill status={p.status} />
              <div className="flex gap-0.5">
                <Button size="sm" variant="quiet" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${p.title} up`}><ChevronUp size={14} /></Button>
                <Button size="sm" variant="quiet" disabled={i === list.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${p.title} down`}><ChevronDown size={14} /></Button>
                <Button size="sm" variant="quiet" onClick={() => nav(`/admin/journal/${p.id}`)} aria-label={`Edit ${p.title}`}><Pencil size={14} /></Button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}

/* ---------- collection ---------- */

const byVogueOrder = (a, b) => (a.vogueOrder ?? 1e9) - (b.vogueOrder ?? 1e9) || a.name.localeCompare(b.name)

function Collection({ products }) {
  const { saveProduct, saveProducts } = useAdmin()
  const nav = useNavigate()
  const [remove, setRemove] = useState(null)
  const [toast, setToast] = useState('')
  const list = [...products].sort(byVogueOrder)
  const renumber = (next) => saveProducts(next.map((p, n) => ({ ...p, vogueOrder: n + 1 })).filter((p) => p.vogueOrder !== products.find((x) => x.id === p.id)?.vogueOrder))
  const move = (i, d) => { const next = [...list]; [next[i], next[i + d]] = [next[i + d], next[i]]; renumber(next) }
  const publish = (p, on) => {
    if (on && !p.images.length) return setToast('Add an image to this product before publishing it')
    saveProduct({ ...p, status: on ? 'published' : 'draft' })
  }

  return (
    <>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-wine-900/10 px-4 py-3 sm:px-5">
          <p className="text-[13px] text-wine-900/60">Products shown under “The Vogue India Edit”, in this order. Published products only.</p>
          <div className="flex flex-wrap gap-2">
            <Link to="/admin/products/new?listing=vogue"><Button size="sm"><Plus size={14} /> New Vogue India product</Button></Link>
            <Link to="/admin/products/new?listing=both"><Button size="sm" variant="ghost"><Gem size={14} /> New Kridhya + Vogue India product</Button></Link>
          </div>
        </div>
        {list.length === 0 ? (
          <Empty icon={Gem} title="No products in the collection yet" body="Create a Vogue India product, or one for both pages (that makes a separate Kridhya product for the shop too). The section appears on the page once one is published." />
        ) : (
          <ol className="divide-y divide-wine-900/10">
            {list.map((p, i) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-wine-900/[0.02] sm:flex-nowrap sm:px-5">
                <span className="num w-5 shrink-0 text-center text-[12.5px] font-semibold text-wine-900/45">{i + 1}</span>
                <button type="button" onClick={() => nav(`/admin/products/${p.id}`)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <img src={p.images[0] || '/images/generated/satin-beige.webp'} alt="" className="h-12 w-12 shrink-0 bg-cream object-cover" />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold hover:underline">{p.name || 'Untitled product'}</span>
                    <span className="num mt-0.5 block text-[12.5px] text-wine-900/55">{formatPrice(Number(p.price) || 0)} · Vogue India only</span>
                  </span>
                </button>
                <span className="inline-flex items-center gap-2 text-[12.5px] text-wine-900/60">
                  <Toggle checked={p.status === 'published'} onChange={(c) => publish(p, c)} label={`Publish ${p.name}`} />
                  <span className="w-16">{p.status === 'published' ? 'Published' : 'Draft'}</span>
                </span>
                <div className="flex gap-0.5">
                  <Button size="sm" variant="quiet" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${p.name} up`}><ChevronUp size={14} /></Button>
                  <Button size="sm" variant="quiet" disabled={i === list.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${p.name} down`}><ChevronDown size={14} /></Button>
                  <Button size="sm" variant="quiet" onClick={() => nav(`/admin/products/${p.id}`)} aria-label={`Edit ${p.name}`}><Pencil size={14} /></Button>
                  <Button size="sm" variant="quiet" onClick={() => setRemove(p)} aria-label={`Remove ${p.name} from the collection`}><X size={14} /></Button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>
      <Confirm open={!!remove} confirmLabel="Remove" title={`Remove “${remove?.name}” from the Vogue India collection?`}
        body="It will become a Kridhya product and appear in the shop instead. To hide it completely, set it to Draft."
        onConfirm={() => { saveProduct({ ...remove, listing: 'shop' }); setToast('Removed from the Vogue India collection') }} onClose={() => setRemove(null)} />
      <Toast message={toast} onDone={() => setToast('')} />
    </>
  )
}

