export interface EpicSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  accountId: string;
}

export type EntryKind = 'base' | 'dlc' | 'unknown';

export interface EpicLibraryEntry {
  namespace: string;
  catalogItemId: string;
  appName: string;
  title: string;
  acquisitionDate: string | null;
  kind: EntryKind;
}

export interface EpicSnapshot {
  fetchedAt: string;
  accountId: string;
  entries: EpicLibraryEntry[];
}
