import express from 'express';
import {
  aiAssistantRequestSchema,
  aiSummarizeRequestSchema,
  datasetQuerySchema,
  discoveryQuerySchema,
  globalSearchQuerySchema,
  modelQuerySchema,
  paperSearchQuerySchema,
} from '../src/schemas/research.ts';
import type {
  AIModelRecord,
  DatasetRecord,
  PaginatedResponse,
  ResearchInstitution,
  ResearchPaper,
  ScientificDiscovery,
} from '../src/types/research.ts';
import { createRateLimiter } from './http.ts';
import { fetchArxivPaperById, searchArxivPapers } from './providers/arxiv.ts';
import { fetchCrossrefByDoi } from './providers/crossref.ts';
import { fetchHuggingFaceDatasets, fetchHuggingFaceModels } from './providers/huggingface.ts';
import {
  fetchOpenAlexInstitutionStats,
  fetchOpenAlexPaperById,
  fetchTopicPaperCount,
  searchOpenAlexPapers,
} from './providers/openalex.ts';
import {
  RESEARCH_TOPICS,
  VERIFIED_BENCHMARKS,
  VERIFIED_DATASETS,
  VERIFIED_DISCOVERIES,
  VERIFIED_INSTITUTIONS,
  VERIFIED_MODEL_CATALOG,
  VERIFIED_REFERENCE_PAPERS,
} from './referenceCatalog.ts';
import {
  isGeminiConfigured,
  runGroundedResearchAssistant,
  summarizeResearchPaper,
} from './services/aiService.ts';

