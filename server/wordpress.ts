import dns from 'dns/promises';
import net from 'net';
import type { WordPressPostItem } from '../src/types.ts';

function isPrivateOrBlockedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (normalized.startsWith('fe8') || normalized.startsWith('fe9')) return true;
    if (normalized.startsWith('fea') || normalized.startsWith('feb')) return true;
    if (normalized.startsWith('::ffff:')) {
      return isPrivateOrBlockedIp(normalized.slice('::ffff:'.length));
    }
    return false;
  }
  return true;
}

export async function validateExternalWordPressUrl(rawUrl: string): Promise<URL> {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('Please enter your WordPress site URL (for example, https://yourstore.com).');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Please provide a valid HTTPS WordPress site URL.');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('WordPress connections require an HTTPS site URL.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    throw new Error('Local or internal hostnames cannot be used for WordPress sync.');
  }

  if (net.isIP(host)) {
    if (isPrivateOrBlockedIp(host)) {
      throw new Error('Private or loopback IP addresses are not permitted.');
    }
  } else {
    let records: { address: string }[];
    try {
      records = await dns.lookup(host, { all: true });
    } catch {
      throw new Error(`Could not resolve WordPress domain "${host}". Check the URL and try again.`);
    }
    if (!records.length || records.some((r) => isPrivateOrBlockedIp(r.address))) {
      throw new Error('The WordPress hostname resolved to a disallowed internal network address.');
    }
  }

  // Strip trailing slashes and query/hash so we connect cleanly to site root
  parsed.pathname = parsed.pathname.replace(/\/+$/, '');
  parsed.search = '';
  parsed.hash = '';
  return parsed;
}

export function stripHtmlToPlainText(input?: string): string {
  if (!input) return '';
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#039;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&ndash;|&mdash;/gi, '—')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeExternalHttpUrl(url?: string): string {
  if (!url) return '';
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

interface RawWpEntry {
  id?: number;
  title?: { rendered?: string };
  excerpt?: { rendered?: string };
  link?: string;
  date?: string;
}

function buildAuthHeaders(username?: string, appPassword?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': 'VassusHerbalStorefront/1.0',
  };
  if (username?.trim() && appPassword?.trim()) {
    const token = Buffer.from(`${username.trim()}:${appPassword.trim()}`).toString('base64');
    headers.Authorization = `Basic ${token}`;
  }
  return headers;
}

export async function syncFromWordPress(params: {
  siteUrl: string;
  username?: string;
  appPassword?: string;
}): Promise<{
  siteTitle: string;
  posts: WordPressPostItem[];
}> {
  const baseUrl = await validateExternalWordPressUrl(params.siteUrl);
  const headers = buildAuthHeaders(params.username, params.appPassword);

  const isWpCom = baseUrl.hostname.endsWith('.wordpress.com');
  const rootApi = isWpCom
    ? `https://public-api.wordpress.com/wp/v2/sites/${encodeURIComponent(baseUrl.hostname)}`
    : `${baseUrl.toString()}/wp-json/wp/v2`;
  const siteInfoUrl = isWpCom
    ? `https://public-api.wordpress.com/rest/v1.1/sites/${encodeURIComponent(baseUrl.hostname)}`
    : `${baseUrl.toString()}/wp-json`;

  let siteTitle = baseUrl.hostname;
  try {
    const infoRes = await fetch(siteInfoUrl, {
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    if (infoRes.ok) {
      const infoJson = (await infoRes.json()) as { name?: string };
      if (infoJson?.name) {
        siteTitle = stripHtmlToPlainText(infoJson.name).slice(0, 120) || siteTitle;
      }
    }
  } catch {
    // Non-fatal if site root metadata is restricted; proceed to posts endpoint
  }

  const postsRes = await fetch(`${rootApi}/posts?per_page=6&_fields=id,title,excerpt,link,date`, {
    headers,
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });

  if (!postsRes.ok) {
    throw new Error(
      `WordPress REST API returned status ${postsRes.status}. Verify the site has REST API enabled at /wp-json/wp/v2.`
    );
  }

  const rawPosts = (await postsRes.json()) as RawWpEntry[];
  const mappedPosts: WordPressPostItem[] = Array.isArray(rawPosts)
    ? rawPosts.slice(0, 6).map((item, idx) => ({
        id: Number(item.id) || idx + 1,
        title: stripHtmlToPlainText(item.title?.rendered).slice(0, 140) || 'WordPress Update',
        excerpt: stripHtmlToPlainText(item.excerpt?.rendered).slice(0, 260),
        link: sanitizeExternalHttpUrl(item.link) || baseUrl.toString(),
        date: item.date ? String(item.date) : new Date().toISOString(),
        type: 'post',
      }))
    : [];

  return {
    siteTitle,
    posts: mappedPosts,
  };
}

export async function publishPostToWordPress(params: {
  siteUrl: string;
  username: string;
  appPassword: string;
  title: string;
  content: string;
  status?: 'publish' | 'draft';
}): Promise<{ id: number; link: string; title: string }> {
  const baseUrl = await validateExternalWordPressUrl(params.siteUrl);
  if (!params.username?.trim() || !params.appPassword?.trim()) {
    throw new Error(
      'WordPress Username and Application Password are required to publish updates to WordPress.'
    );
  }

  const endpoint = baseUrl.hostname.endsWith('.wordpress.com')
    ? `https://public-api.wordpress.com/wp/v2/sites/${encodeURIComponent(baseUrl.hostname)}/posts`
    : `${baseUrl.toString()}/wp-json/wp/v2/posts`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      ...buildAuthHeaders(params.username, params.appPassword),
      'Content-Type': 'application/json',
    },
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      title: params.title.trim().slice(0, 140),
      content: params.content.trim().slice(0, 4000),
      status: params.status === 'draft' ? 'draft' : 'publish',
    }),
  });

  const body = (await res.json().catch(() => ({}))) as {
    id?: number;
    link?: string;
    message?: string;
  };

  if (!res.ok || !body.id) {
    throw new Error(
      body.message
        ? stripHtmlToPlainText(body.message)
        : `WordPress publish failed with status ${res.status}. Verify your Application Password permissions.`
    );
  }

  return {
    id: body.id,
    link: sanitizeExternalHttpUrl(body.link) || baseUrl.toString(),
    title: params.title.trim().slice(0, 140),
  };
}
