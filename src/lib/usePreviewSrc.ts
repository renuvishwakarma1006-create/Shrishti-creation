import { useEffect, useState } from 'react';
import { catalogService } from '@/lib/catalogService';
import type { DesignProject } from '@/lib/types';

/**
 * The image URL to show for a saved design. Inline `data:` previews are used immediately. A stored
 * Storage reference (or an old signed link that may have expired) is exchanged, through the
 * `design-preview` Edge Function, for a fresh short-lived URL, so previews never expire.
 * Returns '' while resolving or when no image exists.
 */
export function usePreviewSrc(project: Pick<DesignProject, 'shareToken' | 'previewDataUrl'>): string {
  const stored = project.previewDataUrl;
  const direct = !stored || stored.startsWith('data:');
  const [resolved, setResolved] = useState<{ key: string; url: string } | null>(null);
  const key = `${project.shareToken}|${stored}`;

  useEffect(() => {
    if (direct) return;
    let active = true;
    catalogService.resolvePreviewUrl(project.shareToken, stored).then((url) => {
      if (active) setResolved({ key, url });
    });
    return () => {
      active = false;
    };
  }, [direct, key, project.shareToken, stored]);

  if (direct) return stored;
  return resolved && resolved.key === key ? resolved.url : '';
}
