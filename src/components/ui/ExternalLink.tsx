import React from 'react';
import { sanitizeExternalUrl } from '../../utils/security.ts';

interface ExternalLinkProps {
  href: string | null | undefined;
  children: React.ReactNode;
  className?: string;
  ariaLabel?: string;
}

export function ExternalLink({ href, children, className, ariaLabel }: ExternalLinkProps) {
  const safeHref = sanitizeExternalUrl(href);
  if (!safeHref) {
    return <span className="text-slate-500 text-xs">Unavailable</span>;
  }

  return (
    <a
      href={safeHref}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={ariaLabel}
      className={className}
    >
      {children}
    </a>
  );
}
