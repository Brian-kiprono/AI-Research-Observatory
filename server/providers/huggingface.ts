import { publicResearchCache } from '../cache.ts';
import { safeFetchExternal } from '../http.ts';
import type { AIModelRecord, DatasetRecord } from '../../src/types/research.ts';

interface HfModelApiItem {
  id: string;
  author?: string;
  downloads?: number;
  likes?: number;
  pipeline_tag?: string;
  tags?: string[];
  createdAt?: string;
  lastModified?: string;
}

interface HfDatasetApiItem {
  id: string;
  author?: string;
  downloads?: number;
  likes?: number;
  description?: string;
  tags?: string[];
}

function buildHfHeaders(): Record<string, string> {
  const token = process.env.HUGGINGFACE_TOKEN?.trim();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function inferModalitiesFromTags(pipelineTag?: string, tags: string[] = []): string[] {
  const set = new Set<string>();
  const p = (pipelineTag ?? '').toLowerCase();
  if (p.includes('text') || p.includes('translation') || p.includes('summarization') || p.includes('question')) {
    set.add('Text');
  }
  if (p.includes('image') || p.includes('vision') || p.includes('object-detection') || tags.includes('vision')) {
    set.add('Image');
  }
  if (p.includes('audio') || p.includes('speech') || tags.includes('audio')) {
    set.add('Audio');
  }
  if (p.includes('video')) {
    set.add('Video');
  }
  if (tags.includes('multimodal') || p.includes('image-text')) {
    set.add('Multimodal');
  }
  if (set.size === 0) set.add('Text');
  return Array.from(set);
}

function extractLicense(tags: string[] = []): string | null {
  const licenseTag = tags.find((t) => t.startsWith('license:'));
  return licenseTag ? licenseTag.replace('license:', '').toUpperCase() : null;
}

export async function fetchHuggingFaceModels(options: {
  query: string;
  limit?: number;
}): Promise<AIModelRecord[]> {
  const params = new URLSearchParams({
    sort: 'downloads',
    direction: '-1',
    limit: String(options.limit ?? 18),
  });
  if (options.query.trim()) {
    params.set('search', options.query.trim());
  } else {
    params.set('filter', 'text-generation');
  }

  const url = `https://huggingface.co/api/models?${params.toString()}`;
  return publicResearchCache.getOrFetch(`hf:models:${url}`, 10 * 60 * 1000, async () => {
    const response = await safeFetchExternal(url, 'Hugging Face Hub', {
      headers: buildHfHeaders(),
    });
    const raw = (await response.json()) as HfModelApiItem[];
    return raw
      .filter((m) => Boolean(m.id))
      .map((m) => {
        const [owner, ...rest] = m.id.split('/');
        const shortName = rest.join('/') || m.id;
        const tags = m.tags ?? [];
        const arxivTag = tags.find((t) => t.startsWith('arxiv:'));
        return {
          id: `huggingface:${m.id}`,
          name: shortName,
          organization: m.author || owner || 'Community',
          family: m.pipeline_tag || 'Foundation / Open Model',
          releaseDate: m.createdAt ? m.createdAt.slice(0, 10) : null,
          description: `Open-weight repository ${m.id} hosted on Hugging Face Hub${m.pipeline_tag ? ` for ${m.pipeline_tag}` : ''}.`,
          modalities: inferModalitiesFromTags(m.pipeline_tag, tags),
          tasks: m.pipeline_tag ? [m.pipeline_tag] : ['General ML'],
          capabilities: tags
            .filter((t) => !t.startsWith('license:') && !t.startsWith('arxiv:') && t.length < 28)
            .slice(0, 5),
          contextWindow: null,
          parameterCount: null,
          openWeight: true,
          license: extractLicense(tags),
          downloads: typeof m.downloads === 'number' ? m.downloads : null,
          likes: typeof m.likes === 'number' ? m.likes : null,
          repositoryUrl: `https://huggingface.co/${m.id}`,
          documentationUrl: `https://huggingface.co/${m.id}`,
          paperUrl: arxivTag ? `https://arxiv.org/abs/${arxivTag.replace('arxiv:', '')}` : null,
          benchmarks: [],
          sourceProvider: 'Hugging Face Hub',
        };
      });
  });
}

export async function fetchHuggingFaceDatasets(options: {
  query: string;
  limit?: number;
}): Promise<DatasetRecord[]> {
  const params = new URLSearchParams({
    sort: 'downloads',
    direction: '-1',
    limit: String(options.limit ?? 16),
  });
  if (options.query.trim()) {
    params.set('search', options.query.trim());
  }

  const url = `https://huggingface.co/api/datasets?${params.toString()}`;
  return publicResearchCache.getOrFetch(`hf:datasets:${url}`, 10 * 60 * 1000, async () => {
    const response = await safeFetchExternal(url, 'Hugging Face Datasets', {
      headers: buildHfHeaders(),
    });
    const raw = (await response.json()) as HfDatasetApiItem[];
    return raw
      .filter((d) => Boolean(d.id))
      .map((d) => {
        const [owner, ...rest] = d.id.split('/');
        const tags = d.tags ?? [];
        const taskTags = tags
          .filter((t) => t.startsWith('task_categories:'))
          .map((t) => t.replace('task_categories:', ''));
        const modalityTags = tags
          .filter((t) => t.startsWith('modality:'))
          .map((t) => t.replace('modality:', ''));

        return {
          id: `huggingface:${d.id}`,
          name: rest.join('/') || d.id,
          creator: d.author || owner || 'Hugging Face Community',
          description:
            d.description?.trim().slice(0, 380) ||
            `Public dataset repository ${d.id} indexed on Hugging Face Datasets.`,
          sizeLabel: null,
          modalities: modalityTags.length > 0 ? modalityTags : ['Text'],
          tasks: taskTags.length > 0 ? taskTags : ['Machine Learning'],
          license: extractLicense(tags),
          downloads: typeof d.downloads === 'number' ? d.downloads : null,
          repositoryUrl: `https://huggingface.co/datasets/${d.id}`,
          documentationUrl: `https://huggingface.co/datasets/${d.id}`,
          associatedPaperUrl: null,
          sourceProvider: 'Hugging Face Datasets',
        };
      });
  });
}
