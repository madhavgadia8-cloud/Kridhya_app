import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ProductCard } from '../components/ui'
import { EASE, FadeUp, Stagger } from '../components/motion'
import { IconArrow } from '../components/Icons'
import { LotusMark } from '../components/Logo'
import { srcSetFor } from '../data/images'
import { VOGUE, vogueProducts } from '../data/vogue'
import { formatPrice } from '../data/site'
import useDocumentMeta from '../hooks/useDocumentMeta'
import { useCatalogueVersion } from '../lib/catalogue'
import { renderInline } from '../lib/richtext'

// Vogue India editorial page. Every word, image, article and product here is managed in Admin > Vogue India
// (page copy in settings 'vogue', articles = posts of kind 'vogue', products = listing 'vogue' or 'both').
// Layout follows the vogue.in home page grammar (white page, left-aligned section labels on a hairline, a big lead
// picture with a centred italic headline, 4-up story rows, a dark feature card beside two staggered columns, a framed
// promo box) using open-source type and NO Vogue logo, masthead artwork or other brand asset - the "Vogue India"
// name is set as plain text in the collaboration lockup.

const FONT_HREF = 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400..800;1,400..700&display=swap'
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '')
const paragraphs = (text = '') => text.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean)

function useVogueFont() {
  useEffect(() => {
    if (document.querySelector(`link[href="${FONT_HREF}"]`)) return
    const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: FONT_HREF })
    document.head.appendChild(l)
  }, [])
}

// Open Graph tags + structured data for this page (removed again when leaving it).
function useSeoExtras(page, products, articles) {
  useEffect(() => {
    const url = window.location.origin + '/vogue-india'
    const image = page.seo.image || page.hero.image
    const abs = (src) => (src && src.startsWith('/') ? window.location.origin + src : src)
    const added = []
    const meta = (prop, content) => {
      if (!content) return
      let el = document.head.querySelector(`meta[property="${prop}"]`)
      if (!el) { el = document.createElement('meta'); el.setAttribute('property', prop); document.head.appendChild(el); added.push(el) }
      el.setAttribute('content', content)
    }
    meta('og:type', 'website')
    meta('og:title', page.seo.title)
    meta('og:url', url)
    meta('og:image', abs(image))
    meta('og:image:alt', page.hero.imageAlt)
    const ld = document.createElement('script')
    ld.type = 'application/ld+json'
    ld.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: page.seo.title,
      description: page.seo.description,
      url,
      image: abs(image),
      isPartOf: { '@type': 'WebSite', name: 'Kridhya by Devanshi', url: window.location.origin },
      mainEntity: {
        '@type': 'ItemList',
        name: page.collection.title,
        itemListElement: products.map((p, i) => ({
          '@type': 'ListItem', position: i + 1, url: `${window.location.origin}/product/${p.slug}`, name: p.name,
        })),
      },
      ...(articles.length ? {
        subjectOf: articles.map((a) => ({
          '@type': 'Article', headline: a.title, datePublished: a.date, image: abs(a.cover),
          url: a.sourceUrl || `${window.location.origin}/vogue-india/${a.slug}`,
          publisher: { '@type': 'Organization', name: a.source || 'Vogue India' },
        })),
      } : {}),
    })
    document.head.appendChild(ld)
    return () => { ld.remove(); added.forEach((el) => el.remove()) }
  }, [page, products, articles])
}

// CTA destinations: '#section' scrolls on this page, http(s) opens a new tab, anything else is a site route.
function Cta({ to, className, children }) {
  if (!to) return null
  if (to.startsWith('#'))
    return (
      <a href={to} className={className} onClick={(e) => {
        const el = document.getElementById(to.slice(1))
        if (!el) return
        e.preventDefault()
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }}>{children}</a>
    )
  if (/^https?:\/\//.test(to)) return <a href={to} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>
  return <Link to={to} className={className}>{children}</Link>
}


const rise = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.9, ease: EASE } } }

