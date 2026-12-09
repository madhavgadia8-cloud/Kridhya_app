import { KRIDHYA_COLLECTION, VOGUE_COLLECTION, lineCollection } from '../data/vogue'

// Small label saying which collection a bag / order line is from.
// Shoppers see it on Vogue India pieces only (`always` also labels Kridhya pieces - used in the admin).
export default function CollectionTag({ line, always = false, className = '' }) {
  const c = lineCollection(line)
  if (c !== VOGUE_COLLECTION && !always) return null
  const vogue = c === VOGUE_COLLECTION
  return (
    <span className={`inline-flex items-center whitespace-nowrap px-1.5 py-[3px] align-middle font-sans text-[9.5px] font-semibold uppercase leading-none tracking-[0.14em] ${vogue ? 'bg-black text-white' : 'border border-gold/60 text-gold-deep'} ${className}`}>
      {vogue ? `${VOGUE_COLLECTION} Edit` : KRIDHYA_COLLECTION}
    </span>
  )
}
export { KRIDHYA_COLLECTION, VOGUE_COLLECTION }
