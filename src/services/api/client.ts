import type {
  AIModelRecord,
  AssistantResponse,
  BenchmarkSpec,
  DatasetRecord,
  PaginatedResponse,
  PaperSummaryResult,
  ResearchInstitution,
  ResearchPaper,
  ResearchTopic,
  ScientificDiscovery,
  ServiceStatus,
} from '../../types/research.ts';

const clientCache = new Map<string, { data: unknown; expiresAt: number }>();

async function apiGet<T>(url: string, signal?: AbortSignal, ttlMs = 60_000): Promise<T> {
  const cached = clientCache.get(url);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data as T;
  }

  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || `Request failed with status ${response.status}`);
  }

  const data = (await response.json()) as T;
  clientCache.set(url, { data, expiresAt: Date.now() + ttlMs });
  return data;
}

async function apiPost<T>(url: string, payload: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  const body = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(body.error || `Request failed with status ${response.status}`);
  }
  return body;
}

export const observatoryApi = {
  getHealth(signal?: AbortSignal) {
    return apiGet<ServiceStatus>('/api/health', signal, 30_000);
  },

  getPapers(
    params: {
      q?: string;
      category?: string;
      type?: string;
      sort?: string;
      dateFrom?: string;
      page?: number;
      pageSize?: number;
    },
    signal?: AbortSignal,
  ) {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.category) qs.set('category', params.category);
    if (params.type) qs.set('type', params.type);
    if (params.sort) qs.set('sort', params.sort);
    if (params.dateFrom) qs.set('dateFrom', params.dateFrom);
    if (params.page) qs.set('page', String(params.page));
    if (params.pageSize) qs.set('pageSize', String(params.pageSize));
    return apiGet<PaginatedResponse<ResearchPaper>>(`/api/research/papers?${qs.toString()}`, signal);
  },

  getPaperDetail(id: string, signal?: AbortSignal) {
    return apiGet<{ paper: ResearchPaper; sourceMode?: string }>(
      `/api/research/papers/detail?id=${encodeURIComponent(id)}`,
      signal,
    );
  },

  getModels(
    params: {
      q?: string;
      organization?: string;
      modality?: string;
      task?: string;
      openWeight?: string;
      license?: string;
      page?: number;
      pageSize?: number;
    },
    signal?: AbortSignal,
  ) {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.organization) qs.set('organization', params.organization);
    if (params.modality) qs.set('modality', params.modality);
    if (params.task) qs.set('task', params.task);
    if (params.openWeight) qs.set('openWeight', params.openWeight);
    if (params.license) qs.set('license', params.license);
    if (params.page) qs.set('page', String(params.page));
    if (params.pageSize) qs.set('pageSize', String(params.pageSize));
    return apiGet<PaginatedResponse<AIModelRecord>>(`/api/models?${qs.toString()}`, signal);
  },

  getDatasets(
    params: { q?: string; modality?: string; page?: number; pageSize?: number },
    signal?: AbortSignal,
  ) {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.modality) qs.set('modality', params.modality);
    if (params.page) qs.set('page', String(params.page));
    if (params.pageSize) qs.set('pageSize', String(params.pageSize));
    return apiGet<PaginatedResponse<DatasetRecord>>(`/api/datasets?${qs.toString()}`, signal);
  },

  getBenchmarks(signal?: AbortSignal) {
    return apiGet<{ items: BenchmarkSpec[]; attributionNote: string }>('/api/benchmarks', signal, 300_000);
  },

  getInstitutions(signal?: AbortSignal) {
    return apiGet<{ items: ResearchInstitution[]; sourceMode: string; providers: string[] }>(
      '/api/institutions',
      signal,
      120_000,
    );
  },

  getTopics(signal?: AbortSignal) {
    return apiGet<{ items: ResearchTopic[] }>('/api/topics', signal, 120_000);
  },

  getTopicDetail(slug: string, signal?: AbortSignal) {
    return apiGet<{
      topic: ResearchTopic;
      relatedPapers: ResearchPaper[];
      relatedModels: AIModelRecord[];
      relatedInstitutions: ResearchInstitution[];
    }>(`/api/topics/${encodeURIComponent(slug)}`, signal, 120_000);
  },

  getDiscoveries(
    params: { category?: string; classification?: string; page?: number; pageSize?: number },
    signal?: AbortSignal,
  ) {
    const qs = new URLSearchParams();
    if (params.category) qs.set('category', params.category);
    if (params.classification) qs.set('classification', params.classification);
    if (params.page) qs.set('page', String(params.page));
    if (params.pageSize) qs.set('pageSize', String(params.pageSize));
    return apiGet<PaginatedResponse<ScientificDiscovery>>(`/api/discoveries?${qs.toString()}`, signal);
  },

  globalSearch(q: string, scope = 'all', signal?: AbortSignal) {
    return apiGet<{
      query: string;
      papers: ResearchPaper[];
      models: AIModelRecord[];
      datasets: DatasetRecord[];
      institutions: ResearchInstitution[];
      discoveries: ScientificDiscovery[];
      topics: ResearchTopic[];
    }>(`/api/search?q=${encodeURIComponent(q)}&scope=${encodeURIComponent(scope)}`, signal, 30_000);
  },

  summarizePaper(
    payload: {
      title: string;
      abstract: string;
      authors: string[];
      officialUrl: string;
      publishedDate: string;
      venue: string | null;
    },
    signal?: AbortSignal,
  ) {
    return apiPost<{ summary: PaperSummaryResult }>('/api/ai/summarize', payload, signal);
  },

  askResearchAssistant(
    payload: {
      question: string;
      contextItems: Array<{ title: string; provider: string; url: string; excerpt: string }>;
    },
    signal?: AbortSignal,
  ) {
    return apiPost<AssistantResponse>('/api/ai/assistant', payload, signal);
  },
};
