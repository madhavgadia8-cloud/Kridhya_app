import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion'
import Lenis from 'lenis'
import Header from './components/Header'
import Footer from './components/Footer'
import WhatsAppFloat from './components/WhatsAppFloat'
import CartDrawer from './components/CartDrawer'
import { ScrollProgress, EASE } from './components/motion'
import { CartProvider } from './context/CartContext'
import { AuthProvider } from './context/AuthContext'
import Home from './pages/Home'
import Shop from './pages/Shop'
import Collections from './pages/Collections'
import Product from './pages/Product'
import Gifting from './pages/Gifting'
import Story from './pages/Story'
import About from './pages/About'
import Blog from './pages/Blog'
import BlogPost from './pages/BlogPost'
import VogueIndia from './pages/VogueIndia'
import Contact from './pages/Contact'
import NotFound from './pages/NotFound'
import Checkout from './pages/Checkout'
import OrderConfirmed from './pages/OrderConfirmed'
import TrackOrder from './pages/TrackOrder'
import Account from './pages/Account'
import ResetPassword from './pages/ResetPassword'
import { Faq, JewelleryCare, ShippingReturns, Privacy, Terms, TermsOfService } from './pages/Info'
import FontPicker from './components/FontPicker'
import PromoPopup from './components/PromoPopup'
import { SHOW_FONT_PICKER } from './data/site'
import { onCatalogueChange } from './admin/store'
import { CatalogueVersion } from './lib/catalogue'
import { useMaintenance } from './lib/maintenance'
import Maintenance from './pages/Maintenance'

// Admin portal is code-split: shoppers never download it.
const AdminApp = lazy(() => import('./admin/AdminApp'))

let lenis

function useSmoothScroll(enabled) {
  const reduce = useReducedMotion()
  useEffect(() => {
    if (!enabled) return
    // Touch devices already have native momentum scrolling - skip the extra rAF loop there.
    if (reduce || window.matchMedia('(pointer: coarse)').matches) return
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true })
    let id
    const raf = (t) => {
      lenis.raf(t)
      id = requestAnimationFrame(raf)
    }
    id = requestAnimationFrame(raf)
    return () => {
      cancelAnimationFrame(id)
      lenis.destroy()
      lenis = undefined
    }
  }, [reduce, enabled])
}

// smooth scrolling caches the page height, so it re-measures first (otherwise a jump on a taller page gets cut short)
const scrollTo = (y) => {
  window.scrollTo(0, y)
  if (lenis) { lenis.resize(); lenis.scrollTo(y, { immediate: true, force: true }) }
}

// Scroll memory: Back / Forward (and a reload) return the visitor to where they were on the page, e.g. back to
// the same article card on /vogue-india after reading it. A link can ask for the same with state { restoreScroll: true }
// (the article page's "Back to the Vogue India feature" link), which uses the last position seen on that path.
const SCROLL_KEY = 'kridhya:scroll'
const scrollMemory = (() => { try { return JSON.parse(sessionStorage.getItem(SCROLL_KEY)) || {} } catch { return {} } })()
const remember = (key, path, y) => {
  scrollMemory[key] = y
  scrollMemory[`path:${path}`] = y
  try { sessionStorage.setItem(SCROLL_KEY, JSON.stringify(scrollMemory)) } catch { /* private mode: memory only */ }
}
// the new page renders a moment after the old one fades out: wait until it is tall enough, then jump
function restoreScroll(y) {
  let tries = 0
  const go = () => {
    const room = document.documentElement.scrollHeight - window.innerHeight
    if (room >= y - 2 || tries++ > 90) scrollTo(Math.min(y, Math.max(room, 0)))
    else requestAnimationFrame(go)
  }
  requestAnimationFrame(go)
}

