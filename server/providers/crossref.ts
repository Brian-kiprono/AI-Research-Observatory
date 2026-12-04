import { publicResearchCache } from '../cache.ts';
import { safeFetchExternal } from '../http.ts';
import type { ResearchPaper } from '../../src/types/research.ts';

interface CrossrefMessage {
  DOI?: string;
  title?: string[];
  abstract?: string;
  author?: Array<{ given?: string; family?: string; name?: string }>;
  'container-title'?: string[];
  type?: string;
  'is-referenced-by-count'?: number;
  URL?: string;
  published?: { 'date-parts'?: number[][] };
  'published-print'?: { 'date-parts'?: number[][] };
  'published-online'?: { 'date-parts'?: number[][] };
  subject?: string[];
}

function stripJatsXml(raw: string | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned || null;
}

function formatDateParts(parts?: number[][]): string {
  const first = parts?.[0];
  if (!first || first.length === 0) return new Date().toISOString().slice(0, 10);
  const year = String(first[0]).padStart(4, '0');
  const month = String(first[1] ?? 1).padStart(2, '0');
  const day = String(first[2] ?? 1).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export async function fetchCrossrefByDoi(doi: string): Promise<ResearchPaper | null> {
  const cleanDoi = doi.replace(/^doi:/i, '').trim();
  if (!/^10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+$/.test(cleanDoi)) {
    return null;
  }

  const url = `https://api.crossref.org/works/${encodeURIComponent(cleanDoi)}`;
  return publicResearchCache.getOrFetch(`crossref:${cleanDoi}`, 30 * 60 * 1000, async () => {
    const response = await safeFetchExternal(url, 'Crossref');
    const payload = (await response.json()) as { message?: CrossrefMessage };
    const msg = payload.message;
    if (!msg || !msg.title?.[0]) return null;

    const authors = (msg.author ?? [])
      .map((a) => (a.name ? a.name : [a.given, a.family].filter(Boolean).join(' ')))
      .filter(Boolean);

    const isJournal = msg.type === 'journal-article';
    const isConf = msg.type === 'proceedings-article';

    return {
      id: `doi:${cleanDoi}`,
      title: msg.title[0],
      authors,
      abstract: stripJatsXml(msg.abstract),
      publishedDate: formatDateParts(
        msg.published?.['date-parts'] ??
          msg['published-online']?.['date-parts'] ??
          msg['published-print']?.['date-parts'],
      ),
      updatedDate: null,
      publicationType: isConf ? 'conference-paper' : isJournal ? 'journal-article' : 'technical-report',
      isPeerReviewed: isJournal || isConf,
      venue: msg['container-title']?.[0] ?? null,
      categories: (msg.subject ?? []).slice(0, 5),
      doi: cleanDoi,
      arxivId: null,
      openAlexId: null,
      citationCount:
        typeof msg['is-referenced-by-count'] === 'number' ? msg['is-referenced-by-count'] : null,
      institutions: [],
      officialUrl: msg.URL || `https://doi.org/${cleanDoi}`,
      pdfUrl: null,
      sourceProvider: 'Crossref',
      attributionNote: `DOI metadata verified via Crossref REST API (${cleanDoi}).`,
    };
  });
}
