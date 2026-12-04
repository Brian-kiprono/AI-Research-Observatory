export type PublicationType =
  | 'preprint'
  | 'journal-article'
  | 'conference-paper'
  | 'technical-report'
  | 'announcement';

export type DataSourceMode = 'live' | 'cached-fallback';

export interface ResearchPaper {
  id: string;
  title: string;
  authors: string[];
  abstract: string | null;
  publishedDate: string;
  updatedDate: string | null;
  publicationType: PublicationType;
  isPeerReviewed: boolean;
  venue: string | null;
  categories: string[];
  doi: string | null;
  arxivId: string | null;
  openAlexId: string | null;
  citationCount: number | null;
  institutions: string[];
  officialUrl: string;
  pdfUrl: string | null;
  sourceProvider: 'arXiv' | 'OpenAlex' | 'Crossref';
  attributionNote: string;
}

export interface ModelBenchmarkResult {
  name: string;
  score: string;
  evaluationMethod: string;
  evaluationDate: string;
  sourceUrl: string;
}

export interface AIModelRecord {
  id: string;
  name: string;
  organization: string;
  family: string;
  releaseDate: string | null;
  description: string;
  modalities: string[];
  tasks: string[];
  capabilities: string[];
  contextWindow: string | null;
  parameterCount: string | null;
  openWeight: boolean;
  license: string | null;
  downloads: number | null;
  likes: number | null;
  repositoryUrl: string | null;
  documentationUrl: string;
  paperUrl: string | null;
  benchmarks: ModelBenchmarkResult[];
  sourceProvider: 'Hugging Face Hub' | 'Official Model Documentation';
}

export interface ScientificDiscovery {
  id: string;
  headline: string;
  publishedDate: string;
  category: string;
  editorialClassification:
    | 'Peer-Reviewed Study'
    | 'Verified Preprint'
    | 'Institutional Technical Report';
  institution: string;
  sourceName: string;
  summary: string;
  researchers: string[];
  topics: string[];
  originalUrl: string;
  supportingPaperId: string | null;
  citationCount: number | null;
}

export interface ResearchInstitution {
  id: string;
  name: string;
  shortName: string;
  type: 'Academic Laboratory' | 'Corporate Research Lab' | 'Non-Profit Institute';
  country: string;
  rorId: string | null;
  openAlexId: string | null;
  focusAreas: string[];
  description: string;
  officialWebsite: string;
  worksCount: number | null;
  citedByCount: number | null;
  notableModels: string[];
  sourceProvider: 'OpenAlex' | 'Verified Institutional Directory';
}

export interface DatasetRecord {
  id: string;
  name: string;
  creator: string;
  description: string;
  sizeLabel: string | null;
  modalities: string[];
  tasks: string[];
  license: string | null;
  downloads: number | null;
  repositoryUrl: string;
  documentationUrl: string | null;
  associatedPaperUrl: string | null;
  sourceProvider: 'Hugging Face Datasets' | 'Official Repository';
}

export interface BenchmarkScoreEntry {
  modelName: string;
  organization: string;
  score: string;
  setting: string;
  sourceUrl: string;
}

export interface BenchmarkSpec {
  id: string;
  name: string;
  domain: string;
  methodology: string;
  sourceName: string;
  sourceUrl: string;
  evaluationDate: string;
  limitations: string;
  reportedScores: BenchmarkScoreEntry[];
}

export interface TopicTerminologyItem {
  term: string;
  definition: string;
}

export interface ResearchTopic {
  id: string;
  slug: string;
  name: string;
  openAlexQuery: string;
  overview: string;
  keyConcepts: string[];
  terminology: TopicTerminologyItem[];
  relatedModelIds: string[];
  relatedInstitutionIds: string[];
  recentPaperCount: number | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalEstimated: number;
  sourceMode: DataSourceMode;
  providers: string[];
  notice?: string;
}

export interface PaperSummaryResult {
  shortSummary: string;
  detailedSummary: string;
  keyContributions: string[];
  methodology: string;
  mainFindings: string[];
  limitations: string[];
  futureDirections: string[];
  explicitlyStatedVsInterpretationNote: string;
  sourceCitations: Array<{ label: string; url: string }>;
}

export interface AssistantResponse {
  answer: string;
  evidenceSufficient: boolean;
  citations: Array<{ title: string; provider: string; url: string }>;
}

export interface ServiceStatus {
  aiConfigured: boolean;
  providers: {
    arxiv: boolean;
    openAlex: boolean;
    crossref: boolean;
    huggingFace: boolean;
  };
}
