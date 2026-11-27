'use client';

import { createContext, useContext } from 'react';
import { ContentMap, DEFAULT_CONTENT } from '../../../../packages/shared/src/content/registry';

const SiteContentContext = createContext<ContentMap>(DEFAULT_CONTENT);

export function SiteContentProvider({
  content,
  children,
}: {
  content: ContentMap;
  children: React.ReactNode;
}) {
  return <SiteContentContext.Provider value={content}>{children}</SiteContentContext.Provider>;
}

/** Reads admin-editable text inside client components. Falls back to defaults. */
export function useSiteContent(): ContentMap {
  return useContext(SiteContentContext);
}

export function useContentText(key: string): string {
  const content = useSiteContent();
  return content[key] ?? DEFAULT_CONTENT[key] ?? '';
}
