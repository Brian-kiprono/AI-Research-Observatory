import { describe, expect, it } from 'vitest';
import {
  aiSummarizeRequestSchema,
  paperSearchQuerySchema,
  workspaceProjectFormSchema,
} from '../src/schemas/research.ts';
import {
  sanitizeExternalUrl,
  toSafeFirestoreId,
  validateAttachmentFile,
} from '../src/utils/security.ts';

describe('Security Utilities & Validation Schemas', () => {
  it('blocks javascript: and data: XSS URLs while allowing https:', () => {
    expect(sanitizeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeExternalUrl('vbscript:msgbox(1)')).toBeNull();
    expect(sanitizeExternalUrl('https://arxiv.org/abs/1706.03762')).toBe(
      'https://arxiv.org/abs/1706.03762',
    );
  });

  it('normalizes arbitrary identifiers into Firestore-safe document IDs', () => {
    const id = toSafeFirestoreId('doi:10.1038/s41586-024-07487-w');
    expect(id).toMatch(/^[a-zA-Z0-9_-]+$/);
    expect(id.length).toBeLessThanOrEqual(120);
  });

  it('rejects oversized or disallowed upload file types', () => {
    const validFile = new File(['hello'], 'notes.md', { type: 'text/markdown' });
    expect(validateAttachmentFile(validFile).valid).toBe(true);

    const scriptFile = new File(['alert(1)'], 'evil.html', { type: 'text/html' });
    expect(validateAttachmentFile(scriptFile).valid).toBe(false);
  });

  it('validates paper search and workspace project bounds via Zod', () => {
    const parsedSearch = paperSearchQuerySchema.parse({ q: 'AlphaFold', page: '2' });
    expect(parsedSearch.page).toBe(2);
    expect(parsedSearch.pageSize).toBe(12);

    const invalidSummary = aiSummarizeRequestSchema.safeParse({
      title: 'ab',
      abstract: 'short',
      officialUrl: 'not-a-url',
    });
    expect(invalidSummary.success).toBe(false);

    const validProject = workspaceProjectFormSchema.safeParse({
      title: 'Mechanistic Interpretability Survey',
      description: 'Reviewing sparse autoencoders',
      status: 'active',
      researchQuestions: ['How do SAEs scale across layers?'],
      findings: 'Initial review completed.',
    });
    expect(validProject.success).toBe(true);
  });
});
