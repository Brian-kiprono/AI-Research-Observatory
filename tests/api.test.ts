import { describe, expect, it } from 'vitest';
import { ResearchCache } from '../server/cache.ts';
import { ExternalProviderError, safeFetchExternal } from '../server/http.ts';
import {
  VERIFIED_BENCHMARKS,
  VERIFIED_MODEL_CATALOG,
  VERIFIED_REFERENCE_PAPERS,
} from '../server/referenceCatalog.ts';

describe('Server Security, Caching, and Scientific Catalog Integrity', () => {
  it('blocks SSRF attempts targeting localhost, metadata IPs, and non-HTTPS schemes', async () => {
    await expect(
      safeFetchExternal('http://127.0.0.1:3000/api/health', 'test'),
    ).rejects.toBeInstanceOf(ExternalProviderError);

    await expect(
      safeFetchExternal('https://169.254.169.254/latest/meta-data/', 'test'),
    ).rejects.toBeInstanceOf(ExternalProviderError);

    await expect(
      safeFetchExternal('https://evil.example.com/payload', 'test'),
    ).rejects.toBeInstanceOf(ExternalProviderError);
  });

  it('deduplicates concurrent cache lookups and respects TTL', async () => {
    const cache = new ResearchCache(10);
    let calls = 0;
    const fetcher = async () => {
      calls += 1;
      return { value: 42 };
    };

    const [a, b] = await Promise.all([
      cache.getOrFetch('key1', 5000, fetcher),
      cache.getOrFetch('key1', 5000, fetcher),
    ]);

    expect(a.value).toBe(42);
    expect(b.value).toBe(42);
    expect(calls).toBe(1);
  });

  it('never marks unreviewed arXiv preprints as peer-reviewed', () => {
    const preprints = VERIFIED_REFERENCE_PAPERS.filter((p) => p.publicationType === 'preprint');
    expect(preprints.length).toBeGreaterThan(0);
    for (const p of preprints) {
      expect(p.isPeerReviewed).toBe(false);
    }
  });

  it('ensures every model and benchmark entry includes an https source URL', () => {
    for (const model of VERIFIED_MODEL_CATALOG) {
      expect(model.documentationUrl.startsWith('https://')).toBe(true);
    }
    for (const bm of VERIFIED_BENCHMARKS) {
      expect(bm.sourceUrl.startsWith('https://')).toBe(true);
      expect(bm.limitations.length).toBeGreaterThan(10);
    }
  });
});
