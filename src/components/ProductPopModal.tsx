import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ExternalLink,
  Film,
  Instagram,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  X,
} from 'lucide-react';
import {
  INSTAGRAM_HANDLE,
  INSTAGRAM_PROFILE_URL,
  MEDIA_ASSETS,
} from '../data/products.ts';
import type { Product, VideoReelItem } from '../types.ts';

interface ProductPopModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onVideoGenerated?: (reel: VideoReelItem) => void;
}

export default function ProductPopModal({
  product,
  onClose,
  onAddToCart,
  onVideoGenerated,
}: ProductPopModalProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'benefits' | 'howToUse'>(
    'overview'
  );
  const [quantity, setQuantity] = useState(1);
  const [showSecondary, setShowSecondary] = useState(false);
  const [videoAspect, setVideoAspect] = useState<'16:9' | '9:16'>('16:9');
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [isAnimatingVideo, setIsAnimatingVideo] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    setActiveTab('overview');
    setQuantity(1);
    setShowSecondary(false);
    setGeneratedVideoUrl(null);
    setVideoError(null);
  }, [product?.id]);

  if (!product) return null;

  const displayImg = showSecondary ? product.secondaryImage : product.image;
  const ritualImage =
    product.category === 'Hair Oil'
      ? MEDIA_ASSETS.howToUseOilGirl
      : MEDIA_ASSETS.howToUseShampooGirl;

  const handleGenerate3DVideo = async () => {
    setIsAnimatingVideo(true);
    setVideoError(null);
    try {
      const response = await fetch('/api/ai/animate-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          localAssetPath: product.image,
          aspectRatio: videoAspect,
          prompt: `Cinematic 3D luxury commercial showcase of ${product.name}. Smooth 360-degree camera orbit around the bottle inside a botanical glass display case with floating fresh amla, hibiscus petals, rosemary sprigs, and golden elixir droplets, soft rim lighting.`,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not generate 3D showcase video.');
      }
      setGeneratedVideoUrl(data.videoDataUrl);
      onVideoGenerated?.({
        id: `ai-reel-${product.id}-${Date.now()}`,
        title: product.name,
        subtitle: `3D Generated Video (${videoAspect})`,
        videoUrl: data.videoDataUrl,
        posterUrl: product.image,
        productId: product.id,
        instagramUrl: INSTAGRAM_PROFILE_URL,
        durationLabel: '0:06 · 3D Studio',
      });
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'Video generation failed.');
    } finally {
      setIsAnimatingVideo(false);
    }
  };

  const handleAdd = () => {
    onAddToCart(product, quantity);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1600);
  };

  return (
    <AnimatePresence>
      <motion.div
        key={product.id}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 md:p-8 overflow-y-auto"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 24 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 18 }}
          transition={{ type: 'spring', stiffness: 280, damping: 26 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-5xl rounded-2xl border border-[var(--vh-border)] bg-[var(--vh-bg)] text-[var(--vh-text)] shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        >
          {/* Top Modal Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--vh-border)] bg-[var(--vh-surface)]">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-[0.16em] text-[var(--vh-muted)]">
                {product.category} · {product.volume} · {product.badge}
              </p>
              <h3 className="font-display text-2xl font-semibold truncate">
                {product.name}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product modal"
              className="p-2 rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] hover:opacity-80 cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Modal Body */}
          <div className="grid grid-cols-1 lg:grid-cols-12 overflow-y-auto">
            {/* Left: Animated 3D Showcase & Video Studio */}
            <div className="lg:col-span-5 p-6 bg-[var(--vh-surface)] border-b lg:border-b-0 lg:border-r border-[var(--vh-border)] flex flex-col gap-4">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] flex items-center justify-center">
                {generatedVideoUrl ? (
                  <video
                    src={generatedVideoUrl}
                    controls
                    autoPlay
                    loop
                    playsInline
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <img
                    src={displayImg}
                    alt={product.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover vh-3d-orbit-motion"
                  />
                )}
              </div>

              {/* Thumbnail Angle Switcher */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setGeneratedVideoUrl(null);
                      setShowSecondary(false);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      !showSecondary && !generatedVideoUrl
                        ? 'bg-[var(--vh-accent)] text-[var(--vh-accent-fg)] border-transparent'
                        : 'border-[var(--vh-border)] bg-[var(--vh-surface-elevated)]'
                    }`}
                  >
                    3D Front Orbit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGeneratedVideoUrl(null);
                      setShowSecondary(true);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      showSecondary && !generatedVideoUrl
                        ? 'bg-[var(--vh-accent)] text-[var(--vh-accent-fg)] border-transparent'
                        : 'border-[var(--vh-border)] bg-[var(--vh-surface-elevated)]'
                    }`}
                  >
                    Studio View
                  </button>
                </div>

                <div className="flex items-center gap-1 rounded-lg bg-[var(--vh-surface-elevated)] border border-[var(--vh-border)] p-1">
                  {(['16:9', '9:16'] as const).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setVideoAspect(ratio)}
                      className={`px-2 py-1 rounded text-xs font-medium cursor-pointer ${
                        videoAspect === ratio
                          ? 'bg-[var(--vh-accent)] text-[var(--vh-accent-fg)]'
                          : 'text-[var(--vh-muted)]'
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>

              {/* Real 3D Video Animation Action */}
              <button
                type="button"
                onClick={handleGenerate3DVideo}
                disabled={isAnimatingVideo}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-4 py-2.5 text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-60 cursor-pointer"
              >
                {isAnimatingVideo ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Rendering 3D Showcase Video...
                  </>
                ) : (
                  <>
                    <Film className="w-4 h-4" />
                    Animate Product into 3D Video ({videoAspect})
                  </>
                )}
              </button>

              {videoError && (
                <p className="text-xs text-[var(--vh-gold)]">
                  {videoError}
                </p>
              )}

              <a
                href={INSTAGRAM_PROFILE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-between gap-2 rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-4 py-2.5 text-xs font-medium text-[var(--vh-text)] hover:border-[var(--vh-gold)] transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <Instagram className="w-4 h-4 text-[var(--vh-accent)]" />
                  Watch more reels on {INSTAGRAM_HANDLE}
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-[var(--vh-muted)]" />
              </a>
            </div>

            {/* Right: Systematic Product Details, Benefits, How to Use & Purchase */}
            <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-6">
              <div>
                {/* Systematic Tabs */}
                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--vh-surface)] w-fit mb-5">
                  <button
                    type="button"
                    onClick={() => setActiveTab('overview')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      activeTab === 'overview'
                        ? 'bg-[var(--vh-surface-elevated)] text-[var(--vh-text)] shadow-sm'
                        : 'text-[var(--vh-muted)] hover:text-[var(--vh-text)]'
                    }`}
                  >
                    12 Herbs &amp; Formula
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('benefits')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      activeTab === 'benefits'
                        ? 'bg-[var(--vh-surface-elevated)] text-[var(--vh-text)] shadow-sm'
                        : 'text-[var(--vh-muted)] hover:text-[var(--vh-text)]'
                    }`}
                  >
                    Hair Benefits
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('howToUse')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      activeTab === 'howToUse'
                        ? 'bg-[var(--vh-surface-elevated)] text-[var(--vh-text)] shadow-sm'
                        : 'text-[var(--vh-muted)] hover:text-[var(--vh-text)]'
                    }`}
                  >
                    How to Use
                  </button>
                </div>

                {activeTab === 'overview' && (
                  <div className="space-y-4">
                    <p className="text-sm leading-relaxed text-[var(--vh-muted)]">
                      {product.shortDescription}
                    </p>
                    <div>
                      <h4 className="text-xs uppercase tracking-[0.16em] text-[var(--vh-muted)] mb-2.5">
                        Made with Natural Herbal Ingredients
                      </h4>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {product.ingredients.map((herb) => (
                          <div
                            key={herb}
                            className="rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface)] px-3 py-2 text-xs font-medium"
                          >
                            {herb}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'benefits' && (
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 items-stretch">
                    <div className="sm:col-span-2 rounded-xl overflow-hidden border border-[var(--vh-border)]">
                      <img
                        src={MEDIA_ASSETS.benefitsGirl}
                        alt="Woman with soft, radiant, healthy Ayurvedic hair"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <ul className="sm:col-span-3 space-y-2">
                      {product.benefits.map((benefit, idx) => (
                        <li
                          key={benefit}
                          className="flex items-start gap-2.5 text-sm leading-snug"
                        >
                          <span className="mt-0.5 text-xs font-semibold tabular-nums text-[var(--vh-gold)]">
                            0{idx + 1}.
                          </span>
                          <span>{benefit}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {activeTab === 'howToUse' && (
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 items-stretch">
                    <div className="sm:col-span-2 rounded-xl overflow-hidden border border-[var(--vh-border)]">
                      <img
                        src={ritualImage}
                        alt="Woman demonstrating Vasundhara's Herbal hair care ritual"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <ol className="sm:col-span-3 space-y-2.5">
                      {product.howToUse.map((step, idx) => (
                        <li
                          key={step}
                          className="flex items-start gap-2.5 rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface)] px-3 py-2 text-sm"
                        >
                          <span className="font-semibold tabular-nums text-[var(--vh-accent)]">
                            Step {idx + 1}
                          </span>
                          <span className="text-[var(--vh-text)]">{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>

              {/* Contiguous Purchase Module */}
              <div className="pt-4 border-t border-[var(--vh-border)] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-display text-3xl font-semibold tabular-nums">
                      ₹{product.price}
                    </span>
                    {product.compareAtPrice && (
                      <span className="text-sm line-through tabular-nums text-[var(--vh-muted)]">
                        ₹{product.compareAtPrice}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--vh-muted)] mt-0.5">
                    100% Natural · Free shipping on orders over ₹799
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="inline-flex items-center rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)]">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="p-2.5 hover:opacity-75 cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-9 text-center text-sm font-semibold tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                      className="p-2.5 hover:opacity-75 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleAdd}
                    className="inline-flex items-center gap-2 rounded-xl bg-[var(--vh-accent)] px-6 py-3 text-sm font-semibold text-[var(--vh-accent-fg)] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {addedFeedback ? (
                      <>
                        <Check className="w-4 h-4" />
                        Added to Bag
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="w-4 h-4" />
                        Add to Cart
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
