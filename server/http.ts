import type { NextFunction, Request, Response } from 'express';

const ALLOWED_EXTERNAL_HOSTS = new Set([
  'export.arxiv.org',
  'api.openalex.org',
  'api.crossref.org',
  'huggingface.co',
]);

const DEFAULT_TIMEOUT_MS = 7500;

export class ExternalProviderError extends Error {
  public readonly provider: string;
  public readonly statusCode: number;

  constructor(provider: string, message: string, statusCode = 502) {
    super(message);
    this.name = 'ExternalProviderError';
    this.provider = provider;
    this.statusCode = statusCode;
  }
}

function assertAllowedExternalUrl(rawUrl: string, provider: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new ExternalProviderError(provider, 'Invalid upstream URL.', 400);
  }
  if (parsed.protocol !== 'https:') {
    throw new ExternalProviderError(provider, 'Upstream requests must use HTTPS.', 400);
  }
  if (!ALLOWED_EXTERNAL_HOSTS.has(parsed.hostname)) {
    throw new ExternalProviderError(provider, `Host ${parsed.hostname} is not allowlisted.`, 403);
  }
  return parsed;
}

export async function safeFetchExternal(
  rawUrl: string,
  provider: string,
  options?: { headers?: Record<string, string>; timeoutMs?: number },
): Promise<globalThis.Response> {
  const url = assertAllowedExternalUrl(rawUrl, provider);
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url.toString(), {
        method: 'GET',
        headers: {
          Accept: 'application/json, application/atom+xml, text/xml;q=0.9',
          'User-Agent': 'AIResearchObservatory/1.0 (+https://github.com/ai-research-observatory)',
          ...options?.headers,
        },
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (response.status === 429 || response.status >= 500) {
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 450));
          continue;
        }
        throw new ExternalProviderError(
          provider,
          `Upstream ${provider} responded with HTTP ${response.status}.`,
          response.status === 429 ? 429 : 502,
        );
      }

      if (!response.ok) {
        throw new ExternalProviderError(
          provider,
          `Upstream ${provider} returned HTTP ${response.status}.`,
          response.status,
        );
      }

      return response;
    } catch (error) {
      lastError = error;
      if (attempt === 0 && !(error instanceof ExternalProviderError)) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }
    }
  }

  if (lastError instanceof ExternalProviderError) {
    throw lastError;
  }
  throw new ExternalProviderError(
    provider,
    lastError instanceof Error ? lastError.message : `Failed to reach ${provider}.`,
    504,
  );
}

/**
 * Security headers applied to all HTTP responses.
 * Preserves iframe embedding compatibility inside AI Studio preview while blocking XSS/MIME sniffing.
 */
export function securityHeadersMiddleware(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-XSS-Protection', '0');

  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://apis.google.com https://accounts.google.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: https:",
    "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firebasestorage.googleapis.com https://accounts.google.com",
    "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com",
    "object-src 'none'",
    "base-uri 'self'",
  ].join('; ');

  res.setHeader('Content-Security-Policy', csp);
  next();
}

interface RateBucket {
  timestamps: number[];
}

export function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, RateBucket>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const forwarded = req.headers['x-forwarded-for'];
    const ip =
      (typeof forwarded === 'string' ? forwarded.split(',')[0]?.trim() : undefined) ||
      req.ip ||
      'unknown';

    const now = Date.now();
    const bucket = buckets.get(ip) ?? { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);

    if (bucket.timestamps.length >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - bucket.timestamps[0])) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'Rate limit exceeded. Please wait before issuing additional requests.',
        retryAfterSeconds: retryAfterSec,
      });
      return;
    }

    bucket.timestamps.push(now);
    buckets.set(ip, bucket);

    if (buckets.size > 2000) {
      const firstKey = buckets.keys().next().value;
      if (firstKey !== undefined) buckets.delete(firstKey);
    }

    next();
  };
}
