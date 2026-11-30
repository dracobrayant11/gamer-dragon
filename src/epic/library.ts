import { EPIC, userAgent } from '../config.ts';
import type { EpicLibraryEntry, EpicSession, EntryKind } from '../types.ts';

interface RawRecord {
  namespace?: string;
  catalogItemId?: string;
  appName?: string;
  acquisitionDate?: string;
  catalogItem?: {
    title?: string;
    categories?: Array<{ path?: string }>;
    dlcItemList?: unknown[];
    mainGameItem?: unknown;
  };
}

function kindOf(record: RawRecord): EntryKind {
  const categories = record.catalogItem?.categories?.map((category) => category.path ?? '') ?? [];
  if (record.catalogItem?.mainGameItem || categories.some((path) => /dlc|addon/i.test(path))) return 'dlc';
  if (categories.some((path) => /games\/edition\/base|^Game/i.test(path))) return 'base';
  return 'unknown';
}

export async function fetchLibrary(session: EpicSession): Promise<EpicLibraryEntry[]> {
  const entries: EpicLibraryEntry[] = [];
  const seenCursors = new Set<string>();
  let cursor: string | undefined;

  do {
    const url = new URL(`https://${EPIC.libraryHost}/library/api/public/items`);
    url.searchParams.set('includeMetadata', 'true');
    if (cursor) url.searchParams.set('cursor', cursor);

    const response = await fetch(url, {
      headers: { Authorization: `bearer ${session.accessToken}`, 'User-Agent': userAgent },
    });
    if (!response.ok) {
      throw new Error(`Epic library HTTP ${response.status}: ${await response.text()}`);
    }

    const page = await response.json() as {
      records?: RawRecord[];
      responseMetadata?: { nextCursor?: string };
    };
    if (!Array.isArray(page.records)) {
      throw new Error('Epic library: respuesta sin records (formato cambiado?)');
    }

    for (const record of page.records) {
      entries.push({
        namespace: record.namespace ?? '',
        catalogItemId: record.catalogItemId ?? '',
        appName: record.appName ?? '',
        title: record.catalogItem?.title ?? record.appName ?? record.catalogItemId ?? '(sin título)',
        acquisitionDate: record.acquisitionDate ?? null,
        kind: kindOf(record),
      });
    }

    const next = page.responseMetadata?.nextCursor;
    if (next && seenCursors.has(next)) {
      throw new Error('Epic library: cursor repetido, aborto para evitar un loop infinito');
    }
    if (next) seenCursors.add(next);
    cursor = next || undefined;
  } while (cursor);

  return entries;
}
