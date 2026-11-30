import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { dataDir, sessionPath, snapshotPath } from './config.ts';
import type { EpicSession, EpicSnapshot } from './types.ts';

export async function ensureDataDir(): Promise<void> {
  await mkdir(dataDir, { recursive: true });
}

export async function readJson<T>(path: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path, 'utf8')) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

export async function writeJson(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.tmp`;
  await writeFile(temporary, JSON.stringify(value, null, 2), { encoding: 'utf8', mode: 0o600 });
  await rename(temporary, path);
}

export const readSession = (): Promise<EpicSession | null> => readJson<EpicSession>(sessionPath);
export const writeSession = (session: EpicSession): Promise<void> => writeJson(sessionPath, session);
export const readSnapshot = (): Promise<EpicSnapshot | null> => readJson<EpicSnapshot>(snapshotPath);
export const writeSnapshot = (snapshot: EpicSnapshot): Promise<void> => writeJson(snapshotPath, snapshot);
