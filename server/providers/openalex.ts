import { publicResearchCache } from '../cache.ts';
import { safeFetchExternal } from '../http.ts';
import type { PublicationType, ResearchInstitution, ResearchPaper } from '../../src/types/research.ts';

interface OpenAlexAuthorship {
  author?: { display_name?: string };
  institutions?: Array<{ display_name?: string }>;
}

interface OpenAlexWork {
  id: string;
  doi?: string | null;
  title?: string | null;
  publication_date?: string | null;
  updated_date?: string | null;
  type?: string | null;
  cited_by_count?: number | null;
  abstract_inverted_index?: Record<string, number[]> | null;
  authorships?: OpenAlexAuthorship[];
  primary_location?: {
    landing_page_url?: string | null;
    pdf_url?: string | null;
    source?: {
      display_name?: string | null;
      type?: string | null;
    } | null;
  } | null;
  topics?: Array<{ display_name?: string }>;
  ids?: {
    openalex?: string;
    doi?: string;
  };
}

interface OpenAlexWorksResponse {
  meta?: { count?: number };
  results?: OpenAlexWork[];
}

interface OpenAlexInstitutionResult {
  id: string;
  ror?: string | null;
  display_name: string;
  country_code?: string | null;
  type?: string | null;
  homepage_url?: string | null;
  works_count?: number | null;
  cited_by_count?: number | null;
  topics?: Array<{ display_name?: string }>;
}

function reconstructAbstract(invertedIndex: Record<string, number[]> | null | undefined): string | null {
  if (!invertedIndex) return null;
  const words: string[] = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      if (typeof pos === 'number' && pos >= 0 && pos < 5000) {
        words[pos] = word;
      }
    }
  }
  const joined = words.filter(Boolean).join(' ').trim();
  return joined || null;
}

function mapPublicationType(work: OpenAlexWork): { type: PublicationType; isPeerReviewed: boolean } {
  const sourceType = work.primary_location?.source?.type?.toLowerCase();
  const workType = work.type?.toLowerCase();

  if (workType === 'preprint' || sourceType === 'repository') {
    return { type: 'preprint', isPeerReviewed: false };
  }
  if (sourceType === 'conference' || workType === 'proceedings-article') {
    return { type: 'conference-paper', isPeerReviewed: true };
  }
  if (sourceType === 'journal' || workType === 'article') {
    return { type: 'journal-article', isPeerReviewed: true };
  }
  if (workType === 'report') {
    return { type: 'technical-report', isPeerReviewed: false };
  }
  return { type: 'journal-article', isPeerReviewed: false };
}

function buildPoliteParam(): string {
  const email = process.env.OPENALEX_POLITE_EMAIL?.trim();
  return email ? `&mailto=${encodeURIComponent(email)}` : '';
}

function normalizeWork(work: OpenAlexWork): ResearchPaper | null {
  if (!work.title) return null;
  const openAlexShortId = work.id.replace('https://openalex.org/', '');
  const cleanDoi = work.doi ? work.doi.replace('https://doi.org/', '') : null;
  const { type, isPeerReviewed } = mapPublicationType(work);

  const authors = (work.authorships ?? [])
    .map((a) => a.author?.display_name)
    .filter((name): name is string => Boolean(name));

  const instSet = new Set<string>();
  for (const a of work.authorships ?? []) {
    for (const inst of a.institutions ?? []) {
      if (inst.display_name) instSet.add(inst.display_name);
    }
  }

  const officialUrl =
    work.primary_location?.landing_page_url ||
    (cleanDoi ? `https://doi.org/${cleanDoi}` : work.id);

  return {
    id: `openalex:${openAlexShortId}`,
    title: work.title,
    authors: authors.slice(0, 20),
    abstract: reconstructAbstract(work.abstract_inverted_index),
    publishedDate: work.publication_date || new Date().toISOString().slice(0, 10),
    updatedDate: work.updated_date ? work.updated_date.slice(0, 10) : null,
    publicationType: type,
    isPeerReviewed,
    venue: work.primary_location?.source?.display_name ?? null,
    categories: (work.topics ?? [])
      .map((t) => t.display_name)
      .filter((n): n is string => Boolean(n))
      .slice(0, 5),
    doi: cleanDoi,
    arxivId: null,
    openAlexId: openAlexShortId,
    citationCount: typeof work.cited_by_count === 'number' ? work.cited_by_count : null,
    institutions: Array.from(instSet).slice(0, 6),
    officialUrl,
    pdfUrl: work.primary_location?.pdf_url ?? null,
    sourceProvider: 'OpenAlex',
    attributionNote: `Scholarly metadata & citation count via OpenAlex (${openAlexShortId}).`,
  };
}

