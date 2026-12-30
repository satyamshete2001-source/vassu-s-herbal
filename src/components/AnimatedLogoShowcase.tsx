import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { MEDIA_ASSETS } from '../data/products.ts';
import type { ThemeId } from '../types.ts';

interface AnimatedLogoShowcaseProps {
  themeId: ThemeId;
  paused?: boolean;
}

interface GoldParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  speed: number;
}

function createGoldParticleSprite(): HTMLCanvasElement {
  const sprite = document.createElement('canvas');
  sprite.width = 24;
  sprite.height = 24;
  const sctx = sprite.getContext('2d');
  if (sctx) {
    const grad = sctx.createRadialGradient(12, 12, 0, 12, 12, 12);
    grad.addColorStop(0, 'rgba(246, 224, 155, 1)');
    grad.addColorStop(0.4, 'rgba(212, 168, 67, 0.55)');
    grad.addColorStop(1, 'rgba(212, 168, 67, 0)');
    sctx.fillStyle = grad;
    sctx.beginPath();
    sctx.arc(12, 12, 12, 0, Math.PI * 2);
    sctx.fill();
  }
  return sprite;
}

export default function AnimatedLogoShowcase({
  themeId,
  paused = false,
}: AnimatedLogoShowcaseProps) {
  const isDark = themeId === 'emerald-gold';
  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => setInView(Boolean(entries[0]?.isIntersecting)),
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const animationsPaused = Boolean(prefersReducedMotion || paused || !inView);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || animationsPaused) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sprite = createGoldParticleSprite();
    let animId = 0;
    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const count = window.innerWidth < 768 ? 20 : 32;
    const particles: GoldParticle[] = Array.from({ length: count }, () => ({
      x: Math.random() * (width || 900),
      y: Math.random() * (height || 560),
      vx: (Math.random() - 0.5) * 0.2,
      vy: -0.16 - Math.random() * 0.28,
      size: 7 + Math.random() * 12,
      alpha: 0.25 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      speed: 0.015 + Math.random() * 0.02,
    }));

    const render = () => {
      if (document.hidden) {
        animId = requestAnimationFrame(render);
        return;
      }
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.phase += p.speed;

        if (p.y < -16) {
          p.y = height + 16;
          p.x = Math.random() * width;
        }
        if (p.x < -16) p.x = width + 16;
        if (p.x > width + 16) p.x = -16;

        const twinkle = 0.55 + 0.45 * Math.sin(p.phase);
        ctx.globalAlpha = p.alpha * twinkle;
        ctx.drawImage(sprite, p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [animationsPaused]);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || window.innerWidth < 768) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-ny * 7).toFixed(2)),
      ry: Number((nx * 9).toFixed(2)),
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0 });
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative w-full h-[460px] md:h-[580px] overflow-hidden rounded-2xl border border-[var(--vh-gold)]/50 shadow-[0_24px_60px_-28px_rgba(20,83,51,0.22)] flex items-center justify-center select-none"
      style={{
        background: isDark
          ? 'radial-gradient(circle at 50% 48%, #134a2e 0%, #082919 58%, #04170e 100%)'
          : 'radial-gradient(circle at 50% 48%, #ffffff 0%, #f4f9f5 58%, #e8f2eb 100%)',
        perspective: '1200px',
        contain: 'layout paint',
      }}
    >
      {/* Pure Radial-Gradient Ambient Gold & Botanical Aura (GPU-only transform/opacity, zero blur filter) */}
      <motion.div
        aria-hidden="true"
        animate={
          animationsPaused
            ? undefined
            : { scale: [1, 1.09, 1], opacity: [0.55, 0.9, 0.55] }
        }
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute w-[420px] h-[420px] md:w-[560px] md:h-[560px] rounded-full will-change-transform"
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(226,189,98,0.24) 0%, rgba(20,83,51,0.2) 42%, rgba(8,41,25,0) 72%)'
            : 'radial-gradient(circle, rgba(212,168,67,0.26) 0%, rgba(20,83,51,0.1) 44%, transparent 72%)',
        }}
      />

      {/* Drifting Gold Botanical Dust Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full"
      />

      {/* Counter-Rotating Filigree Gold Rings (GPU-composited rotate) */}
      <motion.svg
        aria-hidden="true"
        viewBox="0 0 500 500"
        animate={animationsPaused ? undefined : { rotate: 360 }}
        transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
        className="pointer-events-none absolute w-[320px] h-[320px] sm:w-[400px] sm:h-[400px] md:w-[470px] md:h-[470px] opacity-75 will-change-transform"
      >
        <defs>
          <linearGradient id="vhGoldRingOuter" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#d4a843" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#f6e3a7" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#145333" stopOpacity="0.7" />
          </linearGradient>
        </defs>
        <circle
          cx="250"
          cy="250"
          r="236"
          fill="none"
          stroke="url(#vhGoldRingOuter)"
          strokeWidth="1.4"
          strokeDasharray="10 8 2 8"
        />
        <circle
          cx="250"
          cy="250"
          r="218"
          fill="none"
          stroke="#d4a843"
          strokeOpacity="0.28"
          strokeWidth="1"
        />
      </motion.svg>

      <motion.svg
        aria-hidden="true"
        viewBox="0 0 500 500"
        animate={animationsPaused ? undefined : { rotate: -360 }}
        transition={{ duration: 36, repeat: Infinity, ease: 'linear' }}
        className="pointer-events-none absolute w-[280px] h-[280px] sm:w-[350px] sm:h-[350px] md:w-[410px] md:h-[410px] opacity-65 will-change-transform"
      >
        <circle
          cx="250"
          cy="250"
          r="230"
          fill="none"
          stroke="#d4a843"
          strokeOpacity="0.45"
          strokeWidth="1.2"
          strokeDasharray="3 14"
        />
      </motion.svg>

      {/* Central Animated Luxury Logo Crest (GPU transform/opacity only, zero animated box-shadow) */}
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{
          opacity: 1,
          scale: 1,
          rotateX: tilt.rx,
          rotateY: tilt.ry,
        }}
        transition={{
          opacity: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
          scale: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
          rotateX: { type: 'spring', stiffness: 180, damping: 22 },
          rotateY: { type: 'spring', stiffness: 180, damping: 22 },
        }}
        className="relative z-10 flex items-center justify-center will-change-transform"
        style={{ transformStyle: 'preserve-3d' }}
      >
        <motion.div
          animate={animationsPaused ? undefined : { y: [0, -7, 0] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
          className="relative w-60 h-60 sm:w-76 sm:h-76 md:w-88 md:h-88 rounded-full bg-white p-4 sm:p-5 flex items-center justify-center border-2 border-[var(--vh-gold)] ring-4 ring-[var(--vh-gold)]/20 shadow-[0_24px_55px_-16px_rgba(20,83,51,0.35)] overflow-hidden will-change-transform"
        >
          {/* GPU-composited pulsing outer halo replacing expensive animated boxShadow */}
          {!animationsPaused && (
            <motion.div
              aria-hidden="true"
              animate={{ opacity: [0.25, 0.75, 0.25], scale: [0.98, 1.03, 0.98] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none absolute -inset-2 rounded-full border border-[#d4a843]/55 will-change-transform"
            />
          )}

          <img
            src={MEDIA_ASSETS.logo}
            alt="Vassu's Herbal animated emblem"
            decoding="async"
            fetchPriority="high"
            referrerPolicy="no-referrer"
            className="relative z-10 w-full h-full object-contain drop-shadow-[0_6px_14px_rgba(14,59,36,0.14)]"
          />

          {/* Smooth Gold Specular Sheen Sweep */}
          {!animationsPaused && (
            <motion.div
              aria-hidden="true"
              animate={{ x: ['-140%', '160%'] }}
              transition={{
                duration: 3.4,
                repeat: Infinity,
                repeatDelay: 2.2,
                ease: [0.25, 0.1, 0.25, 1],
              }}
              className="pointer-events-none absolute inset-y-0 -left-1/3 w-2/3 z-20 skew-x-[-22deg] will-change-transform"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(255,244,206,0.58) 50%, transparent 100%)',
              }}
            />
          )}
        </motion.div>
      </motion.div>
    </div>
  );
}
