import { Suspense, lazy, useEffect, useState } from 'react';
import { THEMES } from './data/products.ts';
import type { ThemeId } from './types.ts';
import IntroCinema from './components/IntroCinema.tsx';

const loadStorefront = () => import('./components/StorefrontShell.tsx');
const StorefrontShell = lazy(loadStorefront);

export default function App() {
  const [showIntro, setShowIntro] = useState(true);
  const [galleryMounted, setGalleryMounted] = useState(false);
  const [themeId, setThemeId] = useState<ThemeId>('emerald-gold');

  // Sync theme attribute and Tailwind .dark class on <html>
  useEffect(() => {
    const theme = THEMES.find((t) => t.id === themeId) ?? THEMES[0];
    const root = document.documentElement;
    root.setAttribute('data-theme', theme.id);
    if (theme.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [themeId]);

  const handleIntroComplete = () => {
    setGalleryMounted(true);
    setShowIntro(false);
  };

  return (
    <div className="min-h-screen bg-[var(--vh-bg)] text-[var(--vh-text)]">
      {/* Stage 1: Lightweight Intro Cinema mounts alone so video plays smoothly at 0% contention */}
      <IntroCinema
        visible={showIntro}
        onPlaybackStable={() => {
          // Warm JS module chunk quietly on idle once video playback is stable
          const warm = () => {
            void loadStorefront();
          };
          const idleWin = globalThis as typeof globalThis & {
            requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
          };
          if (typeof idleWin.requestIdleCallback === 'function') {
            idleWin.requestIdleCallback(warm, { timeout: 1200 });
          } else {
            globalThis.setTimeout(warm, 200);
          }
        }}
        onComplete={handleIntroComplete}
      />

      {/* Stage 2: Code-split Storefront & 3D Sanctuary mounts cleanly on transition */}
      {galleryMounted && (
        <Suspense
          fallback={
            <div className="min-h-screen bg-[var(--vh-bg)] flex items-center justify-center text-sm text-[var(--vh-muted)]">
              Opening Vassu&apos;s Herbal Sanctuary...
            </div>
          }
        >
          <StorefrontShell
            introActive={showIntro}
            onReplayIntro={() => setShowIntro(true)}
            themeId={themeId}
            onChangeTheme={setThemeId}
          />
        </Suspense>
      )}
    </div>
  );
}