export async function searchOpenAlexPapers(options: {
  query: string;
  sort?: 'relevance' | 'newest' | 'citations';
  dateFrom?: string;
  page: number;
  pageSize: number;
  type?: string;
}): Promise<{ items: ResearchPaper[]; totalResults: number }> {
  const today = new Date().toISOString().slice(0, 10);
  const hasQuery = options.query.trim().length > 0;
  const filters: string[] = [
    hasQuery ? 'primary_topic.field.id:17|13|27|31' : 'primary_topic.subfield.id:1702',
    `to_publication_date:${today}`,
  ];
  if (options.dateFrom) {
    filters.push(`from_publication_date:${options.dateFrom}`);
  }
  if (options.type && options.type !== 'all') {
    if (options.type === 'preprint') filters.push('type:preprint');
    else if (options.type === 'journal-article') filters.push('type:article');
    else if (options.type === 'conference-paper') filters.push('type:article|proceedings-article');
  } else {
    filters.push('type:article|preprint');
  }

  const sortParam =
    options.sort === 'citations'
      ? 'cited_by_count:desc'
      : options.sort === 'newest'
        ? 'publication_date:desc'
        : options.query
          ? 'relevance_score:desc'
          : 'publication_date:desc';

  const searchPart = options.query.trim()
    ? `&search=${encodeURIComponent(options.query.trim())}`
    : '';

  const url =
    `https://api.openalex.org/works?filter=${encodeURIComponent(filters.join(','))}` +
    `${searchPart}&sort=${sortParam}&page=${options.page}&per-page=${options.pageSize}${buildPoliteParam()}`;

  return publicResearchCache.getOrFetch(`openalex:works:${url}`, 5 * 60 * 1000, async () => {
    const response = await safeFetchExternal(url, 'OpenAlex');
    const data = (await response.json()) as OpenAlexWorksResponse;
    const items = (data.results ?? [])
      .map(normalizeWork)
      .filter((item): item is ResearchPaper => item !== null);
    return {
      items,
      totalResults: data.meta?.count ?? items.length,
    };
  });
}

export async function fetchOpenAlexPaperById(openAlexId: string): Promise<ResearchPaper | null> {
  const cleanId = openAlexId.replace(/^openalex:/i, '').replace(/[^a-zA-Z0-9]/g, '');
  if (!cleanId) return null;

  const url = `https://api.openalex.org/works/${encodeURIComponent(cleanId)}?${buildPoliteParam().replace(/^&/, '')}`;
  return publicResearchCache.getOrFetch(`openalex:work:${cleanId}`, 15 * 60 * 1000, async () => {
    const response = await safeFetchExternal(url, 'OpenAlex');
    const work = (await response.json()) as OpenAlexWork;
    return normalizeWork(work);
  });
}

export async function fetchOpenAlexInstitutionStats(
  openAlexIds: string[],
): Promise<Map<string, Partial<ResearchInstitution>>> {
  const cleanIds = openAlexIds.filter((id) => /^I\d+$/.test(id));
  const result = new Map<string, Partial<ResearchInstitution>>();
  if (cleanIds.length === 0) return result;

  const url = `https://api.openalex.org/institutions?filter=openalex:${cleanIds.join('|')}&per-page=25${buildPoliteParam()}`;
  return publicResearchCache.getOrFetch(`openalex:insts:${cleanIds.join(',')}`, 30 * 60 * 1000, async () => {
    const response = await safeFetchExternal(url, 'OpenAlex');
    const data = (await response.json()) as { results?: OpenAlexInstitutionResult[] };
    for (const inst of data.results ?? []) {
      const shortId = inst.id.replace('https://openalex.org/', '');
      result.set(shortId, {
        worksCount: typeof inst.works_count === 'number' ? inst.works_count : null,
        citedByCount: typeof inst.cited_by_count === 'number' ? inst.cited_by_count : null,
        rorId: inst.ror ?? null,
        officialWebsite: inst.homepage_url ?? undefined,
      });
    }
    return result;
  });
}

export async function fetchTopicPaperCount(query: string): Promise<number | null> {
  const url = `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per-page=1${buildPoliteParam()}`;
  try {
    return await publicResearchCache.getOrFetch(`openalex:count:${query}`, 30 * 60 * 1000, async () => {
      const response = await safeFetchExternal(url, 'OpenAlex');
      const data = (await response.json()) as OpenAlexWorksResponse;
      return typeof data.meta?.count === 'number' ? data.meta.count : null;
    });
  } catch {
    return null;
  }
}