export function createApiRouter(): express.Router {
  const router = express.Router();
  const standardLimiter = createRateLimiter(90, 60_000);
  const aiLimiter = createRateLimiter(15, 60_000);

  router.use(standardLimiter);

  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      aiConfigured: isGeminiConfigured(),
      providers: {
        arxiv: true,
        openAlex: true,
        crossref: true,
        huggingFace: true,
      },
    });
  });

  router.get('/research/papers', async (req, res) => {
    const parsed = paperSearchQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid paper search parameters.', details: parsed.error.flatten() });
      return;
    }

    const { q, category, type, sort, dateFrom, page, pageSize } = parsed.data;
    const providersUsed: string[] = [];
    const combined: ResearchPaper[] = [];
    let totalEstimated = 0;

    const wantArxiv = type === 'all' || type === 'preprint';
    const wantOpenAlex = type === 'all' || type !== 'preprint' || sort === 'citations';

    const tasks: Promise<void>[] = [];

    if (wantArxiv) {
      tasks.push(
        searchArxivPapers({
          query: q,
          category,
          page,
          pageSize: wantOpenAlex ? Math.ceil(pageSize / 2) : pageSize,
          sortBy: sort === 'relevance' ? 'relevance' : 'submittedDate',
        })
          .then((result) => {
            providersUsed.push('arXiv');
            combined.push(...result.items);
            totalEstimated += result.totalResults;
          })
          .catch(() => {
            // Handled cleanly below if both fail
          }),
      );
    }

    if (wantOpenAlex) {
      tasks.push(
        searchOpenAlexPapers({
          query: q,
          sort,
          dateFrom,
          page,
          pageSize: wantArxiv ? Math.floor(pageSize / 2) : pageSize,
          type,
        })
          .then((result) => {
            providersUsed.push('OpenAlex');
            combined.push(...result.items);
            totalEstimated += result.totalResults;
          })
          .catch(() => {
            // Handled cleanly below if both fail
          }),
      );
    }

    await Promise.all(tasks);

    // Deduplicate by normalized lowercase title
    const seenTitles = new Set<string>();
    const deduped = combined.filter((paper) => {
      const key = paper.title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 80);
      if (seenTitles.has(key)) return false;
      seenTitles.add(key);
      return true;
    });

    if (deduped.length === 0 && providersUsed.length === 0) {
      // Honest cached fallback when upstream APIs are offline/rate-limited
      const qLower = q.toLowerCase();
      const filteredFallback = VERIFIED_REFERENCE_PAPERS.filter((p) => {
        if (type !== 'all' && p.publicationType !== type) return false;
        if (!qLower) return true;
        return (
          p.title.toLowerCase().includes(qLower) ||
          (p.abstract ?? '').toLowerCase().includes(qLower) ||
          p.authors.some((a) => a.toLowerCase().includes(qLower)) ||
          p.institutions.some((i) => i.toLowerCase().includes(qLower))
        );
      });

      const payload: PaginatedResponse<ResearchPaper> = {
        items: filteredFallback.slice(0, pageSize),
        page,
        pageSize,
        totalEstimated: filteredFallback.length,
        sourceMode: 'cached-fallback',
        providers: ['Verified Reference Snapshot'],
        notice:
          'Live external APIs (arXiv / OpenAlex) could not be reached. Displaying verified reference publications.',
      };
      res.json(payload);
      return;
    }

    const sorted = [...deduped].sort((a, b) => {
      if (sort === 'citations') {
        return (b.citationCount ?? -1) - (a.citationCount ?? -1);
      }
      if (sort === 'newest') {
        return b.publishedDate.localeCompare(a.publishedDate);
      }
      return 0;
    });

    const payload: PaginatedResponse<ResearchPaper> = {
      items: sorted.slice(0, pageSize),
      page,
      pageSize,
      totalEstimated: Math.max(totalEstimated, sorted.length),
      sourceMode: 'live',
      providers: providersUsed,
    };
    res.json(payload);
  });

  router.get('/research/papers/detail', async (req, res) => {
    const rawId = typeof req.query.id === 'string' ? req.query.id.trim() : '';
    if (!rawId || rawId.length > 200) {
      res.status(400).json({ error: 'A valid paper id is required.' });
      return;
    }

    try {
      let paper: ResearchPaper | null = null;
      if (rawId.startsWith('arxiv:')) {
        paper = await fetchArxivPaperById(rawId);
      } else if (rawId.startsWith('openalex:')) {
        paper = await fetchOpenAlexPaperById(rawId);
      } else if (rawId.startsWith('doi:')) {
        paper = await fetchCrossrefByDoi(rawId);
      }

      if (!paper) {
        paper = VERIFIED_REFERENCE_PAPERS.find((p) => p.id === rawId) ?? null;
      }

      if (!paper) {
        res.status(404).json({ error: 'Research publication not found.' });
        return;
      }

      res.json({ paper });
    } catch {
      const fallback = VERIFIED_REFERENCE_PAPERS.find((p) => p.id === rawId) ?? null;
      if (fallback) {
        res.json({ paper: fallback, sourceMode: 'cached-fallback' });
        return;
      }
      res.status(502).json({ error: 'Unable to retrieve publication metadata from upstream provider.' });
    }
  });

  router.get('/models', async (req, res) => {
    const parsed = modelQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid model query parameters.' });
      return;
    }

    const { q, organization, modality, task, openWeight, license, page, pageSize } = parsed.data;
    let liveModels: AIModelRecord[] = [];
    let sourceMode: 'live' | 'cached-fallback' = 'live';
    const providers = ['Official Model Documentation'];

    try {
      liveModels = await fetchHuggingFaceModels({ query: q, limit: 24 });
      if (liveModels.length > 0) {
        providers.push('Hugging Face Hub');
      }
    } catch {
      sourceMode = 'cached-fallback';
    }

    // Merge verified catalog + live HF models (preferring curated catalog entries on matching IDs)
    const catalogIds = new Set(VERIFIED_MODEL_CATALOG.map((m) => m.id));
    const merged = [
      ...VERIFIED_MODEL_CATALOG,
      ...liveModels.filter((m) => !catalogIds.has(m.id)),
    ];

    const qLower = q.toLowerCase();
    const filtered = merged.filter((m) => {
      if (organization !== 'all' && m.organization.toLowerCase() !== organization.toLowerCase()) {
        return false;
      }
      if (
        modality !== 'all' &&
        !m.modalities.some((mod) => mod.toLowerCase() === modality.toLowerCase())
      ) {
        return false;
      }
      if (task !== 'all' && !m.tasks.some((t) => t.toLowerCase().includes(task.toLowerCase()))) {
        return false;
      }
      if (openWeight === 'open' && !m.openWeight) return false;
      if (openWeight === 'proprietary' && m.openWeight) return false;
      if (
        license !== 'all' &&
        !(m.license ?? '').toLowerCase().includes(license.toLowerCase())
      ) {
        return false;
      }
      if (qLower) {
        return (
          m.name.toLowerCase().includes(qLower) ||
          m.organization.toLowerCase().includes(qLower) ||
          m.family.toLowerCase().includes(qLower) ||
          m.description.toLowerCase().includes(qLower)
        );
      }
      return true;
    });

    const start = (page - 1) * pageSize;
    const payload: PaginatedResponse<AIModelRecord> = {
      items: filtered.slice(start, start + pageSize),
      page,
      pageSize,
      totalEstimated: filtered.length,
      sourceMode,
      providers,
      notice:
        sourceMode === 'cached-fallback'
          ? 'Hugging Face Hub live API is temporarily unreachable. Showing verified official model documentation catalog.'
          : undefined,
    };
    res.json(payload);
  });

  router.get('/datasets', async (req, res) => {
    const parsed = datasetQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid dataset query parameters.' });
      return;
    }

    const { q, modality, page, pageSize } = parsed.data;
    let liveDatasets: DatasetRecord[] = [];
    let sourceMode: 'live' | 'cached-fallback' = 'live';
    const providers = ['Official Repository'];

    try {
      liveDatasets = await fetchHuggingFaceDatasets({ query: q, limit: 20 });
      if (liveDatasets.length > 0) providers.push('Hugging Face Datasets');
    } catch {
      sourceMode = 'cached-fallback';
    }

    const knownIds = new Set(VERIFIED_DATASETS.map((d) => d.id));
    const merged = [
      ...VERIFIED_DATASETS,
      ...liveDatasets.filter((d) => !knownIds.has(d.id)),
    ];

    const qLower = q.toLowerCase();
    const filtered = merged.filter((d) => {
      if (
        modality !== 'all' &&
        !d.modalities.some((m) => m.toLowerCase() === modality.toLowerCase())
      ) {
        return false;
      }
      if (qLower) {
        return (
          d.name.toLowerCase().includes(qLower) ||
          d.creator.toLowerCase().includes(qLower) ||
          d.description.toLowerCase().includes(qLower)
        );
      }
      return true;
    });

    const start = (page - 1) * pageSize;
    const payload: PaginatedResponse<DatasetRecord> = {
      items: filtered.slice(start, start + pageSize),
      page,
      pageSize,
      totalEstimated: filtered.length,
      sourceMode,
      providers,
    };
    res.json(payload);
  });

  router.get('/benchmarks', (_req, res) => {
    res.json({
      items: VERIFIED_BENCHMARKS,
      attributionNote:
        'Benchmark methodologies and scores are compiled strictly from official technical reports and benchmark repositories. Scores across distinct evaluation harnesses are not directly interchangeable.',
    });
  });

  router.get('/institutions', async (_req, res) => {
    const openAlexIds = VERIFIED_INSTITUTIONS.map((i) => i.openAlexId).filter(
      (id): id is string => Boolean(id),
    );
    let statsMap = new Map<string, Partial<ResearchInstitution>>();
    let sourceMode: 'live' | 'cached-fallback' = 'live';

    try {
      statsMap = await fetchOpenAlexInstitutionStats(openAlexIds);
    } catch {
      sourceMode = 'cached-fallback';
    }

    const enriched = VERIFIED_INSTITUTIONS.map((inst) => {
      const liveStats = inst.openAlexId ? statsMap.get(inst.openAlexId) : undefined;
      return {
        ...inst,
        worksCount: liveStats?.worksCount ?? inst.worksCount,
        citedByCount: liveStats?.citedByCount ?? inst.citedByCount,
        rorId: liveStats?.rorId ?? inst.rorId,
        sourceProvider: liveStats ? ('OpenAlex' as const) : inst.sourceProvider,
      };
    });

    res.json({
      items: enriched,
      sourceMode,
      providers: sourceMode === 'live' ? ['OpenAlex', 'Verified Institutional Directory'] : ['Verified Institutional Directory'],
    });
  });

  router.get('/topics', async (_req, res) => {
    const enriched = await Promise.all(
      RESEARCH_TOPICS.map(async (topic) => {
        const count = await fetchTopicPaperCount(topic.openAlexQuery);
        return {
          ...topic,
          recentPaperCount: count,
        };
      }),
    );
    res.json({ items: enriched });
  });

  router.get('/topics/:slug', async (req, res) => {
    const slug = req.params.slug.replace(/[^a-z0-9-]/gi, '').toLowerCase();
    const topic = RESEARCH_TOPICS.find((t) => t.slug === slug);
    if (!topic) {
      res.status(404).json({ error: 'Research topic not found.' });
      return;
    }

    let relatedPapers: ResearchPaper[] = [];
    try {
      const oa = await searchOpenAlexPapers({
        query: topic.openAlexQuery,
        sort: 'citations',
        page: 1,
        pageSize: 6,
      });
      relatedPapers = oa.items;
    } catch {
      relatedPapers = VERIFIED_REFERENCE_PAPERS.slice(0, 3);
    }

    const relatedModels = VERIFIED_MODEL_CATALOG.filter((m) => topic.relatedModelIds.includes(m.id));
    const relatedInstitutions = VERIFIED_INSTITUTIONS.filter((i) =>
      topic.relatedInstitutionIds.includes(i.id),
    );
    const count = await fetchTopicPaperCount(topic.openAlexQuery);

    res.json({
      topic: { ...topic, recentPaperCount: count },
      relatedPapers,
      relatedModels,
      relatedInstitutions,
    });
  });

  router.get('/discoveries', async (req, res) => {
    const parsed = discoveryQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid discovery query parameters.' });
      return;
    }

    const { category, classification, page, pageSize } = parsed.data;
    let liveDiscoveries: ScientificDiscovery[] = [];
    let sourceMode: 'live' | 'cached-fallback' = 'live';

    try {
      const domainQuery =
        category !== 'all'
          ? category
          : 'artificial intelligence scientific discovery protein physics climate';
      const oa = await searchOpenAlexPapers({
        query: domainQuery,
        sort: 'citations',
        dateFrom: '2024-01-01',
        page: 1,
        pageSize: 8,
      });

      liveDiscoveries = oa.items
        .filter((p) => Boolean(p.abstract))
        .map((p) => ({
          id: `disc:${p.id}`,
          headline: p.title,
          publishedDate: p.publishedDate,
          category: p.categories[0] || (category !== 'all' ? category : 'Artificial Intelligence'),
          editorialClassification: p.isPeerReviewed
            ? ('Peer-Reviewed Study' as const)
            : ('Verified Preprint' as const),
          institution: p.institutions[0] || p.venue || 'Research Consortium',
          sourceName: p.venue || p.sourceProvider,
          summary: (p.abstract ?? '').slice(0, 340) + ((p.abstract?.length ?? 0) > 340 ? '…' : ''),
          researchers: p.authors.slice(0, 5),
          topics: p.categories.slice(0, 3),
          originalUrl: p.officialUrl,
          supportingPaperId: p.id,
          citationCount: p.citationCount,
        }));
    } catch {
      sourceMode = 'cached-fallback';
    }

    const combined = [...VERIFIED_DISCOVERIES, ...liveDiscoveries].filter((d) => {
      if (
        category !== 'all' &&
        !d.category.toLowerCase().includes(category.toLowerCase()) &&
        !d.topics.some((t) => t.toLowerCase().includes(category.toLowerCase()))
      ) {
        return false;
      }
      if (
        classification !== 'all' &&
        d.editorialClassification.toLowerCase() !== classification.toLowerCase()
      ) {
        return false;
      }
      return true;
    });

    const start = (page - 1) * pageSize;
    const payload: PaginatedResponse<ScientificDiscovery> = {
      items: combined.slice(start, start + pageSize),
      page,
      pageSize,
      totalEstimated: combined.length,
      sourceMode,
      providers: sourceMode === 'live' ? ['OpenAlex', 'Peer-Reviewed Journal Records'] : ['Peer-Reviewed Journal Records'],
    };
    res.json(payload);
  });

  router.get('/search', async (req, res) => {
    const parsed = globalSearchQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Search query must be between 1 and 200 characters.' });
      return;
    }

    const { q, scope } = parsed.data;
    const qLower = q.toLowerCase();

    let papers: ResearchPaper[] = [];
    let models: AIModelRecord[] = [];
    let datasets: DatasetRecord[] = [];

    const tasks: Promise<void>[] = [];
    if (scope === 'all' || scope === 'papers') {
      tasks.push(
        Promise.allSettled([
          searchArxivPapers({ query: q, page: 1, pageSize: 4, sortBy: 'relevance' }),
          searchOpenAlexPapers({ query: q, page: 1, pageSize: 4, sort: 'relevance' }),
        ]).then((results) => {
          for (const r of results) {
            if (r.status === 'fulfilled') papers.push(...r.value.items);
          }
          if (papers.length === 0) {
            papers = VERIFIED_REFERENCE_PAPERS.filter(
              (p) =>
                p.title.toLowerCase().includes(qLower) ||
                (p.abstract ?? '').toLowerCase().includes(qLower),
            );
          }
        }),
      );
    }

    if (scope === 'all' || scope === 'models') {
      tasks.push(
        fetchHuggingFaceModels({ query: q, limit: 6 })
          .catch(() => [])
          .then((hfModels) => {
            const catalogMatches = VERIFIED_MODEL_CATALOG.filter(
              (m) =>
                m.name.toLowerCase().includes(qLower) ||
                m.organization.toLowerCase().includes(qLower) ||
                m.description.toLowerCase().includes(qLower),
            );
            models = [...catalogMatches, ...hfModels].slice(0, 8);
          }),
      );
    }

    if (scope === 'all' || scope === 'datasets') {
      tasks.push(
        fetchHuggingFaceDatasets({ query: q, limit: 6 })
          .catch(() => [])
          .then((hfDatasets) => {
            const catalogMatches = VERIFIED_DATASETS.filter(
              (d) =>
                d.name.toLowerCase().includes(qLower) ||
                d.description.toLowerCase().includes(qLower),
            );
            datasets = [...catalogMatches, ...hfDatasets].slice(0, 6);
          }),
      );
    }

    await Promise.all(tasks);

    const institutions =
      scope === 'all' || scope === 'institutions'
        ? VERIFIED_INSTITUTIONS.filter(
            (i) =>
              i.name.toLowerCase().includes(qLower) ||
              i.focusAreas.some((f) => f.toLowerCase().includes(qLower)),
          )
        : [];

    const discoveries =
      scope === 'all' || scope === 'discoveries'
        ? VERIFIED_DISCOVERIES.filter(
            (d) =>
              d.headline.toLowerCase().includes(qLower) ||
              d.summary.toLowerCase().includes(qLower) ||
              d.institution.toLowerCase().includes(qLower),
          )
        : [];

    const topics =
      scope === 'all' || scope === 'topics'
        ? RESEARCH_TOPICS.filter(
            (t) =>
              t.name.toLowerCase().includes(qLower) ||
              t.overview.toLowerCase().includes(qLower) ||
              t.keyConcepts.some((k) => k.toLowerCase().includes(qLower)),
          )
        : [];

    res.json({
      query: q,
      papers: papers.slice(0, 8),
      models,
      datasets,
      institutions,
      discoveries,
      topics,
    });
  });

  router.post('/ai/summarize', aiLimiter, async (req, res) => {
    const parsed = aiSummarizeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid summarization payload.' });
      return;
    }

    if (!isGeminiConfigured()) {
      res.status(503).json({
        error:
          'Server-side AI synthesis is awaiting GEMINI_API_KEY configuration. Core paper metadata and abstracts remain fully available.',
        code: 'AI_UNCONFIGURED',
      });
      return;
    }

    try {
      const summary = await summarizeResearchPaper(parsed.data);
      res.json({ summary });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'AI summarization failed.';
      res.status(502).json({ error: `AI summarization could not complete: ${message}` });
    }
  });

  router.post('/ai/assistant', aiLimiter, async (req, res) => {
    const parsed = aiAssistantRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid research assistant request.' });
      return;
    }

    if (!isGeminiConfigured()) {
      res.status(503).json({
        error:
          'Research Assistant requires server-side GEMINI_API_KEY configuration in Settings > Secrets. Discovery, search, and workspace tools remain fully operational.',
        code: 'AI_UNCONFIGURED',
      });
      return;
    }

    try {
      const result = await runGroundedResearchAssistant(parsed.data);
      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Assistant request failed.';
      res.status(502).json({ error: `Research assistant error: ${message}` });
    }
  });

  return router;
}
