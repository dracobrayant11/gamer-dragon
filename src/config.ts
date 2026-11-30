import { homedir } from 'node:os';
import { join } from 'node:path';

const clientId = process.env.EPIC_CLIENT_ID ?? '34a02cf8f4414e29b15921876da36f9a';
const clientSecret = process.env.EPIC_CLIENT_SECRET ?? 'daafbccc737745039dffe53d94fc76cf';
const version = process.env.EPIC_UA_VERSION ?? '11.0.1-14907503+++Portal+Release-Live';

export const EPIC = {
  oauthHost: 'account-public-service-prod03.ol.epicgames.com',
  libraryHost: 'library-service.live.use1a.on.epicgames.com',
  catalogHost: 'catalog-public-service-prod06.ol.epicgames.com',
  clientId,
  clientSecret,
  redirect: `https://www.epicgames.com/id/api/redirect?clientId=${clientId}&responseType=code`,
  locale: process.env.EPIC_LOCALE ?? 'en-US',
  country: process.env.EPIC_COUNTRY ?? 'US',
} as const;

export const userAgent = `UELauncher/${version} Windows/10.0.19041.1.256.64bit`;

export const dataDir = process.env.GAMER_DRAGON_DIR ?? join(homedir(), 'AppData', 'Roaming', 'gamer-dragon');
export const sessionPath = join(dataDir, 'epic-session.json');
export const snapshotPath = join(dataDir, 'epic-library.json');
