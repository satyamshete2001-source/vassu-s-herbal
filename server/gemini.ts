import fs from 'fs';
import path from 'path';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function runHighThinkingConsultation(params: {
  hairConcerns: string;
  scalpType: string;
  waterType: string;
}) {
  const ai = getClient();
  const prompt = `
Customer Hair & Scalp Profile:
- Scalp Type: ${params.scalpType}
- Water Quality / Environment: ${params.waterType}
- Primary Hair Concerns & Goals: ${params.hairConcerns}

Formulate a deeply reasoned, structured Ayurvedic hair care ritual strictly using Vassu's Herbal products:
1. Vassu's Herbal Shampoo (250ml - ₹399) with Amla, Rosemary, Shikakai, Neem, Hibiscus, Curry Leaves, Vitamin E, Aloe Vera, Bhringraj, Flaxseed, Black Seed (Kalonji), Almonds.
2. Vassu's Herbal Hair Oil (100ml Comb Applicator - ₹349).
3. Vassu's Herbal Conditioner (500ml - ₹499).
4. Vassu's Herbal Hair Mask (200g - ₹549).

Explain why specific herbs among the 12 botanicals target their concern, give an exact weekly cadence (oiling, 2-3 minute fingertip shampoo massage, conditioning, rinsing), and suggest realistic timeframe expectations. Keep prose refined, editorial, and structured in clear sections.
`.trim();

  const response = await ai.models.generateContent({
    model: 'gemini-4-carbon',
    contents: prompt,
    config: {
      systemInstruction:
        'You are the Lead Ayurvedic Trichologist at Vassu’s Herbal. Provide deeply reasoned, practical, evidence-informed botanical hair care guidance.',
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.HIGH,
      },
    },
  });

  return {
    advice: response.text ?? 'Unable to generate consultation at this time.',
  };
}

export async function runBotanicalSearch(query: string) {
  const ai = getClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Research the latest botanical and hair-care science regarding: ${query}. Connect the findings specifically to traditional Ayurvedic hair care ingredients (Amla, Rosemary, Shikakai, Neem, Hibiscus, Curry Leaves, Vitamin E, Aloe Vera, Bhringraj, Flaxseed, Black Seed/Kalonji, Almonds).`,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const chunks =
    response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const sources = chunks
    .map((c: { web?: { uri?: string; title?: string } }) => c.web)
    .filter(
      (w): w is { uri: string; title?: string } =>
        Boolean(w?.uri && /^https?:\/\//i.test(w.uri))
    )
    .map((w) => ({
      uri: w.uri,
      title: w.title || w.uri,
    }));

  return {
    answer: response.text ?? '',
    sources,
  };
}

export async function generateHighResVisual(params: {
  prompt: string;
  imageSize: '1K' | '2K' | '4K';
  aspectRatio: '1:1' | '4:3' | '16:9' | '3:4' | '9:16';
}) {
  const ai = getClient();
  const fullPrompt = `${params.prompt}. Luxury botanical Ayurvedic haircare editorial photography for Vassu's Herbal, natural herbs (amla, hibiscus, rosemary, neem), travertine stone, warm studio lighting.`;

  let response;
  try {
    response = await ai.models.generateContent({
      model: 'gemini-3-pro-image-preview',
      contents: {
        parts: [{ text: fullPrompt }],
      },
      config: {
        imageConfig: {
          aspectRatio: params.aspectRatio,
          imageSize: params.imageSize,
        },
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('404') || msg.toLowerCase().includes('not found')) {
      response = await ai.models.generateContent({
        model: 'gemini-3-pro-image',
        contents: {
          parts: [{ text: fullPrompt }],
        },
        config: {
          imageConfig: {
            aspectRatio: params.aspectRatio,
            imageSize: params.imageSize,
          },
        },
      });
    } else {
      throw err;
    }
  }

  for (const part of response.candidates?.[0]?.content?.parts ?? []) {
    if (part.inlineData?.data) {
      const mime = part.inlineData.mimeType ?? 'image/png';
      return {
        imageDataUrl: `data:${mime};base64,${part.inlineData.data}`,
        mimeType: mime,
      };
    }
  }

  throw new Error('No image data returned by image generation model.');
}

function loadSafeLocalImageBase64(localAssetPath: string): {
  data: string;
  mimeType: string;
} {
  const publicDir = path.resolve(process.cwd(), 'public');
  const srcAssetsDir = path.resolve(process.cwd(), 'src', 'assets', 'images');

  const cleaned = localAssetPath.replace(/^\/+/, '');
  let resolvedPath: string;
  if (cleaned.startsWith('assets/')) {
    resolvedPath = path.resolve(publicDir, cleaned);
    if (!resolvedPath.startsWith(publicDir + path.sep)) {
      throw new Error('Invalid local asset path.');
    }
  } else if (cleaned.startsWith('src/assets/images/')) {
    resolvedPath = path.resolve(process.cwd(), cleaned);
    if (!resolvedPath.startsWith(srcAssetsDir + path.sep)) {
      throw new Error('Invalid generated asset path.');
    }
  } else {
    throw new Error('Unsupported local image path.');
  }

  if (!fs.existsSync(resolvedPath)) {
    throw new Error('Selected product image could not be located on server.');
  }

  const ext = path.extname(resolvedPath).toLowerCase();
  const mimeType =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  const data = fs.readFileSync(resolvedPath).toString('base64');
  return { data, mimeType };
}

export async function animateImageTo3DVideo(params: {
  imageBase64?: string;
  mimeType?: string;
  localAssetPath?: string;
  prompt: string;
  aspectRatio: '16:9' | '9:16';
}) {
  const ai = getClient();

  let base64Bytes = params.imageBase64;
  let mime = params.mimeType || 'image/jpeg';

  if (!base64Bytes && params.localAssetPath) {
    const loaded = loadSafeLocalImageBase64(params.localAssetPath);
    base64Bytes = loaded.data;
    mime = loaded.mimeType;
  }

  if (!base64Bytes) {
    throw new Error('Please upload an image or choose a product photo to animate.');
  }

  // Strip optional data URL prefix if present
  const rawBase64 = base64Bytes.replace(/^data:[^;]+;base64,/, '');

  const motionPrompt =
    params.prompt.trim() ||
    'Cinematic 3D product showcase orbit around the herbal hair care bottle inside a luminous glass display case, subtle golden botanical essence particles and fresh hibiscus petals drifting gracefully in slow motion, luxury studio lighting.';

  const interaction = await ai.interactions.create(
    {
      model: 'gemini-omni-1.2-flash',
      input: [
        {
          type: 'image',
          mime_type: mime,
          data: rawBase64,
        },
        {
          type: 'text',
          text: motionPrompt,
        },
      ],
      background: false,
      store: false,
      stream: false,
      response_format: {
        type: 'video',
        aspect_ratio: params.aspectRatio,
        duration: '6s',
      },
    },
    { timeout: 300000 }
  );

  const videoPart = interaction.output_video;
  if (videoPart?.data) {
    const videoMime = videoPart.mime_type || 'video/mp4';
    return {
      videoDataUrl: `data:${videoMime};base64,${videoPart.data}`,
      mimeType: videoMime,
    };
  }
  if (videoPart?.uri) {
    return {
      videoDataUrl: videoPart.uri,
      mimeType: videoPart.mime_type || 'video/mp4',
    };
  }

  throw new Error('Video generation completed without a video output payload.');
}
