import { z } from 'zod';

export const paperSearchQuerySchema = z.object({
  q: z.string().trim().max(200).optional().default(''),
  category: z.string().trim().max(80).optional().default('all'),
  type: z
    .enum(['all', 'preprint', 'journal-article', 'conference-paper', 'technical-report'])
    .optional()
    .default('all'),
  sort: z.enum(['relevance', 'newest', 'citations']).optional().default('newest'),
  dateFrom: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal('')),
  page: z.coerce.number().int().min(1).max(50).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(30).optional().default(12),
});

export const modelQuerySchema = z.object({
  q: z.string().trim().max(150).optional().default(''),
  organization: z.string().trim().max(100).optional().default('all'),
  modality: z.string().trim().max(60).optional().default('all'),
  task: z.string().trim().max(80).optional().default('all'),
  openWeight: z.enum(['all', 'open', 'proprietary']).optional().default('all'),
  license: z.string().trim().max(80).optional().default('all'),
  page: z.coerce.number().int().min(1).max(20).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(30).optional().default(12),
});

export const datasetQuerySchema = z.object({
  q: z.string().trim().max(150).optional().default(''),
  modality: z.string().trim().max(60).optional().default('all'),
  page: z.coerce.number().int().min(1).max(20).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(30).optional().default(12),
});

export const discoveryQuerySchema = z.object({
  category: z.string().trim().max(80).optional().default('all'),
  classification: z.string().trim().max(80).optional().default('all'),
  page: z.coerce.number().int().min(1).max(20).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(24).optional().default(12),
});

export const globalSearchQuerySchema = z.object({
  q: z.string().trim().min(1).max(200),
  scope: z
    .enum(['all', 'papers', 'models', 'datasets', 'institutions', 'discoveries', 'topics'])
    .optional()
    .default('all'),
});

export const aiSummarizeRequestSchema = z.object({
  title: z.string().trim().min(3).max(400),
  abstract: z.string().trim().min(20).max(8000),
  authors: z.array(z.string().trim().max(120)).max(30).optional().default([]),
  officialUrl: z.string().url().max(512),
  publishedDate: z.string().trim().max(40).optional().default('Unknown'),
  venue: z.string().trim().max(200).nullable().optional().default(null),
});

export const aiAssistantRequestSchema = z.object({
  question: z.string().trim().min(3).max(1200),
  contextItems: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(320),
        provider: z.string().trim().min(1).max(80),
        url: z.string().url().max(512),
        excerpt: z.string().trim().min(1).max(2500),
      }),
    )
    .max(8)
    .optional()
    .default([]),
});

export const bookmarkFormSchema = z.object({
  notes: z.string().trim().max(4000, 'Notes must be 4,000 characters or fewer.'),
  tags: z
    .array(z.string().trim().min(1).max(32))
    .max(10, 'Maximum 10 tags allowed per bookmark.'),
  collectionId: z.string().trim().max(128).optional().default(''),
});

export const collectionFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Collection name is required.')
    .max(120, 'Collection name must be 120 characters or fewer.'),
  description: z.string().trim().max(600, 'Description must be 600 characters or fewer.'),
});

export const workspaceProjectFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Project title must be at least 2 characters.')
    .max(160, 'Project title must be 160 characters or fewer.'),
  description: z.string().trim().max(2000, 'Description must be 2,000 characters or fewer.'),
  status: z.enum(['active', 'review', 'archived']),
  researchQuestions: z.array(z.string().trim().min(1).max(300)).max(15),
  findings: z.string().trim().max(12000, 'Findings must be 12,000 characters or fewer.'),
});
