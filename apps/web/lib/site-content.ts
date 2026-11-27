import { prisma } from './prisma';
import { ContentMap, DEFAULT_CONTENT, resolveContent } from '../../../packages/shared/src/content/registry';

/**
 * Server-side loader. Always returns a complete map: missing rows fall back to
 * the registry defaults, so the public site can never render a blank heading.
 */
export async function getSiteContent(): Promise<ContentMap> {
  try {
    const rows = await prisma.siteContent.findMany({ select: { key: true, value: true } });
    const overrides: ContentMap = {};
    for (const row of rows) overrides[row.key] = row.value;
    return resolveContent(overrides);
  } catch {
    return { ...DEFAULT_CONTENT };
  }
}
