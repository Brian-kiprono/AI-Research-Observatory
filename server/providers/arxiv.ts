import { publicResearchCache } from '../cache.ts';
import { safeFetchExternal } from '../http.ts';
import type { ResearchPaper } from '../../src/types/research.ts';

function extractTag(xml: string, tagName: string): string {
  const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)</${tagName}>`, 'i');
  const match = xml.match(regex);
  return match ? decodeXmlEntities(match[1].trim()) : '';
}

function extractAllTags(xml: string, tagName: string): string[] {
  const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)</${tagName}>`, 'gi');
  const results: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(xml)) !== null) {
    results.push(decodeXmlEntities(match[1].trim()));
  }
  return results;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeArxivId(rawUrl: string): string {
  const match = rawUrl.match(/arxiv\.org\/abs\/([^?\s]+)/i);
  if (match) {
    return match[1].replace(/v\d+$/, '');
  }
  return rawUrl.replace(/^.*\/([^/]+)$/, '$1').replace(/v\d+$/, '');
}

const ARXIV_CATEGORY_QUERY_MAP: Record<string, string> = {
  all: '(cat:cs.AI OR cat:cs.LG OR cat:cs.CL OR cat:cs.CV OR cat:cs.RO OR cat:q-bio.QM)',
  'cs.AI': 'cat:cs.AI',
  'cs.LG': 'cat:cs.LG',
  'cs.CL': 'cat:cs.CL',
  'cs.CV': 'cat:cs.CV',
  'cs.RO': 'cat:cs.RO',
  'q-bio': 'cat:q-bio.QM',
};

export interface ArxivSearchOptions {
  query: string;
  category?: string;
  page: number;
  pageSize: number;
  sortBy?: 'relevance' | 'submittedDate';
}

export async function searchArxivPapers(options: ArxivSearchOptions): Promise<{
  items: ResearchPaper[];
  totalResults: number;
}> {
  const start = (options.page - 1) * options.pageSize;
  const catFilter = ARXIV_CATEGORY_QUERY_MAP[options.category ?? 'all'] ?? ARXIV_CATEGORY_QUERY_MAP.all;
  const trimmedQ = options.query.trim();
  const searchQuery = trimmedQ
    ? `all:${trimmedQ.replace(/["<>]/g, '')} AND ${catFilter}`
    : catFilter;

  const sortBy = options.sortBy === 'relevance' ? 'relevance' : 'submittedDate';
  const url =
    `https://export.arxiv.org/api/query?search_query=${encodeURIComponent(searchQuery)}` +
    `&start=${start}&max_results=${options.pageSize}&sortBy=${sortBy}&sortOrder=descending`;

  const cacheKey = `arxiv:${url}`;
  return publicResearchCache.getOrFetch(cacheKey, 5 * 60 * 1000, async () => {
    const response = await safeFetchExternal(url, 'arXiv');
    const xml = await response.text();

    const totalMatch = xml.match(/<opensearch:totalResults[^>]*>(\d+)<\/opensearch:totalResults>/i);
    const totalResults = totalMatch ? Number.parseInt(totalMatch[1], 10) : 0;

    const entryMatches = xml.match(/<entry>[\s\S]*?<\/entry>/gi) ?? [];
    const items: ResearchPaper[] = [];

    for (const entryXml of entryMatches) {
      const idUrl = extractTag(entryXml, 'id');
      const arxivId = normalizeArxivId(idUrl);
      const title = extractTag(entryXml, 'title');
      if (!title || !arxivId) continue;

      const summary = extractTag(entryXml, 'summary');
      const publishedRaw = extractTag(entryXml, 'published');
      const updatedRaw = extractTag(entryXml, 'updated');
      const publishedDate = publishedRaw ? publishedRaw.slice(0, 10) : new Date().toISOString().slice(0, 10);
      const updatedDate = updatedRaw ? updatedRaw.slice(0, 10) : null;

      const authorBlocks = entryXml.match(/<author>[\s\S]*?<\/author>/gi) ?? [];
      const authors = authorBlocks
        .map((block) => extractTag(block, 'name'))
        .filter((name) => name.length > 0);

      const categories: string[] = [];
      const catRegex = /<category[^>]*term="([^"]+)"/gi;
      let catMatch: RegExpExecArray | null;
      while ((catMatch = catRegex.exec(entryXml)) !== null) {
        if (!categories.includes(catMatch[1])) {
          categories.push(catMatch[1]);
        }
      }

      const doiRaw = extractAllTags(entryXml, 'arxiv:doi')[0] ?? null;

      items.push({
        id: `arxiv:${arxivId}`,
        title,
        authors,
        abstract: summary || null,
        publishedDate,
        updatedDate,
        publicationType: 'preprint',
        isPeerReviewed: false,
        venue: 'arXiv Preprint',
        categories: categories.slice(0, 6),
        doi: doiRaw,
        arxivId,
        openAlexId: null,
        citationCount: null,
        institutions: [],
        officialUrl: `https://arxiv.org/abs/${arxivId}`,
        pdfUrl: `https://arxiv.org/pdf/${arxivId}`,
        sourceProvider: 'arXiv',
        attributionNote: 'Live metadata from arXiv Atom API. Preprint (not peer-reviewed).',
      });
    }

    return { items, totalResults };
  });
}

export async function fetchArxivPaperById(arxivId: string): Promise<ResearchPaper | null> {
  const cleanId = arxivId.replace(/^arxiv:/i, '').replace(/[^a-zA-Z0-9._-]/g, '');
  if (!cleanId) return null;

  const url = `https://export.arxiv.org/api/query?id_list=${encodeURIComponent(cleanId)}`;
  return publicResearchCache.getOrFetch(`arxiv:id:${cleanId}`, 15 * 60 * 1000, async () => {
    const response = await safeFetchExternal(url, 'arXiv');
    const xml = await response.text();
    const entryMatch = xml.match(/<entry>[\s\S]*?<\/entry>/i);
    if (!entryMatch) return null;

    const entryXml = entryMatch[0];
    const title = extractTag(entryXml, 'title');
    if (!title) return null;

    const summary = extractTag(entryXml, 'summary');
    const publishedDate = extractTag(entryXml, 'published').slice(0, 10);
    const updatedDate = extractTag(entryXml, 'updated').slice(0, 10) || null;
    const authorBlocks = entryXml.match(/<author>[\s\S]*?<\/author>/gi) ?? [];
    const authors = authorBlocks.map((b) => extractTag(b, 'name')).filter(Boolean);

    const categories: string[] = [];
    const catRegex = /<category[^>]*term="([^"]+)"/gi;
    let m: RegExpExecArray | null;
    while ((m = catRegex.exec(entryXml)) !== null) {
      if (!categories.includes(m[1])) categories.push(m[1]);
    }
    const doiRaw = extractAllTags(entryXml, 'arxiv:doi')[0] ?? null;

    return {
      id: `arxiv:${cleanId}`,
      title,
      authors,
      abstract: summary || null,
      publishedDate: publishedDate || new Date().toISOString().slice(0, 10),
      updatedDate,
      publicationType: 'preprint',
      isPeerReviewed: false,
      venue: 'arXiv Preprint',
      categories: categories.slice(0, 6),
      doi: doiRaw,
      arxivId: cleanId,
      openAlexId: null,
      citationCount: null,
      institutions: [],
      officialUrl: `https://arxiv.org/abs/${cleanId}`,
      pdfUrl: `https://arxiv.org/pdf/${cleanId}`,
      sourceProvider: 'arXiv',
      attributionNote: 'Live metadata from arXiv Atom API. Preprint (not peer-reviewed).',
    };
  });
}
