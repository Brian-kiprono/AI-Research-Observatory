const SAFE_URL_PROTOCOLS = new Set(['https:', 'http:']);

/**
 * Validates an external link before rendering or navigating, preventing javascript:/data: XSS.
 */
export function sanitizeExternalUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (!SAFE_URL_PROTOCOLS.has(parsed.protocol)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Sanitizes a user-provided ID into a Firestore-safe document identifier.
 */
export function toSafeFirestoreId(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 120);
  return cleaned || `item_${Date.now()}`;
}

export const ALLOWED_ATTACHMENT_MIME_TYPES = new Set([
  'text/plain',
  'text/markdown',
  'application/pdf',
  'application/json',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export const MAX_ATTACHMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateAttachmentFile(file: File): { valid: boolean; reason?: string } {
  if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(file.type)) {
    return {
      valid: false,
      reason: 'Unsupported file type. Allowed: PDF, Markdown, Plain Text, JSON, PNG, JPEG, WebP.',
    };
  }
  if (file.size <= 0 || file.size > MAX_ATTACHMENT_SIZE_BYTES) {
    return {
      valid: false,
      reason: 'File size must be between 1 byte and 5 MB.',
    };
  }
  if (file.name.length > 160) {
    return {
      valid: false,
      reason: 'Filename must be 160 characters or fewer.',
    };
  }
  return { valid: true };
}