function useScrollMemory(location, navType) {
  const target = useRef(0)
  useEffect(() => { if ('scrollRestoration' in history) history.scrollRestoration = 'manual' }, [])
  // where the page we are going to should open
  const saved = navType === 'POP' ? scrollMemory[location.key] : location.state?.restoreScroll && !location.hash ? scrollMemory[`path:${location.pathname}`] : undefined
  target.current = Number.isFinite(saved) ? saved : 0
  // keep this page's position up to date while it is on screen
  useEffect(() => {
    const save = () => remember(location.key, location.pathname, window.scrollY)
    window.addEventListener('scroll', save, { passive: true })
    return () => window.removeEventListener('scroll', save)
  }, [location.key, location.pathname])
  // first load / reload
  useEffect(() => { if (target.current) restoreScroll(target.current) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // called once the old page has faded out
  return () => (target.current ? restoreScroll(target.current) : scrollTo(0))
}

export default function App() {
  const location = useLocation()
  const isAdmin = location.pathname === '/admin' || location.pathname.startsWith('/admin/')
  useSmoothScroll(!isAdmin)
  const afterPageExit = useScrollMemory(location, useNavigationType())
  // when the admin publishes in another tab, re-render the shop/journal with the new catalogue
  const [catalogueVersion, setCatalogueVersion] = useState(0)
  useEffect(() => {
    const bump = () => setCatalogueVersion((v) => v + 1)
    window.addEventListener('kridhya:catalogue', bump)
    const stop = onCatalogueChange(bump)
    return () => { window.removeEventListener('kridhya:catalogue', bump); stop() }
  }, [])

  // maintenance mode (switched in Admin > Dashboard): visitors get the 'back soon' page; admins still see the site
  const maintenance = useMaintenance()

  if (isAdmin)
    return (
      <Suspense fallback={<p className="p-10 text-center font-sans text-[14px] text-wine-900/60">Loading admin…</p>}>
        <Routes>
          <Route path="/admin/*" element={<AdminApp />} />
        </Routes>
      </Suspense>
    )

  if (maintenance.checking) return <div className="min-h-[100svh] bg-ivory" aria-busy="true" />
  if (maintenance.on && !maintenance.adminView) return <Maintenance message={maintenance.message} until={maintenance.until} />

  return (
    <CatalogueVersion.Provider value={catalogueVersion}>
    <MotionConfig reducedMotion="user">
      <AuthProvider>
      <CartProvider>
        <a href="#main" className="sr-only z-[100] bg-gold px-4 py-3 text-wine-950 focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
          Skip to content
        </a>
        <ScrollProgress />
        <Header />
        <AnimatePresence mode="wait" onExitComplete={afterPageExit}>
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.6, ease: EASE } }}
            exit={{ opacity: 0, transition: { duration: 0.35, ease: EASE } }}
          >
            <main id="main">
              <Routes location={location}>
                <Route path="/" element={<Home />} />
                <Route path="/shop" element={<Shop />} />
                <Route path="/collections" element={<Collections />} />
                <Route path="/collections/:slug" element={<Shop />} />
                <Route path="/product/:slug" element={<Product />} />
                <Route path="/corporate-gifting" element={<Gifting />} />
                <Route path="/our-story" element={<Story />} />
                <Route path="/about" element={<About />} />
                <Route path="/blog" element={<Blog />} />
                <Route path="/blog/:slug" element={<BlogPost />} />
                <Route path="/vogue-india" element={<VogueIndia />} />
                <Route path="/vogue-india/:slug" element={<BlogPost vogue />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/checkout" element={<Checkout />} />
                <Route path="/order-confirmed" element={<OrderConfirmed />} />
                <Route path="/track-order" element={<TrackOrder />} />
                <Route path="/account" element={<Account />} />
                <Route path="/account/reset" element={<ResetPassword />} />
                <Route path="/faq" element={<Faq />} />
                <Route path="/jewellery-care" element={<JewelleryCare />} />
                <Route path="/shipping-returns" element={<ShippingReturns />} />
                <Route path="/privacy-policy" element={<Privacy />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/terms-of-service" element={<TermsOfService />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </main>
            <Footer />
          </motion.div>
        </AnimatePresence>
        <WhatsAppFloat />
        <CartDrawer />
        <PromoPopup />
        {/* {SHOW_FONT_PICKER && <FontPicker />} */}
      </CartProvider>
      </AuthProvider>
    </MotionConfig>
    </CatalogueVersion.Provider>
  )
}
