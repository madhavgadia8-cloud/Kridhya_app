// Vogue India page (/vogue-india). Everything here is a DEFAULT: the admin edits the live copy in
// Admin > Vogue India (saved in the `settings` table under key 'vogue'), and articles / products come from
// the journal (posts with kind 'vogue') and the catalogue (products with listing 'vogue' or 'both').
// The live objects below are filled in place by src/admin/store.js, like PRODUCTS and POSTS.
import { PRODUCTS } from './products'

// Vogue page photography: crops of the client's KRIDHYA shoot (public/KRIDHYA), saved as public/images/vogue/<name>.webp
const v = (name) => `/images/vogue/${name}.webp`

// The page's sections, in their default order. The admin can hide and reorder them.
export const VOGUE_SECTIONS = [
  { id: 'hero', label: 'Hero banner' },
  { id: 'coverage', label: 'Editorial coverage (articles)' },
  { id: 'about', label: 'About the feature' },
  { id: 'collection', label: 'Vogue India collection (products)' },
  { id: 'closing', label: 'Closing banner' },
]

export const DEFAULT_VOGUE_PAGE = {
  showInNav: true,
  sections: VOGUE_SECTIONS.map(({ id }) => ({ id, visible: true })),
  hero: {
    eyebrow: 'As featured in Vogue India',
    title: 'Kridhya by Devanshi Featured in Vogue India',
    intro: 'Fine jewellery made to be worn every day, from the first coffee to the last dance. Read the feature, then discover the pieces behind it.',
    image: v('hero'),
    // optional portrait crop for phones (4:5); the wide image is used when empty
    imageMobile: v('hero-mobile'),
    imageAlt: 'A woman in a burgundy velvet dress wearing a Kridhya infinity pendant and matching drop earrings',
    ctaLabel: 'Shop the edit',
    ctaLink: '#collection',
  },
  coverage: {
    eyebrow: 'In the press',
    title: 'The Coverage',
    intro: 'Kridhya by Devanshi in the pages of Vogue India.',
  },
  about: {
    eyebrow: 'About the feature',
    title: 'Small joys, worn close to the heart',
    body: [
      'Kridhya by Devanshi began with a simple belief: that fine jewellery should be lived in, not locked away. Every piece is designed by Devanshi Agarwal to move with you, from a quiet morning to a celebration that runs late into the night.',
      'The designs return to forms that hold meaning, such as the infinity loop, the heart and the lotus, and render them with a light, modern hand. The result reads as an heirloom in the making rather than an occasion piece kept in a drawer.',
      'Each piece is finished by hand and checked before it leaves the studio, then packed in a keepsake box, ready to give or to keep.',
      'Being featured in Vogue India is a moment of recognition for that philosophy: considered design, made to be worn every day.',
    ].join('\n\n'),
    quote: 'Small joys worn close to heart',
    quoteCite: 'The Kridhya philosophy',
    gallery: [v('story-lead'), v('story-portrait'), v('story-bust')],
    galleryAlt: ['A woman in burgundy wearing a gold infinity pendant and stacked infinity rings', 'A woman in burgundy velvet wearing a Kridhya pendant and drop earrings', 'Kridhya drop earrings, pendant and an infinity bangle on a burgundy display bust and hand'],
  },
  collection: {
    eyebrow: 'Shop the feature',
    title: 'The Vogue India Edit',
    intro: 'The pieces from the feature, ready to wear.',
  },
  closing: {
    title: 'Discover the Art of Everyday Elegance.',
    body: 'Jewellery for the moments that matter, and for all the ordinary days in between.',
    image: v('closing'),
    imageAlt: 'Kridhya keepsake gift boxes in burgundy with an infinity bracelet on an ivory cushion',
    ctaLabel: 'Explore the Vogue India Collection',
    ctaLink: '#collection',
  },
  seo: {
    title: 'Kridhya by Devanshi Featured in Vogue India',
    description: 'Read Kridhya by Devanshi’s Vogue India feature and shop the Vogue India Edit: fine everyday jewellery designed by Devanshi Agarwal.',
    image: '',
  },
}

// Merge a saved page over the defaults (new fields added later still get a value; every section is listed once).
export function mergeVoguePage(saved) {
  const d = structuredClone(DEFAULT_VOGUE_PAGE)
  if (!saved) return d
  const out = { ...d, ...saved }
  for (const k of ['hero', 'coverage', 'about', 'collection', 'closing', 'seo']) out[k] = { ...d[k], ...(saved[k] || {}) }
  const known = VOGUE_SECTIONS.map((s) => s.id)
  const listed = (saved.sections || []).filter((s) => known.includes(s.id))
  out.sections = [...listed, ...d.sections.filter((s) => !listed.some((x) => x.id === s.id))]
  return out
}

// Live state, filled by the store: page copy and the published Vogue India articles (site shape).
export const VOGUE = { page: mergeVoguePage(null), articles: [] }

export const isVogueProduct = (p) => p.listing === 'vogue' || p.listing === 'both'
// Products in the Vogue India collection, in the admin's display order.
export const vogueProducts = () =>
  PRODUCTS.filter(isVogueProduct).sort((a, b) => (a.vogueOrder ?? 1e9) - (b.vogueOrder ?? 1e9) || a.name.localeCompare(b.name))
export const getVogueArticle = (slug) => VOGUE.articles.find((a) => a.slug === slug)

// Which collection an order / bag line belongs to: 'Vogue India' or 'Kridhya'. Orders placed after migration
// 006_order_collection.sql carry it on the line; older lines (and the bag) fall back to the product's current listing.
export const VOGUE_COLLECTION = 'Vogue India'
export const KRIDHYA_COLLECTION = 'Kridhya'
export const productCollection = (p) => (p && isVogueProduct(p) ? VOGUE_COLLECTION : KRIDHYA_COLLECTION)
export function lineCollection(line) {
  if (line?.collection) return line.collection
  return productCollection(PRODUCTS.find((p) => p.slug === line?.slug))
}
export const isVogueLine = (line) => lineCollection(line) === VOGUE_COLLECTION
