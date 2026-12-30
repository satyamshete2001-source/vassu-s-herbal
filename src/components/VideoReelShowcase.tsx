import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Instagram, Pause, Play, Sparkles } from 'lucide-react';
import { INSTAGRAM_HANDLE, INSTAGRAM_PROFILE_URL } from '../data/products.ts';
import type { VideoReelItem } from '../types.ts';

interface VideoReelShowcaseProps {
  reels: VideoReelItem[];
  onInspectReel: (reel: VideoReelItem) => void;
}

export default function VideoReelShowcase({
  reels,
  onInspectReel,
}: VideoReelShowcaseProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const [slidePaused, setSlidePaused] = useState(false);
  const [sectionNear, setSectionNear] = useState(false);
  const [inView, setInView] = useState(false);

  // Lazy-load reel video streams only when user scrolls close, and pause decoders offscreen
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const nearObserver = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setSectionNear(true);
          nearObserver.disconnect();
        }
      },
      { rootMargin: '320px 0px' }
    );
    nearObserver.observe(el);

    const visObserver = new IntersectionObserver(
      (entries) => {
        const visible = Boolean(entries[0]?.isIntersecting);
        setInView(visible);
      },
      { threshold: 0.05 }
    );
    visObserver.observe(el);

    return () => {
      nearObserver.disconnect();
      visObserver.disconnect();
    };
  }, []);

  // Only decode/play the subset of reel videos that are actually inside the viewport horizontally
  useEffect(() => {
    const videos = videoRefs.current.filter(Boolean) as HTMLVideoElement[];
    if (videos.length === 0) return;

    const syncVisibility = () => {
      if (document.hidden || !inView) {
        for (const vid of videos) {
          if (!vid.paused) vid.pause();
        }
      }
    };

    if (!inView || !sectionNear) {
      for (const vid of videos) {
        if (!vid.paused) vid.pause();
      }
      return;
    }

    const cardObserver = new IntersectionObserver(
      (entries) => {
        if (document.hidden) return;
        for (const entry of entries) {
          const vid = entry.target as HTMLVideoElement;
          if (entry.isIntersecting) {
            if (vid.preload === 'none') {
              vid.preload = 'auto';
            }
            vid.play().catch(() => {});
          } else if (!vid.paused) {
            vid.pause();
          }
        }
      },
      { rootMargin: '120px 140px', threshold: 0.01 }
    );

    for (const vid of videos) {
      cardObserver.observe(vid);
    }

    document.addEventListener('visibilitychange', syncVisibility);
    return () => {
      cardObserver.disconnect();
      document.removeEventListener('visibilitychange', syncVisibility);
    };
  }, [inView, sectionNear, reels.length]);

  // Duplicate reel track seamlessly so CSS translate3d(-50%) loops infinitely without gap
  const loopReels = [...reels, ...reels];

  return (
    <section
      id="instagram-reels"
      ref={sectionRef}
      className="vh-section-lazy py-20 border-t border-[var(--vh-border)] overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-6 mb-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[var(--vh-muted)]">
            Live Motion Reels · {INSTAGRAM_HANDLE}
          </p>
          <h2 className="font-display text-4xl md:text-5xl font-semibold mt-2 text-balance">
            3D Product Reels &amp; Apothecary Stories
          </h2>
          <p className="text-sm text-[var(--vh-muted)] mt-2.5 max-w-2xl leading-relaxed">
            Every Vassu&apos;s Herbal showcase film and product motion reel plays
            continuously in a smooth horizontal gallery. Hover any reel to pause, or tap
            to inspect its 3D bottle details.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setSlidePaused((p) => !p)}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface)] px-4 py-2.5 text-xs font-semibold hover:opacity-85 transition-opacity whitespace-nowrap cursor-pointer"
          >
            {slidePaused ? (
              <>
                <Play className="w-3.5 h-3.5" />
                Resume Slide
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5" />
                Pause Slide
              </>
            )}
          </button>

          <a
            href={INSTAGRAM_PROFILE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--vh-accent)] px-4 py-2.5 text-xs font-semibold text-[var(--vh-accent-fg)] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            <Instagram className="w-4 h-4" />
            Follow {INSTAGRAM_HANDLE}
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Continuous Horizontal Autoplaying Slide Viewport */}
      <div
        className={`vh-marquee-viewport relative w-full py-2 ${
          slidePaused ? 'overflow-x-auto px-4' : 'overflow-hidden'
        }`}
      >
        {/* Subtle edge fades when actively sliding */}
        {!slidePaused && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-10 md:w-24 z-10 bg-gradient-to-r from-[var(--vh-bg)] to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-10 md:w-24 z-10 bg-gradient-to-l from-[var(--vh-bg)] to-transparent"
            />
          </>
        )}

        <div
          className="vh-marquee-track gap-6 px-3"
          data-paused={slidePaused || !inView ? 'true' : 'false'}
        >
          {loopReels.map((reel, idx) => (
            <article
              key={`${reel.id}-${idx}`}
              className="group relative w-[250px] sm:w-[275px] md:w-[295px] shrink-0 rounded-2xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] overflow-hidden transition-transform duration-300 ease-out hover:-translate-y-1.5 hover:border-[var(--vh-gold)] transform-gpu"
            >
              <button
                type="button"
                onClick={() => onInspectReel(reel)}
                className="relative aspect-[4/5] w-full overflow-hidden bg-black block cursor-pointer text-left"
              >
                <video
                  ref={(el) => {
                    videoRefs.current[idx] = el;
                  }}
                  src={sectionNear ? reel.videoUrl : undefined}
                  poster={reel.posterUrl}
                  muted
                  loop
                  playsInline
                  disablePictureInPicture
                  disableRemotePlayback
                  preload={sectionNear ? 'metadata' : 'none'}
                  className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105 transform-gpu"
                />

                {/* Measured scrim ensuring 4.5:1 contrast over live video */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/35 pointer-events-none" />

                <div className="absolute top-3 left-3 right-3 flex items-center justify-between text-[11px] font-medium text-white/90">
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-[#d4a853]" />
                    {reel.durationLabel}
                  </span>
                  <span className="text-[#d4a853]">{INSTAGRAM_HANDLE}</span>
                </div>

                <div className="absolute bottom-3 left-3.5 right-3.5 text-white">
                  <p className="font-display text-xl font-semibold leading-tight">
                    {reel.title}
                  </p>
                  <p className="text-xs text-white/80 mt-0.5 line-clamp-1">
                    {reel.subtitle}
                  </p>
                </div>
              </button>

              <div className="px-4 py-3 flex items-center justify-between gap-2 border-t border-[var(--vh-border)] bg-[var(--vh-surface)]">
                <button
                  type="button"
                  onClick={() => onInspectReel(reel)}
                  className="text-xs font-semibold hover:underline cursor-pointer truncate"
                >
                  Open 3D Pop-Up
                </button>
                <a
                  href={reel.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`View ${reel.title} on Instagram`}
                  className="inline-flex items-center gap-1 text-xs text-[var(--vh-muted)] hover:text-[var(--vh-text)] shrink-0"
                >
                  <Instagram className="w-3.5 h-3.5" />
                  Instagram
                </a>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