// Section label, as on vogue.in: small uppercase words, left-aligned, sitting on a full-width hairline.
function Label({ id, children, aside }) {
  return (
    <div className="flex items-end justify-between gap-4 border-t border-black/15 pt-3">
      <h2 id={id} className="scroll-mt-32 font-sans text-[12px] font-semibold uppercase tracking-[0.16em] text-black">{children}</h2>
      {aside}
    </div>
  )
}
const Rubric = ({ children, className = '' }) => <p className={`text-[10.5px] font-semibold uppercase tracking-[0.16em] text-black/60 ${className}`}>{children}</p>
const Byline = ({ a, className = '' }) => (
  <div className={`text-[10.5px] uppercase tracking-[0.12em] ${className}`}>
    <p className="font-semibold">By {a.source || 'Vogue India'}</p>
    {a.date && <time dateTime={a.date} className="mt-1 block normal-case tracking-normal opacity-60">{fmtDate(a.date)}</time>}
  </div>
)
const BlackButton = ({ to, children }) => (
  <Cta to={to} className="inline-flex min-h-[44px] items-center justify-center gap-2 bg-black px-6 text-[11.5px] font-semibold uppercase tracking-[0.18em] text-white transition-colors hover:bg-wine-800">{children}</Cta>
)

/* ---------- masthead: Kridhya × Vogue India collaboration lockup ---------- */

function Masthead({ nav }) {
  return (
    <header className="pt-28 sm:pt-32">
      <div className="container-site">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, ease: EASE }} className="py-7 text-center sm:py-10">
          <p className="text-[10px] font-semibold uppercase tracking-[0.32em] text-black/45 sm:text-[11px]">In collaboration</p>
          <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:mt-7 sm:gap-7 lg:gap-10">
            {/* left: the Kridhya lockup, exactly as in the site header (mark + KRIDHYA / BY DEVANSHI AGARWAL), scaled up */}
            <div className="flex justify-end">
              <span className="inline-flex items-center gap-2.5 sm:gap-4">
                <LotusMark className="h-9 w-9 shrink-0 text-gold sm:h-14 sm:w-14 lg:h-16 lg:w-16" />
                <span className="flex flex-col items-start leading-none">
                  <span className="font-brand text-[15px] font-medium tracking-[0.32em] sm:text-[26px] lg:text-[32px]">KRIDHYA</span>
                  <span className="mt-1.5 whitespace-nowrap font-brand text-[7px] font-medium tracking-[0.24em] text-gold-deep sm:mt-2.5 sm:text-[11px] sm:tracking-[0.28em] lg:text-[13px]">BY DEVANSHI AGARWAL</span>
                </span>
              </span>
            </div>
            {/* centre: the collab mark between two hairlines */}
            <span aria-hidden="true" className="flex flex-col items-center gap-1.5 sm:gap-2">
              <span className="h-4 w-px bg-black/20 sm:h-7" />
              <span className="font-vogue text-[22px] font-light leading-none text-black/70 sm:text-[34px]">×</span>
              <span className="h-4 w-px bg-black/20 sm:h-7" />
            </span>
            {/* right: Vogue India in plain type (deliberately not the magazine's logo artwork) */}
            <div className="flex justify-start">
              <span className="flex flex-col items-center leading-none">
                <span className="font-vogue text-[22px] font-medium uppercase tracking-[0.08em] [margin-right:-0.08em] sm:text-[40px] lg:text-[48px]">Vogue</span>
                <span className="mt-1 text-[7px] font-semibold uppercase tracking-[0.5em] [margin-right:-0.5em] sm:mt-1.5 sm:text-[11px] lg:text-[13px]">India</span>
              </span>
            </div>
          </div>
          <h1 className="mt-6 font-vogue text-[15px] italic text-black/60 sm:mt-8 sm:text-[18px]">
            <span className="sr-only">Kridhya by Devanshi Agarwal × Vogue India: </span>The Vogue India Edit
          </h1>
        </motion.div>
        {nav.length > 1 && (
          <nav aria-label="On this page" className="scrollbar-none -mx-5 overflow-x-auto border-y border-black/15 px-5 sm:mx-0 sm:px-0">
            <ul className="mx-auto flex w-max items-center gap-6 sm:gap-9">
              {nav.map(([label, id]) => (
                <li key={id}>
                  <Cta to={`#${id}`} className="inline-flex min-h-[40px] items-center text-[10.5px] font-semibold uppercase tracking-[0.18em] text-black/75 hover:text-black">{label}</Cta>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </header>
  )
}

/* ---------- hero: "In Vogue" lead story ---------- */

function Hero({ c }) {
  return (
    <section aria-labelledby="vogue-hero" className="container-site pt-10 sm:pt-14">
      <Label>{c.eyebrow || 'In Vogue'}</Label>
      {c.image && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.2, ease: EASE }} className="relative mt-5 aspect-[4/5] overflow-hidden bg-neutral-100 sm:aspect-[16/9]">
          {/* phones get the portrait crop when one is set (the box is 4:5 there) */}
          <picture>
            {c.imageMobile && <source media="(max-width: 639px)" srcSet={c.imageMobile} />}
            <img src={c.image} srcSet={srcSetFor(c.image)} sizes="(min-width: 1280px) 1240px, 100vw" alt={c.imageAlt || ''} fetchpriority="high" className="absolute inset-0 h-full w-full object-cover" />
          </picture>
        </motion.div>
      )}
      <div className="mx-auto max-w-3xl pt-6 text-center sm:pt-8">
        <Rubric>Kridhya by Devanshi Agarwal</Rubric>
        <motion.h2 id="vogue-hero" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 0.15, ease: EASE }}
          className="mt-3 font-vogue text-[clamp(1.6rem,3.4vw,2.6rem)] font-normal italic leading-[1.1]">
          {c.title}
        </motion.h2>
        {c.intro && <p className="mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed text-black/65">{c.intro}</p>}
        {c.ctaLabel && <div className="mt-6"><BlackButton to={c.ctaLink}>{c.ctaLabel}</BlackButton></div>}
      </div>
    </section>
  )
}

