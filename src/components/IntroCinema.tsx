import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Play, Volume2, VolumeX } from 'lucide-react';
import { MEDIA_ASSETS } from '../data/products.ts';

interface IntroCinemaProps {
  visible: boolean;
  onComplete: () => void;
  onPlaybackStable?: () => void;
}

export default function IntroCinema({
  visible,
  onComplete,
  onPlaybackStable,
}: IntroCinemaProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const onStableRef = useRef(onPlaybackStable);
  onStableRef.current = onPlaybackStable;

  const [muted, setMuted] = useState(true);
  const [ready, setReady] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [needsManualTap, setNeedsManualTap] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const vid = videoRef.current;
    if (!vid) return;

    let cancelled = false;
    let finishedTriggered = false;
    let stableNotified = false;
    let rafId = 0;

    setReady(vid.readyState >= 2);
    setBuffering(false);
    setNeedsManualTap(false);
    vid.defaultMuted = true;
    vid.muted = muted;
    vid.currentTime = 0;

    if (progressBarRef.current) {
      progressBarRef.current.style.transform = 'scaleX(0)';
    }

    const syncProgress = () => {
      if (cancelled) return;
      if (vid.duration > 0 && progressBarRef.current) {
        const ratio = Math.min(1, Math.max(0, vid.currentTime / vid.duration));
        progressBarRef.current.style.transform = `scaleX(${ratio})`;
      }
      if (!vid.paused && !vid.ended) {
        rafId = requestAnimationFrame(syncProgress);
      }
    };

    const handleCanPlay = () => {
      if (cancelled) return;
      setReady(true);
      setBuffering(false);
    };

    const handleCanPlayThrough = () => {
      if (cancelled) return;
      setReady(true);
      setBuffering(false);
      if (!stableNotified) {
        stableNotified = true;
        onStableRef.current?.();
      }
    };

    const handlePlaying = () => {
      if (cancelled) return;
      setReady(true);
      setBuffering(false);
      setNeedsManualTap(false);
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(syncProgress);
      if (!stableNotified) {
        stableNotified = true;
        onStableRef.current?.();
      }
    };

    const handleWaiting = () => {
      if (!cancelled) {
        setBuffering(true);
      }
    };

    const handleEnded = () => {
      if (cancelled || finishedTriggered) return;
      finishedTriggered = true;
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = 'scaleX(1)';
      }
      onCompleteRef.current();
    };

    vid.addEventListener('canplay', handleCanPlay);
    vid.addEventListener('canplaythrough', handleCanPlayThrough);
    vid.addEventListener('playing', handlePlaying);
    vid.addEventListener('waiting', handleWaiting);
    vid.addEventListener('ended', handleEnded);

    const playPromise = vid.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        if (!cancelled) {
          setReady(true);
          setNeedsManualTap(true);
        }
      });
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      vid.removeEventListener('canplay', handleCanPlay);
      vid.removeEventListener('canplaythrough', handleCanPlayThrough);
      vid.removeEventListener('playing', handlePlaying);
      vid.removeEventListener('waiting', handleWaiting);
      vid.removeEventListener('ended', handleEnded);
    };
  }, [visible]);

  const toggleMute = () => {
    const vid = videoRef.current;
    const nextMuted = !muted;
    if (vid) {
      vid.muted = nextMuted;
    }
    setMuted(nextMuted);
  };

  const handleManualStart = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.play().catch(() => {});
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="intro-cinema"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 bg-[#082919] text-white flex flex-col justify-between overflow-hidden"
        >
          <video
            ref={videoRef}
            src={MEDIA_ASSETS.introVideo}
            poster={MEDIA_ASSETS.introPoster}
            preload="auto"
            muted={muted}
            playsInline
            autoPlay
            className="absolute inset-0 w-full h-full object-cover transform-gpu"
          />

          {/* Measured contrast scrim */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/55 pointer-events-none" />

          {/* Top Bar inside Intro Film */}
          <div className="relative z-10 flex items-center justify-between px-6 md:px-12 pt-6 gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <img
                src={MEDIA_ASSETS.logo}
                alt="Vassu's Herbal official emblem"
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full bg-white p-0.5 object-contain border border-[#d4a853] shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-[0.24em] text-[#d4a853] truncate">
                  Vassu&apos;s Herbal Atelier
                </p>
                <h1 className="font-display text-2xl md:text-3xl font-semibold tracking-tight text-white truncate">
                  Ayurvedic Hair Care Sanctuary
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Unmute intro audio' : 'Mute intro audio'}
                className="p-2.5 rounded-full bg-black/55 border border-white/20 text-white hover:bg-black/75 transition-colors cursor-pointer"
              >
                {muted ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={onComplete}
                className="inline-flex items-center gap-2 rounded-lg bg-white text-[#0e3b24] px-5 py-2.5 text-sm font-semibold hover:bg-[#f2f7f3] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Enter Display Gallery
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Manual autoplay fallback prompt only if browser blocked autoplay */}
          {needsManualTap && (
            <div className="relative z-10 flex justify-center px-6">
              <button
                type="button"
                onClick={handleManualStart}
                className="inline-flex items-center gap-2.5 rounded-full bg-black/70 border border-[#d4a853]/70 text-white px-6 py-3 text-sm font-semibold hover:bg-black/85 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 text-[#d4a853]" />
                Play Intro Film
              </button>
            </div>
          )}

          {/* Bottom Story Caption & GPU-composited Progress Bar */}
          <div className="relative z-10 px-6 md:px-12 pb-8 max-w-3xl">
            <p className="text-xs uppercase tracking-[0.22em] text-[#d4a853] mb-2">
              {buffering
                ? 'Streaming Cinematic Reveal...'
                : ready
                  ? '12 Sacred Botanicals · 3D Glass Vitrine Reveal'
                  : 'Preparing Intro Film...'}
            </p>
            <h2 className="font-display text-3xl md:text-5xl font-semibold leading-tight text-white text-balance">
              From our apothecary doors straight to the display case.
            </h2>

            <div className="mt-6 h-1 w-full max-w-md rounded-full bg-white/20 overflow-hidden">
              <div
                ref={progressBarRef}
                className="h-full w-full bg-[#d4a853] origin-left will-change-transform"
                style={{ transform: 'scaleX(0)' }}
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
