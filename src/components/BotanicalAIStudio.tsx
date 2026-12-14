import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Brain,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Loader2,
  Search,
  Upload,
} from 'lucide-react';
import {
  INSTAGRAM_PROFILE_URL,
  PRODUCTS,
} from '../data/products.ts';
import type { VideoReelItem } from '../types.ts';

type StudioTab = 'consult' | 'search' | 'image' | 'video';

interface BotanicalAIStudioProps {
  onVideoGenerated?: (reel: VideoReelItem) => void;
}

export default function BotanicalAIStudio({
  onVideoGenerated,
}: BotanicalAIStudioProps) {
  const [tab, setTab] = useState<StudioTab>('consult');

  // 1. High-Thinking Consultation (gemini-4-carbon, ThinkingLevel.HIGH)
  const [scalpType, setScalpType] = useState('Dry & Flaky');
  const [waterType, setWaterType] = useState('Hard / Borewell Water');
  const [hairConcerns, setHairConcerns] = useState('');
  const [consultLoading, setConsultLoading] = useState(false);
  const [consultAdvice, setConsultAdvice] = useState<string | null>(null);
  const [consultError, setConsultError] = useState<string | null>(null);

  // 2. Google Search Grounding (gemini-4-hydrogen + googleSearch)
  const [searchQuery, setSearchQuery] = useState(
    'Clinical benefits of Bhringraj, Amla, and Rosemary oil for scalp health'
  );
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchAnswer, setSearchAnswer] = useState<string | null>(null);
  const [searchSources, setSearchSources] = useState<
    { uri: string; title: string }[]
  >([]);
  const [searchError, setSearchError] = useState<string | null>(null);

  // 3. High-Quality Image Generation (gemini-3-pro-image-preview with 1K / 2K / 4K)
  const [imagePrompt, setImagePrompt] = useState(
    '3D glass display vitrine holding Vassu’s Herbal Shampoo and Amber Hair Oil surrounded by fresh hibiscus, amla, and neem leaves'
  );
  const [imageSize, setImageSize] = useState<'1K' | '2K' | '4K'>('2K');
  const [imageAspect, setImageAspect] = useState<'1:1' | '4:3' | '16:9'>('4:3');
  const [imageLoading, setImageLoading] = useState(false);
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);

  // 4. Animate Image into 3D Video (gemini-omni-1.2-flash via Interactions API, 16:9 or 9:16)
  const [selectedPresetPath, setSelectedPresetPath] = useState(PRODUCTS[0].image);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [uploadedBase64, setUploadedBase64] = useState<string | null>(null);
  const [uploadedMime, setUploadedMime] = useState<string>('image/jpeg');
  const [videoAspect, setVideoAspect] = useState<'16:9' | '9:16'>('16:9');
  const [videoPrompt, setVideoPrompt] = useState(
    'Smooth 3D cinematic camera orbit around the herbal haircare product with floating amla, hibiscus petals, and golden Ayurvedic droplets in warm studio light.'
  );
  const [videoLoading, setVideoLoading] = useState(false);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);

  const handleConsult = async (e: FormEvent) => {
    e.preventDefault();
    setConsultLoading(true);
    setConsultError(null);
    try {
      const res = await fetch('/api/ai/consult', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scalpType, waterType, hairConcerns }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Consultation failed.');
      setConsultAdvice(data.advice);
    } catch (err) {
      setConsultError(
        err instanceof Error ? err.message : 'Unable to complete consultation.'
      );
    } finally {
      setConsultLoading(false);
    }
  };

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    setSearchLoading(true);
    setSearchError(null);
    try {
      const res = await fetch('/api/ai/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: searchQuery }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Research query failed.');
      setSearchAnswer(data.answer);
      setSearchSources(Array.isArray(data.sources) ? data.sources : []);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setSearchLoading(false);
    }
  };

  const handleGenerateImage = async (e: FormEvent) => {
    e.preventDefault();
    setImageLoading(true);
    setImageError(null);
    try {
      const res = await fetch('/api/ai/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: imagePrompt,
          imageSize,
          aspectRatio: imageAspect,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Image generation failed.');
      setGeneratedImageUrl(data.imageDataUrl);
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : 'Unable to generate image.'
      );
    } finally {
      setImageLoading(false);
    }
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      setUploadedPreviewUrl(result);
      setUploadedBase64(result);
      setUploadedMime(file.type || 'image/jpeg');
    };
    reader.readAsDataURL(file);
  };

  const handleAnimateVideo = async (e: FormEvent) => {
    e.preventDefault();
    setVideoLoading(true);
    setVideoError(null);
    try {
      const payload = uploadedBase64
        ? {
            imageBase64: uploadedBase64,
            mimeType: uploadedMime,
            prompt: videoPrompt,
            aspectRatio: videoAspect,
          }
        : {
            localAssetPath: selectedPresetPath,
            prompt: videoPrompt,
            aspectRatio: videoAspect,
          };

      const res = await fetch('/api/ai/animate-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Video animation failed.');
      setGeneratedVideoUrl(data.videoDataUrl);
      const matchedProduct = PRODUCTS.find((p) => p.image === selectedPresetPath);
      onVideoGenerated?.({
        id: `studio-reel-${Date.now()}`,
        title: matchedProduct?.name || "Vassu's Herbal 3D Reel",
        subtitle: `Custom 3D Studio Motion (${videoAspect})`,
        videoUrl: data.videoDataUrl,
        posterUrl: uploadedPreviewUrl || selectedPresetPath,
        productId: matchedProduct?.id || PRODUCTS[0].id,
        instagramUrl: INSTAGRAM_PROFILE_URL,
        durationLabel: '0:06 · AI 3D Reel',
      });
    } catch (err) {
      setVideoError(
        err instanceof Error ? err.message : 'Unable to animate video.'
      );
    } finally {
      setVideoLoading(false);
    }
  };

  return (
    <section id="atelier-studio" className="py-20 border-t border-[var(--vh-border)]">
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[var(--vh-muted)]">
              Ayurvedic Atelier &amp; 3D Studio
            </p>
            <h2 className="font-display text-4xl md:text-5xl font-semibold mt-2">
              Personal Trichology &amp; 3D Media Studio
            </h2>
          </div>

          {/* Segmented Studio Switcher */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[var(--vh-surface)] border border-[var(--vh-border)]">
            <button
              type="button"
              onClick={() => setTab('consult')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'consult'
                  ? 'bg-[var(--vh-accent)] text-[var(--vh-accent-fg)]'
                  : 'text-[var(--vh-muted)] hover:text-[var(--vh-text)]'
              }`}
            >
              <Brain className="w-3.5 h-3.5" />
              Hair Regimen Consult
            </button>
            <button
              type="button"
              onClick={() => setTab('search')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'search'
                  ? 'bg-[var(--vh-accent)] text-[var(--vh-accent-fg)]'
                  : 'text-[var(--vh-muted)] hover:text-[var(--vh-text)]'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              Botanical Research
            </button>
            <button
              type="button"
              onClick={() => setTab('image')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'image'
                  ? 'bg-[var(--vh-accent)] text-[var(--vh-accent-fg)]'
                  : 'text-[var(--vh-muted)] hover:text-[var(--vh-text)]'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              1K–4K Visual Studio
            </button>
            <button
              type="button"
              onClick={() => setTab('video')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'video'
                  ? 'bg-[var(--vh-accent)] text-[var(--vh-accent-fg)]'
                  : 'text-[var(--vh-muted)] hover:text-[var(--vh-text)]'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              Photo-to-3D Video
            </button>
          </div>
        </div>

        {/* Studio Panel */}
        <div className="rounded-2xl border border-[var(--vh-border)] bg-[var(--vh-surface)] p-6 md:p-8">
          {tab === 'consult' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <form onSubmit={handleConsult} className="lg:col-span-5 space-y-4">
                <h3 className="font-display text-2xl font-semibold">
                  Deep Ayurvedic Scalp Analysis
                </h3>
                <p className="text-xs text-[var(--vh-muted)] leading-relaxed">
                  Describe your hair history, water quality, and scalp needs for a
                  deeply reasoned 12-herb routine.
                </p>

                <label className="block">
                  <span className="text-xs font-medium">Scalp Profile</span>
                  <select
                    value={scalpType}
                    onChange={(e) => setScalpType(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                  >
                    <option>Dry &amp; Flaky</option>
                    <option>Oily Roots / Dry Ends</option>
                    <option>Balanced</option>
                    <option>Sensitive / Itchy</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-medium">Water Quality</span>
                  <select
                    value={waterType}
                    onChange={(e) => setWaterType(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                  >
                    <option>Hard / Borewell Water</option>
                    <option>Municipal / Soft Water</option>
                    <option>Humid Coastal Climate</option>
                    <option>Dry Urban Air</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-medium">
                    Hair Concerns &amp; Routine Notes *
                  </span>
                  <textarea
                    required
                    rows={4}
                    value={hairConcerns}
                    onChange={(e) => setHairConcerns(e.target.value)}
                    placeholder="e.g., Experiencing roughness after hard water washes, dullness, and mild scalp buildup..."
                    className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                  />
                </label>

                <button
                  type="submit"
                  disabled={consultLoading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--vh-accent)] px-5 py-3 text-sm font-semibold text-[var(--vh-accent-fg)] hover:opacity-90 disabled:opacity-60 cursor-pointer"
                >
                  {consultLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Formulating Deep Regimen...
                    </>
                  ) : (
                    'Generate Personalized Regimen'
                  )}
                </button>
                {consultError && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    {consultError}
                  </p>
                )}
              </form>

              <div className="lg:col-span-7 rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] p-6 min-h-[300px]">
                {consultAdvice ? (
                  <div className="prose prose-sm max-w-none whitespace-pre-wrap text-sm leading-relaxed text-[var(--vh-text)]">
                    {consultAdvice}
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center text-[var(--vh-muted)] py-10">
                    <Brain className="w-8 h-8 mb-3 opacity-60" />
                    <p className="text-sm max-w-md">
                      Your tailored Vassu&apos;s Herbal weekly regimen—combining Comb Hair
                      Oil, Herbal Shampoo, and Botanical Conditioner—will appear here.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'search' && (
            <div className="space-y-6">
              <form
                onSubmit={handleSearch}
                className="flex flex-col sm:flex-row gap-3"
              >
                <input
                  required
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Ask about Amla, Bhringraj, Kalonji, Rosemary, or scalp hygiene..."
                  className="flex-1 rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-4 py-3 text-sm"
                />
                <button
                  type="submit"
                  disabled={searchLoading}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--vh-accent)] px-6 py-3 text-sm font-semibold text-[var(--vh-accent-fg)] hover:opacity-90 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                >
                  {searchLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Searching Web...
                    </>
                  ) : (
                    <>
                      <Search className="w-4 h-4" />
                      Verify Botanical Evidence
                    </>
                  )}
                </button>
              </form>

              {searchError && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {searchError}
                </p>
              )}

              <div className="rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] p-6 min-h-[220px]">
                {searchAnswer ? (
                  <div className="space-y-5">
                    <div className="whitespace-pre-wrap text-sm leading-relaxed">
                      {searchAnswer}
                    </div>
                    {searchSources.length > 0 && (
                      <div className="pt-4 border-t border-[var(--vh-border)]">
                        <h4 className="text-xs uppercase tracking-[0.16em] text-[var(--vh-muted)] mb-2.5">
                          Grounded Web Sources
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {searchSources.map((src, i) => (
                            <a
                              key={`${src.uri}-${i}`}
                              href={src.uri}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center justify-between gap-2 rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface)] px-3 py-2 text-xs hover:opacity-80"
                            >
                              <span className="truncate font-medium">
                                {src.title}
                              </span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-[var(--vh-muted)] py-8 text-center">
                    Search live botanical &amp; dermatological literature for any of
                    Vassu&apos;s Herbal 12 natural ingredients.
                  </p>
                )}
              </div>
            </div>
          )}

          {tab === 'image' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <form onSubmit={handleGenerateImage} className="lg:col-span-5 space-y-4">
                <h3 className="font-display text-2xl font-semibold">
                  1K / 2K / 4K Campaign Visuals
                </h3>
                <p className="text-xs text-[var(--vh-muted)] leading-relaxed">
                  Render ultra-crisp editorial product scenes or botanical ritual
                  still-lifes at your chosen output resolution.
                </p>

                <label className="block">
                  <span className="text-xs font-medium">Scene Description *</span>
                  <textarea
                    required
                    rows={4}
                    value={imagePrompt}
                    onChange={(e) => setImagePrompt(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                  />
                </label>

                <div>
                  <span className="text-xs font-medium block mb-1.5">
                    Image Resolution
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['1K', '2K', '4K'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setImageSize(sz)}
                        className={`py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          imageSize === sz
                            ? 'bg-[var(--vh-accent)] text-[var(--vh-accent-fg)] border-transparent'
                            : 'border-[var(--vh-border)] bg-[var(--vh-surface-elevated)]'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-xs font-medium block mb-1.5">
                    Aspect Ratio
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['1:1', '4:3', '16:9'] as const).map((ar) => (
                      <button
                        key={ar}
                        type="button"
                        onClick={() => setImageAspect(ar)}
                        className={`py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          imageAspect === ar
                            ? 'bg-[var(--vh-accent)] text-[var(--vh-accent-fg)] border-transparent'
                            : 'border-[var(--vh-border)] bg-[var(--vh-surface-elevated)]'
                        }`}
                      >
                        {ar}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={imageLoading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--vh-accent)] px-5 py-3 text-sm font-semibold text-[var(--vh-accent-fg)] hover:opacity-90 disabled:opacity-60 cursor-pointer"
                >
                  {imageLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Rendering {imageSize} Visual...
                    </>
                  ) : (
                    `Generate ${imageSize} Image`
                  )}
                </button>
                {imageError && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    {imageError}
                  </p>
                )}
              </form>

              <div className="lg:col-span-7 rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] p-4 flex items-center justify-center min-h-[340px]">
                {generatedImageUrl ? (
                  <img
                    src={generatedImageUrl}
                    alt="Generated Vassu's Herbal 3D visual"
                    referrerPolicy="no-referrer"
                    className="max-h-[440px] w-auto rounded-lg object-contain"
                  />
                ) : (
                  <div className="text-center text-[var(--vh-muted)] py-12">
                    <ImageIcon className="w-8 h-8 mx-auto mb-3 opacity-60" />
                    <p className="text-sm">
                      Choose 1K, 2K, or 4K resolution and generate a studio render.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'video' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <form onSubmit={handleAnimateVideo} className="lg:col-span-5 space-y-4">
                <h3 className="font-display text-2xl font-semibold">
                  Animate Photo into 3D Video
                </h3>
                <p className="text-xs text-[var(--vh-muted)] leading-relaxed">
                  Upload any product or ritual photo (or pick a Vassu&apos;s Herbal
                  bottle) and animate it into a 16:9 or 9:16 3D showcase film.
                </p>

                <div>
                  <span className="text-xs font-medium block mb-1.5">
                    1. Upload Custom Photo or Choose Product
                  </span>
                  <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-4 py-3 text-xs font-semibold cursor-pointer hover:opacity-85">
                    <Upload className="w-4 h-4" />
                    {uploadedPreviewUrl
                      ? 'Replace Uploaded Photo'
                      : 'Upload Your Product / Hair Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>

                  <div className="mt-2.5 flex items-center gap-2 overflow-x-auto pb-1">
                    {PRODUCTS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setUploadedBase64(null);
                          setUploadedPreviewUrl(null);
                          setSelectedPresetPath(p.image);
                        }}
                        className={`shrink-0 rounded-lg border p-1 transition-all cursor-pointer ${
                          !uploadedBase64 && selectedPresetPath === p.image
                            ? 'border-[var(--vh-accent)] ring-2 ring-[var(--vh-accent)]/30'
                            : 'border-[var(--vh-border)]'
                        }`}
                      >
                        <img
                          src={p.image}
                          alt={p.name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-xs font-medium block mb-1.5">
                    2. Video Aspect Ratio
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setVideoAspect('16:9')}
                      className={`py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        videoAspect === '16:9'
                          ? 'bg-[var(--vh-accent)] text-[var(--vh-accent-fg)] border-transparent'
                          : 'border-[var(--vh-border)] bg-[var(--vh-surface-elevated)]'
                      }`}
                    >
                      16:9 Landscape
                    </button>
                    <button
                      type="button"
                      onClick={() => setVideoAspect('9:16')}
                      className={`py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        videoAspect === '9:16'
                          ? 'bg-[var(--vh-accent)] text-[var(--vh-accent-fg)] border-transparent'
                          : 'border-[var(--vh-border)] bg-[var(--vh-surface-elevated)]'
                      }`}
                    >
                      9:16 Portrait
                    </button>
                  </div>
                </div>

                <label className="block">
                  <span className="text-xs font-medium">3. 3D Motion Prompt</span>
                  <textarea
                    rows={3}
                    value={videoPrompt}
                    onChange={(e) => setVideoPrompt(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] px-3 py-2 text-sm"
                  />
                </label>

                <button
                  type="submit"
                  disabled={videoLoading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--vh-accent)] px-5 py-3 text-sm font-semibold text-[var(--vh-accent-fg)] hover:opacity-90 disabled:opacity-60 cursor-pointer"
                >
                  {videoLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Generating 3D Showcase Video...
                    </>
                  ) : (
                    `Animate into ${videoAspect} 3D Video`
                  )}
                </button>
                {videoError && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    {videoError}
                  </p>
                )}
              </form>

              <div className="lg:col-span-7 rounded-xl border border-[var(--vh-border)] bg-[var(--vh-surface-elevated)] p-4 flex flex-col items-center justify-center min-h-[340px]">
                {generatedVideoUrl ? (
                  <video
                    src={generatedVideoUrl}
                    controls
                    autoPlay
                    loop
                    playsInline
                    className="max-h-[440px] w-auto rounded-lg"
                  />
                ) : (
                  <div className="text-center space-y-3">
                    <img
                      src={uploadedPreviewUrl || selectedPresetPath}
                      alt="Selected frame for 3D video animation"
                      referrerPolicy="no-referrer"
                      className="max-h-[260px] mx-auto rounded-lg object-contain border border-[var(--vh-border)]"
                    />
                    <p className="text-xs text-[var(--vh-muted)]">
                      Source frame ready · Select 16:9 or 9:16 and animate into 3D video.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