/* ---------- coverage: "Read now" row + feature block ---------- */

function ArticleLink({ a, className, children }) {
  if (a.sourceUrl) return <a href={a.sourceUrl} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>
  return <Link to={`/vogue-india/${a.slug}`} className={className}>{children}</Link>
}
function ReadArticle({ a, light }) {
  return (
    <span className={`mt-3 inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.16em] ${light ? 'text-white' : 'text-black'}`}>
      <span className="link-underline">Read article</span>
      <IconArrow size={12} className={a.sourceUrl ? '-rotate-45' : ''} />
      {a.sourceUrl && <span className="sr-only">(opens {a.source || 'the publication'} in a new tab)</span>}
    </span>
  )
}

// Story card: picture, rubric, headline, short intro, byline, read link.
function StoryCard({ a, ratio = 'aspect-[3/4]', sizes = '(min-width: 1024px) 24vw, 50vw' }) {
  return (
    <motion.article variants={rise}>
      <ArticleLink a={a} className="group block">
        <div className={`overflow-hidden bg-neutral-100 ${ratio}`}>
          <img src={a.cover} srcSet={srcSetFor(a.cover)} sizes={sizes} alt={a.coverAlt || a.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-[1.2s] ease-luxe group-hover:scale-[1.03]" />
        </div>
        <Rubric className="mt-3">{a.category && a.category !== 'Vogue India' ? a.category : 'Vogue India'}</Rubric>
        <h3 className="mt-1.5 font-sans text-[14.5px] font-semibold leading-snug text-black group-hover:underline sm:text-[15.5px]">{a.title}</h3>
        {a.excerpt && <p className="mt-1.5 line-clamp-2 text-[13px] leading-snug text-black/60">{renderInline(a.excerpt)}</p>}
        <Byline a={a} className="mt-2.5 text-black" />
        <ReadArticle a={a} />
      </ArticleLink>
    </motion.article>
  )
}

// Dark feature card with the headline set over the picture (the "Forces of Fashion" card on vogue.in).
function FeatureCard({ a }) {
  return (
    <ArticleLink a={a} className="group relative block aspect-[4/5] overflow-hidden bg-black text-white">
      <img src={a.cover} srcSet={srcSetFor(a.cover)} sizes="(min-width: 1024px) 48vw, 100vw" alt={a.coverAlt || a.title} loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-90 transition-transform duration-[1.4s] ease-luxe group-hover:scale-[1.03]" />
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-6 text-center sm:p-10">
        <Rubric className="!text-white/75">{a.source || 'Vogue India'}</Rubric>
        <h3 className="mx-auto mt-2 max-w-md font-sans text-[clamp(1.25rem,2.2vw,1.75rem)] font-semibold leading-tight">{a.title}</h3>
        {a.excerpt && <p className="mx-auto mt-2 line-clamp-2 max-w-md text-[13.5px] text-white/75">{renderInline(a.excerpt)}</p>}
        <Byline a={a} className="mt-3 text-white" />
        <ReadArticle a={a} light />
      </div>
    </ArticleLink>
  )
}

function Coverage({ c, articles }) {
  const row = articles.slice(0, 4)
  const [feature, ...more] = articles.slice(4)
  const cols = [more.filter((_, i) => i % 2 === 0), more.filter((_, i) => i % 2 === 1)]
  return (
    <section aria-labelledby="vogue-coverage" className="container-site pt-14 sm:pt-20">
      <Label id="vogue-coverage">{c.title || 'Read now'}</Label>
      {c.intro && <p className="mt-3 max-w-2xl text-[14px] text-black/60">{c.intro}</p>}
      <Stagger className="mt-5 grid grid-cols-2 gap-x-4 gap-y-9 lg:grid-cols-4 lg:gap-x-5">
        {row.map((a) => <StoryCard key={a.slug} a={a} />)}
      </Stagger>
      {feature && (
        <div className="mt-14 sm:mt-20">
          <Label>{c.eyebrow || 'In the press'}</Label>
          <div className="mt-5 grid gap-x-5 gap-y-9 lg:grid-cols-12">
            <FadeUp className="lg:col-span-6">
              <FeatureCard a={feature} />
            </FadeUp>
            {more.length > 0 && (
              <div className="grid grid-cols-2 gap-x-4 lg:col-span-6 lg:gap-x-5">
                {cols.map((col, ci) => (
                  <Stagger key={ci} className={`space-y-9 ${ci === 1 ? 'pt-16 sm:pt-24' : ''}`}>
                    {col.map((a, i) => <StoryCard key={a.slug} a={a} ratio={(i + ci) % 2 ? 'aspect-square' : 'aspect-[4/5]'} sizes="(min-width: 1024px) 24vw, 50vw" />)}
                  </Stagger>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

/* ---------- about the feature: full-bleed picture story ("Beauty 101" block) ---------- */

function About({ c }) {
  const body = paragraphs(c.body)
  const [lead, ...gallery] = (c.gallery || []).map((src, i) => ({ src, alt: c.galleryAlt?.[i] || '' })).filter((g) => g.src)
  return (
    <section aria-labelledby="vogue-about" className="container-site pt-14 sm:pt-20">
      <Label>{c.eyebrow || 'About the feature'}</Label>
      {lead && (
        <FadeUp className="relative mt-5 aspect-[4/5] overflow-hidden bg-neutral-100 sm:aspect-[16/8]">
          <img src={lead.src} srcSet={srcSetFor(lead.src)} sizes="(min-width: 1280px) 1240px, 100vw" alt={lead.alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        </FadeUp>
      )}
      <div className="mx-auto max-w-3xl pt-6 text-center sm:pt-8">
        <Rubric>The story</Rubric>
        <FadeUp as="h2" id="vogue-about" className="mt-2 scroll-mt-32 font-sans text-[clamp(1.35rem,2.6vw,2rem)] font-semibold leading-tight text-black">{c.title}</FadeUp>
        <p className="mt-2 text-[10.5px] font-semibold uppercase tracking-[0.12em]">By Kridhya by Devanshi Agarwal</p>
      </div>
      <div className="mx-auto mt-8 max-w-2xl space-y-5 text-[16px] leading-[1.8] text-black/80">
        {body.map((p, i) => <p key={i} className={i === 0 ? 'vogue-dropcap' : ''}>{renderInline(p)}</p>)}
      </div>
      {c.quote && (
        <FadeUp as="figure" className="mx-auto mt-10 max-w-2xl border-y border-black/15 py-8 text-center">
          <blockquote className="font-vogue text-[clamp(1.5rem,2.8vw,2.2rem)] italic leading-[1.2]">“{c.quote}”</blockquote>
          {c.quoteCite && <figcaption className="mt-3 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-black/55">{c.quoteCite}</figcaption>}
        </FadeUp>
      )}
      {gallery.length > 0 && (
        <div className={`mt-10 grid gap-4 sm:gap-5 ${gallery.length === 1 ? '' : 'grid-cols-2'}`}>
          {gallery.map((g, i) => (
            <FadeUp key={g.src + i} delay={(i % 2) * 0.08} className={`overflow-hidden bg-neutral-100 ${gallery.length === 1 ? 'aspect-[16/9]' : 'aspect-[4/5]'}`}>
              <img src={g.src} srcSet={srcSetFor(g.src)} sizes="(min-width: 768px) 50vw, 50vw" alt={g.alt} loading="lazy" className="h-full w-full object-cover" />
            </FadeUp>
          ))}
        </div>
      )}
    </section>
  )
}

/* ---------- the collection: real products, same bag & checkout as the shop ---------- */

function Collection({ c, products }) {
  const from = Math.min(...products.map((p) => p.price))
  return (
    <section id="collection" aria-labelledby="vogue-collection" className="container-site scroll-mt-28 pt-14 sm:pt-20">
      <Label id="vogue-collection" aside={<p className="num pb-0.5 text-[11px] uppercase tracking-[0.14em] text-black/55">{products.length} {products.length === 1 ? 'piece' : 'pieces'} · from {formatPrice(from)}</p>}>
        {c.title || 'The Vogue India Edit'}
      </Label>
      {(c.eyebrow || c.intro) && (
        <div className="mt-3 max-w-2xl">
          {c.eyebrow && <Rubric>{c.eyebrow}</Rubric>}
          {c.intro && <p className="mt-1 text-[14px] text-black/60">{c.intro}</p>}
        </div>
      )}
      <Stagger className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-5">
        {products.map((p, i) => <ProductCard key={p.slug} product={p} priority={i < 4} />)}
      </Stagger>
    </section>
  )
}

/* ---------- closing banner: copy set straight over the picture ---------- */

function Closing({ c }) {
  return (
    <section aria-labelledby="vogue-closing" className="container-site pt-16 sm:pt-24">
      <div className="relative mx-auto aspect-[4/5] max-w-5xl overflow-hidden bg-wine-950 sm:aspect-[16/8]">
        {c.image && <img src={c.image} srcSet={srcSetFor(c.image)} sizes="(min-width: 1024px) 1000px, 100vw" alt={c.imageAlt || ''} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}
        {/* soft shade at the bottom so the white copy reads on any photo */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
        {/* its own wrapper so the reveal animation can't knock the copy off-centre */}
        <div className="absolute inset-x-0 bottom-0 flex justify-center px-6 pb-8 sm:pb-12">
          <FadeUp className="max-w-xl text-center text-white">
            <h2 id="vogue-closing" className="font-vogue text-[clamp(1.5rem,3vw,2.3rem)] font-normal italic leading-tight">{c.title}</h2>
            {c.body && <p className="mx-auto mt-3 max-w-md text-[14px] leading-relaxed text-white/80">{c.body}</p>}
            {c.ctaLabel && (
              <div className="mt-6">
                <Cta to={c.ctaLink} className="inline-flex min-h-[44px] items-center justify-center gap-2 border border-white px-6 text-[11.5px] font-semibold uppercase tracking-[0.18em] text-white transition-colors hover:bg-white hover:text-black">
                  {c.ctaLabel} <IconArrow size={13} />
                </Cta>
              </div>
            )}
          </FadeUp>
        </div>
      </div>
    </section>
  )
}

/* ---------- page ---------- */

const ANCHORS = { hero: ['In Vogue', 'vogue-hero'], coverage: ['Read now', 'vogue-coverage'], about: ['The story', 'vogue-about'], collection: ['Shop the edit', 'collection'] }

export default function VogueIndia() {
  useCatalogueVersion() // re-render when the admin publishes
  useVogueFont()
  const page = VOGUE.page
  const articles = VOGUE.articles
  const products = vogueProducts()
  useDocumentMeta(page.seo.title || page.hero.title, page.seo.description)
  useSeoExtras(page, products, articles)

  // a section only renders when it is switched on and has something to show (no empty "coverage" block)
  const has = { hero: true, coverage: articles.length > 0, about: !!(page.about.title || page.about.body), collection: products.length > 0, closing: !!page.closing.title }
  const shown = page.sections.filter((s) => s.visible && has[s.id])
  const nav = shown.filter((s) => ANCHORS[s.id]).map((s) => ANCHORS[s.id])
  const render = {
    hero: () => <Hero c={page.hero} />,
    coverage: () => <Coverage c={page.coverage} articles={articles} />,
    about: () => <About c={page.about} />,
    collection: () => <Collection c={page.collection} products={products} />,
    closing: () => <Closing c={page.closing} />,
  }

  return (
    <div className="bg-white text-black">
      <Masthead nav={nav} />
      {shown.map((s) => <div key={s.id}>{render[s.id]()}</div>)}
      <p className="container-site pb-10 pt-14 text-center text-[11px] leading-relaxed text-black/45">
        Vogue and Vogue India are trademarks of their respective owner. This page presents press coverage of Kridhya by Devanshi and is not affiliated with or endorsed by Vogue.
      </p>
    </div>
  )
}
