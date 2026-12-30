import { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  ExternalLink,
  Globe,
  Instagram,
  Palette,
  Play,
  Plus,
  ShieldCheck,
  ShoppingBag,
  User,
} from 'lucide-react';
import {
  CORE_BENEFITS,
  HERBAL_INGREDIENTS,
  INSTAGRAM_HANDLE,
  INSTAGRAM_PROFILE_URL,
  MEDIA_ASSETS,
  OIL_HOW_TO_USE,
  PRODUCTS,
  SHAMPOO_HOW_TO_USE,
  THEMES,
  VIDEO_REELS,
} from '../data/products.ts';
import type {
  CartItem,
  CustomerProfile,
  OrderRecord,
  Product,
  SiteOverrides,
  ThemeId,
  VideoReelItem,
  WordPressPublicSummary,
} from '../types.ts';
import AdminPanelModal from './AdminPanelModal.tsx';
import AnimatedLogoShowcase from './AnimatedLogoShowcase.tsx';
import CartDrawer from './CartDrawer.tsx';
import CustomerAuthModal from './CustomerAuthModal.tsx';
import ProductPopModal from './ProductPopModal.tsx';
import VerifiedReviews from './VerifiedReviews.tsx';
import VideoReelShowcase from './VideoReelShowcase.tsx';

const INITIAL_SITE_OVERRIDES: SiteOverrides = {
  heroKicker: "Trust on Ayurveda · Vasundhara's Herbal Formulations",
  heroTitle: 'Botanical Hair Care Inside Our 3D Glass Showcase',
  announcementText: '',
  footerDescription:
    "Born from Vasundhara's traditional Ayurvedic apothecary heritage, Vassu's Herbal crafts honest, 100% natural hair and scalp care formulations. Every small-batch cleanser, root-applicator oil, and botanical masque unites twelve cold-infused whole-plant extracts—including Amla, Bhringraj, Rosemary, Shikakai, Neem, Hibiscus, Curry Leaves, and Kalonji—designed to cleanse gently without harsh stripping and nurture enduring softness, manageability, and natural sheen.",
  instagramHandle: INSTAGRAM_HANDLE,
  productOverrides: {},
};

const INITIAL_WP_SUMMARY: WordPressPublicSummary = {
  connected: false,
  posts: [],
};

function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

interface StorefrontShellProps {
  introActive: boolean;
  onReplayIntro: () => void;
  themeId: ThemeId;
  onChangeTheme: (id: ThemeId) => void;
}

export default function StorefrontShell({
  introActive,
  onReplayIntro,
  themeId,
  onChangeTheme,
}: StorefrontShellProps) {
  const [liveProducts, setLiveProducts] = useState<Product[]>(PRODUCTS);
  const [siteOverrides, setSiteOverrides] = useState<SiteOverrides>(
    INITIAL_SITE_OVERRIDES
  );
  const [wordpressSummary, setWordpressSummary] =
    useState<WordPressPublicSummary>(INITIAL_WP_SUMMARY);

  const [modalProduct, setModalProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([
    { product: PRODUCTS[0], quantity: 1 },
  ]);
  const [recentOrder, setRecentOrder] = useState<OrderRecord | null>(null);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [reels, setReels] = useState<VideoReelItem[]>(VIDEO_REELS);

  // Customer & Admin sessions held strictly in React state (never browser storage)
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(
    null
  );
  const [customerOrders, setCustomerOrders] = useState<OrderRecord[]>([]);
  const [customerModalOpen, setCustomerModalOpen] = useState(false);

  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState(false);

  const applyStorefrontPayload = useCallback(
    (payload: {
      products?: Product[];
      siteOverrides?: SiteOverrides;
      wordpress?: WordPressPublicSummary;
    }) => {
      if (Array.isArray(payload.products) && payload.products.length > 0) {
        const nextProducts = payload.products;
        setLiveProducts(nextProducts);
        setModalProduct((prev) =>
          prev ? nextProducts.find((p) => p.id === prev.id) ?? prev : null
        );
        setCartItems((prev) =>
          prev.map((item) => {
            const updated = nextProducts.find((p) => p.id === item.product.id);
            return updated ? { ...item, product: updated } : item;
          })
        );
      }
      if (payload.siteOverrides) {
        setSiteOverrides(payload.siteOverrides);
      }
      if (payload.wordpress) {
        setWordpressSummary(payload.wordpress);
      }
    },
    []
  );

  useEffect(() => {
    fetch('/api/storefront')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) applyStorefrontPayload(data);
      })
      .catch(() => {});
  }, [applyStorefrontPayload]);

  const handleVideoGenerated = (newReel: VideoReelItem) => {
    setReels((prev) => [newReel, ...prev]);
  };

  const handleInspectReel = (reel: VideoReelItem) => {
    const matched =
      liveProducts.find((p) => p.id === reel.productId) ?? liveProducts[0];
    setModalProduct(matched);
  };

  const handleAddToCart = (product: Product, quantity = 1) => {
    setCartItems((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id
            ? { ...i, quantity: Math.min(20, i.quantity + quantity) }
            : i
        );
      }
      return [...prev, { product, quantity }];
    });
    setJustAddedId(product.id);
    setTimeout(() => setJustAddedId(null), 1300);
  };

  const handleUpdateQty = (productId: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCartItems((prev) => prev.filter((i) => i.product.id !== productId));
  };

  const handleOrderCompleted = (order: OrderRecord) => {
    setRecentOrder(order);
    setCartItems([]);
    if (customerToken) {
      setCustomerOrders((prev) => [
        order,
        ...prev.filter((o) => o.orderId !== order.orderId),
      ]);
      fetch('/api/customer/me', {
        headers: { Authorization: `Bearer ${customerToken}` },
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.orders) setCustomerOrders(data.orders);
        })
        .catch(() => {});
    }
  };

  const handleCustomerSignOut = () => {
    if (customerToken) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${customerToken}` },
      }).catch(() => {});
    }
    setCustomerToken(null);
    setCustomerProfile(null);
    setCustomerOrders([]);
  };

  const handleAdminSignOut = () => {
    if (adminToken) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => {});
    }
    setAdminToken(null);
  };

  const totalBagCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="relative min-h-screen bg-[var(--vh-bg)] text-[var(--vh-text)] transition-colors duration-300">
      {/* Subtle Botanical Green & Champagne Gold Ambient Glow (zero GPU blur cost) */}
      {!introActive && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          <div
            className="absolute -top-40 left-1/2 -translate-x-1/2 w-[1100px] h-[540px] rounded-full opacity-40"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(212,168,67,0.22) 0%, rgba(20,83,51,0.12) 45%, transparent 72%)',
            }}
          />
        </div>
      )}

      {/* Strict 3-Zone Top Bar Contract (no backdrop-blur over WebGL) */}
      <header className="sticky top-0 z-40 border-b border-[var(--vh-border)] bg-[var(--vh-bg)]">
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark + Official Logo */}
          <a
            href="#display-case"
            className="inline-flex items-center gap-3 font-display text-2xl font-semibold tracking-tight text-[var(--vh-text)] whitespace-nowrap shrink-0"
          >
            <img
              src={MEDIA_ASSETS.logo}
              alt="Vassu's Herbal logo"
              decoding="async"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full bg-white p-0.5 object-contain border border-[var(--vh-gold)] ring-2 ring-[var(--vh-gold)]/25 shadow-sm shrink-0"
            />
            <span>Vassu&apos;s Herbal</span>
          </a>

          {/* Zone 2: 5 Single-Line Navigation Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--vh-muted)]">
            <a
              href="#display-case"
              className="hover:text-[var(--vh-text)] transition-colors whitespace-nowrap shrink-0"
            >
              3D Display
            </a>
            <a
              href="#collection"
              className="hover:text-[var(--vh-text)] transition-colors whitespace-nowrap shrink-0"
            >
              Collection
            </a>
            <a
              href="#instagram-reels"
              className="hover:text-[var(--vh-text)] transition-colors whitespace-nowrap shrink-0"
            >
              Video Reels
            </a>
            <a
              href="#ingredients"
              className="hover:text-[var(--vh-text)] transition-colors whitespace-nowrap shrink-0"
            >
              12 Herbs
            </a>
            <a
              href="#reviews"
              className="hover:text-[var(--vh-text)] transition-colors whitespace-nowrap shrink-0"
            >
              Reviews
            </a>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--vh-accent)] px-4 py-2 text-xs font-semibold text-[var(--vh-accent-fg)] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
            >
              <ShoppingBag className="w-4 h-4" />
              Bag ({totalBagCount})
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {siteOverrides.announcementText && (
          <div className="border-b border-[var(--vh-gold)]/35 bg-[var(--vh-accent)] text-[var(--vh-accent-fg)] px-4 py-2 text-center text-xs font-medium tracking-wide">
            {siteOverrides.announcementText}
          </div>
        )}

        {/* Hero & Interactive 3D Glass Display Case */}
        <section
          id="display-case"
          className="pt-10 pb-16 bg-[radial-gradient(ellipse_at_top,_rgba(212,168,67,0.1),_transparent_62%)]"
        >
          <div className="max-w-7xl mx-auto px-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
              <div className="max-w-2xl">
                <p className="text-xs uppercase tracking-[0.2em] text-[var(--vh-gold)] font-semibold">
                  {siteOverrides.heroKicker}
                </p>
                <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.06] mt-2 text-balance">
                  {siteOverrides.heroTitle}
                </h1>
              </div>

              {/* Theme Selector, Customer Login, Admin Panel & Intro Replay Toolbar */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] px-3 py-2">
                  <Palette className="w-4 h-4 text-[var(--vh-gold)] shrink-0" />
                  <span className="text-xs font-medium text-[var(--vh-muted)] whitespace-nowrap">
                    Theme
                  </span>
                  <div className="flex items-center gap-1.5">
                    {THEMES.map((theme) => {
                      const active = theme.id === themeId;
                      return (
                        <button
                          key={theme.id}
                          type="button"
                          onClick={() => onChangeTheme(theme.id)}
                          title={theme.name}
                          aria-label={`Switch to ${theme.name} theme`}
                          className={`w-6 h-6 rounded-full border transition-transform cursor-pointer flex items-center justify-center ${
                            active
                              ? 'scale-110 ring-2 ring-[var(--vh-gold)] ring-offset-1'
                              : 'opacity-80 hover:opacity-100'
                          }`}
                          style={{
                            background: `linear-gradient(135deg, ${theme.swatchBg} 0% 36%, ${theme.swatchAccent} 36% 68%, ${theme.swatchGold} 68% 100%)`,
                            borderColor: 'var(--vh-gold)',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setCustomerModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] px-3.5 py-2 text-xs font-semibold hover:border-[var(--vh-gold)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <User className="w-3.5 h-3.5 text-[var(--vh-accent)]" />
                  {customerProfile
                    ? `${customerProfile.fullName.split(' ')[0]} · Account`
                    : 'Customer Login'}
                </button>

                <button
                  type="button"
                  onClick={() => setAdminModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--vh-gold)]/50 bg-[var(--vh-surface)] px-3.5 py-2 text-xs font-semibold hover:border-[var(--vh-gold)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--vh-gold)]" />
                  {adminToken ? 'Admin Active' : 'Admin Panel'}
                </button>

                <button
                  type="button"
                  onClick={onReplayIntro}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] px-3.5 py-2 text-xs font-semibold hover:border-[var(--vh-gold)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 text-[var(--vh-gold)]" />
                  Replay Intro Film
                </button>
              </div>
            </div>

            {/* Premium Animated Official Logo Showcase */}
            <AnimatedLogoShowcase themeId={themeId} paused={introActive} />
          </div>
        </section>

        {/* Featured Collection Grid (Shiko-inspired Touch Pop-Up Animation) */}
        <section id="collection" className="py-20 border-t border-[var(--vh-border)]">
          <div className="max-w-7xl mx-auto px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-[var(--vh-muted)]">
                  Vassu&apos;s Herbal Collection
                </p>
                <h2 className="font-display text-4xl md:text-5xl font-semibold mt-2">
                  Touch Any Product for 3D Pop-Up Showcase
                </h2>
              </div>
              <p className="text-sm text-[var(--vh-muted)] max-w-md">
                Click or tap any formulation to animate its 3D view, explore all 12
                Ayurvedic ingredients, and follow its systematic ritual.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {liveProducts.map((product, index) => {
                const isAdded = justAddedId === product.id;
                return (
                  <motion.article
                    key={product.id}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 'some' }}
                    transition={{ duration: 0.35, delay: Math.min(index * 0.04, 0.2), ease: [0.22, 1, 0.36, 1] }}
                    className="vh-card-stage group rounded-2xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] overflow-hidden flex flex-col"
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setModalProduct(product)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setModalProduct(product);
                        }
                      }}
                      className={`vh-card-inner relative aspect-[4/3] w-full overflow-hidden cursor-pointer text-left ${
                        product.id === 'vassu-herbal-hair-oil'
                          ? 'bg-gradient-to-b from-[#e4dfd3] via-[#ede9df] to-[#d9d2c3] p-1.5'
                          : 'bg-[var(--vh-surface)]'
                      }`}
                    >
                      <img
                        src={product.image}
                        alt={product.name}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className={`h-full transition-transform duration-500 ease-out group-hover:scale-105 ${
                          index === 1
                            ? 'w-[427.793px] bg-[#dcd5d5] border-solid object-contain'
                            : product.id === 'vassu-herbal-hair-oil'
                              ? 'w-full object-contain'
                              : 'w-full object-cover'
                        }`}
                      />
                    </div>

                    <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <p className="text-xs uppercase tracking-[0.14em] text-[var(--vh-muted)]">
                          {product.category} · {product.volume} · {product.badge}
                        </p>
                        <h3 className="font-display text-2xl font-semibold mt-1.5">
                          <button
                            type="button"
                            onClick={() => setModalProduct(product)}
                            className="text-left hover:underline cursor-pointer"
                          >
                            {product.name}
                          </button>
                        </h3>
                        <p className="text-sm text-[var(--vh-muted)] mt-2 line-clamp-2 leading-relaxed">
                          {product.shortDescription}
                        </p>
                      </div>

                      <div className="pt-4 border-t border-[var(--vh-border)] flex items-center justify-between gap-3">
                        <div className="flex items-baseline gap-2 tabular-nums">
                          <span className="text-lg font-semibold">
                            ₹{product.price}
                          </span>
                          {product.compareAtPrice && (
                            <span className="text-xs line-through text-[var(--vh-muted)]">
                              ₹{product.compareAtPrice}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setModalProduct(product)}
                            className="px-3 py-2 rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface)] text-xs font-semibold hover:opacity-85 whitespace-nowrap cursor-pointer"
                          >
                            3D Pop-Up
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAddToCart(product, 1)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--vh-accent)] text-[var(--vh-accent-fg)] text-xs font-semibold hover:opacity-90 whitespace-nowrap cursor-pointer"
                          >
                            {isAdded ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                Added
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5" />
                                Add
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Continuous Horizontal Autoplaying Video Reel Showcase + @vh_the_whitepeacock Instagram */}
        <VideoReelShowcase reels={reels} onInspectReel={handleInspectReel} />

        {/* 12 Natural Herbal Ingredients & Apothecary Table */}
        <section id="ingredients" className="vh-section-lazy py-20 border-t border-[var(--vh-border)]">
          <div className="max-w-7xl mx-auto px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch mb-12">
              <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-[var(--vh-border)] bg-[var(--vh-surface)] min-h-[420px]">
                <img
                  src={MEDIA_ASSETS.herbsTable}
                  alt="Apothecary table with 12 natural herbal hair care ingredients"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-xs uppercase tracking-[0.18em] text-[var(--vh-muted)]">
                  100% Natural Ayurvedic Apothecary
                </p>
                <h2 className="font-display text-4xl md:text-5xl font-semibold mt-2 text-balance">
                  Made with the Goodness of 12 Natural Herbal Ingredients
                </h2>
                <p className="text-base text-[var(--vh-muted)] mt-4 leading-relaxed">
                  Every bottle of Vassu&apos;s Herbal Shampoo, Hair Oil, Conditioner, and
                  Masque draws upon twelve time-honored botanicals—cold-infused to
                  cleanse gently, nurture scalp hygiene, and restore luminous shine.
                </p>

                <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                  {HERBAL_INGREDIENTS.map((herb) => (
                    <div
                      key={herb.name}
                      className="group rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] overflow-hidden transition-colors hover:border-[var(--vh-gold)] flex flex-col"
                    >
                      <div className="aspect-[4/3] w-full bg-white overflow-hidden border-b border-[var(--vh-border)] p-2 flex items-center justify-center">
                        <img
                          src={herb.image}
                          alt={`${herb.name} (${herb.sanskritName}) botanical ingredient`}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <div className="p-2.5">
                        <p className="text-sm font-semibold leading-tight">
                          {herb.name}
                        </p>
                        <p className="text-[11px] text-[var(--vh-muted)] mt-0.5 leading-snug">
                          {herb.sanskritName} · {herb.origin}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Systematic Benefits & How-To-Use Ritual Showcase */}
        <section id="ritual" className="vh-section-lazy py-20 border-t border-[var(--vh-border)]">
          <div className="max-w-7xl mx-auto px-6 space-y-20">
            {/* Benefits Row */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-[var(--vh-border)]">
                <img
                  src={MEDIA_ASSETS.benefitsGirl}
                  alt="Woman showcasing soft, radiant, healthy hair from Vassu's Herbal care"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover min-h-[380px]"
                />
              </div>

              <div className="lg:col-span-7 flex flex-col justify-center">
                <p className="text-xs uppercase tracking-[0.18em] text-[var(--vh-muted)]">
                  Systematic Care Outcomes
                </p>
                <h2 className="font-display text-4xl md:text-5xl font-semibold mt-2">
                  Eight Holistic Hair &amp; Scalp Benefits
                </h2>
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {CORE_BENEFITS.map((benefit, idx) => (
                    <div
                      key={benefit}
                      className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] p-4 flex items-start gap-3"
                    >
                      <span className="text-xs font-semibold tabular-nums text-[var(--vh-gold)] mt-0.5">
                        0{idx + 1}
                      </span>
                      <p className="text-sm leading-snug">{benefit}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* How to Use Ritual Row */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-center order-2 lg:order-1">
                <p className="text-xs uppercase tracking-[0.18em] text-[var(--vh-muted)]">
                  Systematic How-To-Use Ritual
                </p>
                <h2 className="font-display text-4xl md:text-5xl font-semibold mt-2">
                  The Vasundhara&apos;s Herbal Wash &amp; Oil Ritual
                </h2>

                <div className="mt-6 space-y-3">
                  {SHAMPOO_HOW_TO_USE.map((stepText, idx) => (
                    <div
                      key={stepText}
                      className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] px-4 py-3 flex items-center gap-4"
                    >
                      <span className="text-xs font-semibold uppercase tracking-wider text-[var(--vh-accent)] whitespace-nowrap tabular-nums">
                        Step {idx + 1}
                      </span>
                      <p className="text-sm">{stepText}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-6 rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] p-5">
                  <p className="text-xs uppercase tracking-[0.16em] text-[var(--vh-muted)] mb-2.5">
                    Pre-Wash Comb Applicator Oil Ritual
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {OIL_HOW_TO_USE.map((oilStep, idx) => (
                      <p key={oilStep} className="text-xs leading-relaxed">
                        <strong className="tabular-nums">{idx + 1}. </strong>
                        {oilStep}
                      </p>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 grid grid-rows-2 gap-4 order-1 lg:order-2">
                <div className="rounded-2xl overflow-hidden border border-[var(--vh-border)]">
                  <img
                    src={MEDIA_ASSETS.howToUseShampooGirl}
                    alt="Woman gently massaging herbal shampoo onto wet scalp for 2-3 minutes"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover min-h-[220px]"
                  />
                </div>
                <div className="rounded-2xl overflow-hidden border border-[var(--vh-border)]">
                  <img
                    src={MEDIA_ASSETS.howToUseOilGirl}
                    alt="Woman massaging herbal oil into scalp before washing"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover min-h-[220px]"
                  />
                </div>
              </div>
            </div>

            {/* Architectural Boutique & Apothecary Spaces */}
            <div className="space-y-6">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-[var(--vh-muted)]">
                  Architectural Sanctuary
                </p>
                <h3 className="font-display text-3xl md:text-4xl font-semibold mt-1.5">
                  Inside the Vassu&apos;s Herbal Apothecary Spaces
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="rounded-2xl overflow-hidden border border-[var(--vh-border)] bg-[var(--vh-surface)]">
                  <img
                    src={MEDIA_ASSETS.atelierInteriorCounter}
                    alt="Curved walnut apothecary counter and illuminated botanical shelves"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full aspect-[4/3] object-cover"
                  />
                  <div className="p-4">
                    <p className="text-sm font-semibold">Walnut Formulation Bar</p>
                    <p className="text-xs text-[var(--vh-muted)] mt-0.5">
                      Custom scalp blends &amp; backlit herbal archive
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl overflow-hidden border border-[var(--vh-border)] bg-[var(--vh-surface)]">
                  <img
                    src={MEDIA_ASSETS.atelierInteriorCedar}
                    alt="Cedar arched apothecary sanctuary with brass basin and fresh herbs"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full aspect-[4/3] object-cover"
                  />
                  <div className="p-4">
                    <p className="text-sm font-semibold">Cedar &amp; Brass Wash Basin</p>
                    <p className="text-xs text-[var(--vh-muted)] mt-0.5">
                      Tactile botanical rinse &amp; hair texture bar
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl overflow-hidden border border-[var(--vh-border)] bg-[var(--vh-surface)]">
                  <img
                    src={MEDIA_ASSETS.atelierInteriorStone}
                    alt="Travertine stone apothecary wall with cascading live ferns and amber bottles"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full aspect-[4/3] object-cover"
                  />
                  <div className="p-4">
                    <p className="text-sm font-semibold">Stone &amp; Fern Dispensary</p>
                    <p className="text-xs text-[var(--vh-muted)] mt-0.5">
                      Living botanicals &amp; amber apothecary stock
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="rounded-2xl overflow-hidden border border-[var(--vh-border)] bg-[var(--vh-surface)]">
                  <img
                    src={MEDIA_ASSETS.shopFront}
                    alt="Vassu's Herbal Shop flagship storefront"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full aspect-[16/10] object-cover"
                  />
                  <div className="p-4 flex items-center justify-between">
                    <p className="text-sm font-semibold">
                      Vassu&apos;s Herbal Flagship Apothecary
                    </p>
                    <span className="text-xs text-[var(--vh-muted)]">
                      Ayurvedic Shampoos &amp; Hair Care
                    </span>
                  </div>
                </div>
                <div className="rounded-2xl overflow-hidden border border-[var(--vh-border)] bg-[var(--vh-surface)]">
                  <img
                    src={MEDIA_ASSETS.shopCorner}
                    alt="Vassu's Herbal corner boutique exterior at dusk"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full aspect-[16/10] object-cover"
                  />
                  <div className="p-4 flex items-center justify-between">
                    <p className="text-sm font-semibold">
                      Botanical Consultation Lounge
                    </p>
                    <span className="text-xs text-[var(--vh-muted)]">
                      Freshly Infused Batches
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Synced WordPress Journal & Apothecary Updates (when connected in Admin Panel) */}
        {wordpressSummary.posts.length > 0 && (
          <section
            id="wordpress-updates"
            className="py-16 border-t border-[var(--vh-border)] bg-[var(--vh-surface)]/50"
          >
            <div className="max-w-7xl mx-auto px-6 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.18em] text-[var(--vh-gold)] font-semibold">
                    <Globe className="w-3.5 h-3.5" />
                    Connected WordPress Journal · {wordpressSummary.siteTitle || 'Official Blog'}
                  </p>
                  <h2 className="font-display text-3xl md:text-4xl font-semibold mt-1.5">
                    Fresh Notes &amp; Ritual Updates
                  </h2>
                </div>
                {isSafeHttpUrl(wordpressSummary.siteUrl) && (
                  <a
                    href={wordpressSummary.siteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--vh-accent)] hover:underline shrink-0"
                  >
                    Visit WordPress Site
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {wordpressSummary.posts.slice(0, 3).map((post) => (
                  <article
                    key={post.id}
                    className="rounded-2xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--vh-muted)]">
                        {new Date(post.date).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                      <h3 className="font-display text-xl font-semibold mt-1.5 leading-snug">
                        {post.title}
                      </h3>
                      {post.excerpt && (
                        <p className="text-xs text-[var(--vh-muted)] mt-2 line-clamp-3 leading-relaxed">
                          {post.excerpt}
                        </p>
                      )}
                    </div>
                    {isSafeHttpUrl(post.link) && (
                      <a
                        href={post.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--vh-gold)] hover:underline"
                      >
                        Read Update
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Verified-Buyer-Only Reviews */}
        <VerifiedReviews recentOrder={recentOrder ?? customerOrders[0] ?? null} />
      </main>

      {/* Professional Editorial Footer with Brand Heritage & Disclaimer */}
      <footer className="relative z-10 border-t border-[var(--vh-border)] bg-[var(--vh-surface)] py-14">
        <div className="max-w-7xl mx-auto px-6 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* Brand Identity & Story */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center gap-3.5">
                <img
                  src={MEDIA_ASSETS.logo}
                  alt="Vassu's Herbal official logo"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-full bg-white p-0.5 object-contain border border-[var(--vh-gold)] shrink-0"
                />
                <div>
                  <p className="font-display text-2xl font-semibold leading-tight">
                    Vassu&apos;s Herbal
                  </p>
                  <p className="text-xs uppercase tracking-[0.18em] text-[var(--vh-gold)] font-semibold mt-0.5">
                    {siteOverrides.heroKicker}
                  </p>
                </div>
              </div>

              <p className="text-sm text-[var(--vh-muted)] leading-relaxed max-w-2xl">
                {siteOverrides.footerDescription}
              </p>
            </div>

            {/* Navigation & Community */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-6 text-xs">
              <div className="space-y-2.5">
                <p className="uppercase tracking-[0.16em] text-[var(--vh-muted)] font-semibold">
                  Explore
                </p>
                <ul className="space-y-2 text-[var(--vh-text)]">
                  <li>
                    <a href="#display-case" className="hover:text-[var(--vh-gold)] transition-colors">
                      3D Display Showcase
                    </a>
                  </li>
                  <li>
                    <a href="#collection" className="hover:text-[var(--vh-gold)] transition-colors">
                      Herbal Collection
                    </a>
                  </li>
                  <li>
                    <a href="#instagram-reels" className="hover:text-[var(--vh-gold)] transition-colors">
                      Product Video Reels
                    </a>
                  </li>
                  <li>
                    <a href="#ingredients" className="hover:text-[var(--vh-gold)] transition-colors">
                      12 Natural Botanicals
                    </a>
                  </li>
                  <li>
                    <a href="#reviews" className="hover:text-[var(--vh-gold)] transition-colors">
                      Verified Buyer Reviews
                    </a>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <p className="uppercase tracking-[0.16em] text-[var(--vh-muted)] font-semibold">
                  Connect &amp; Accounts
                </p>
                <div className="space-y-2.5">
                  <a
                    href={INSTAGRAM_PROFILE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[var(--vh-text)] hover:text-[var(--vh-gold)] transition-colors font-semibold"
                  >
                    <Instagram className="w-3.5 h-3.5 text-[var(--vh-gold)]" />
                    {siteOverrides.instagramHandle || INSTAGRAM_HANDLE}
                  </a>

                  <div className="flex flex-col items-start gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setCustomerModalOpen(true)}
                      className="inline-flex items-center gap-1.5 text-[var(--vh-text)] hover:text-[var(--vh-gold)] transition-colors font-medium cursor-pointer"
                    >
                      <User className="w-3.5 h-3.5 text-[var(--vh-accent)]" />
                      {customerProfile
                        ? `My Orders (${customerProfile.fullName.split(' ')[0]})`
                        : 'Customer Login & Order History'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdminModalOpen(true)}
                      className="inline-flex items-center gap-1.5 text-[var(--vh-text)] hover:text-[var(--vh-gold)] transition-colors font-medium cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-[var(--vh-gold)]" />
                      Admin Panel &amp; WordPress Sync
                    </button>
                  </div>

                  <p className="text-[var(--vh-muted)] leading-relaxed">
                    Small-batch botanical hair care crafted in India with transparent
                    Ayurvedic ingredients.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Disclaimer & Copyright Hairline */}
          <div className="pt-6 border-t border-[var(--vh-border)] flex flex-col md:flex-row md:items-end justify-between gap-6">
            <p className="text-xs text-[var(--vh-muted)] leading-relaxed max-w-4xl">
              <strong className="text-[var(--vh-text)] font-semibold">
                Disclaimer:
              </strong>{' '}
              Vassu&apos;s Herbal shampoos, hair oils, conditioners, and masques are
              formulated for external cosmetic and daily hair-care use only. Botanical
              ingredients are prepared in accordance with traditional Ayurvedic care
              practices and are not intended to diagnose, treat, cure, or prevent any
              medical hair or scalp condition. Natural botanical color and aroma may
              vary slightly between fresh batches. Perform a patch test before first
              use, avoid direct contact with eyes, and discontinue use if irritation
              occurs.
            </p>
            <p className="text-xs text-[var(--vh-muted)] whitespace-nowrap shrink-0">
              © {new Date().getFullYear()} Vassu&apos;s Herbal. All rights reserved.
            </p>
          </div>
        </div>
      </footer>

      {/* Animated Product Pop-Up Modal */}
      <ProductPopModal
        product={modalProduct}
        onClose={() => setModalProduct(null)}
        onAddToCart={handleAddToCart}
        onVideoGenerated={handleVideoGenerated}
      />

      {/* Cart & Checkout Drawer */}
      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cartItems}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onOrderCompleted={handleOrderCompleted}
        customerProfile={customerProfile}
        onOpenCustomerAuth={() => {
          setCartOpen(false);
          setCustomerModalOpen(true);
        }}
      />

      {/* Customer Account & Order History Modal */}
      <CustomerAuthModal
        open={customerModalOpen}
        onClose={() => setCustomerModalOpen(false)}
        token={customerToken}
        customer={customerProfile}
        orders={customerOrders}
        onAuthenticated={(token, customer, orders) => {
          setCustomerToken(token);
          setCustomerProfile(customer);
          setCustomerOrders(orders);
        }}
        onProfileUpdated={(customer, orders) => {
          setCustomerProfile(customer);
          setCustomerOrders(orders);
        }}
        onSignOut={handleCustomerSignOut}
      />

      {/* Restricted Admin Panel & WordPress Integration Modal */}
      <AdminPanelModal
        open={adminModalOpen}
        onClose={() => setAdminModalOpen(false)}
        adminToken={adminToken}
        onAdminAuthenticated={(token) => {
          setAdminToken(token);
        }}
        onAdminSignOut={handleAdminSignOut}
        onStorefrontUpdated={applyStorefrontPayload}
      />
    </div>
  );
}
