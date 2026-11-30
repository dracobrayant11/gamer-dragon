import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { dataDir, sessionPath, snapshotPath } from './config.ts';
import { loginUrl, loginWithCode, refreshSession } from './epic/auth.ts';
import { fetchLibrary } from './epic/library.ts';
import { readSession, readSnapshot, writeSession, writeSnapshot } from './storage.ts';

function usage(): void {
  console.log(`gamer-dragon (Epic -> snapshot local)
  npm run login            abrir navegador, pegar código de autorización
  npm run sync             refrescar token y traer la biblioteca
  npm run inspect [texto]  buscar en el snapshot local

Datos: ${dataDir}
  sesión:   ${sessionPath}
  snapshot: ${snapshotPath}`);
}

async function commandLogin(): Promise<void> {
  console.log('1) Abrí esta URL e iniciá sesión con tu cuenta de Epic:\n');
  console.log(loginUrl());
  console.log('\n2) La página de redirección devuelve un JSON con "authorizationCode".');
  console.log('   Copiá SOLO el valor del código y pegalo acá.\n');

  const prompt = createInterface({ input: stdin, output: stdout });
  const code = (await prompt.question('authorizationCode: ')).trim();
  prompt.close();
  if (!code) throw new Error('No se ingresó código');

  const session = await loginWithCode(code);
  await writeSession(session);
  console.log(`\nSesión guardada (accountId ${session.accountId}). Token NO se muestra.`);
}

async function commandSync(): Promise<void> {
  const saved = await readSession();
  if (!saved) throw new Error('No hay sesión. Ejecutá npm run login primero.');

  const session = await refreshSession(saved.refreshToken);
  await writeSession(session);

  const entries = await fetchLibrary(session);
  const snapshot = { fetchedAt: new Date().toISOString(), accountId: session.accountId, entries };
  await writeSnapshot(snapshot);

  const dlc = entries.filter((entry) => entry.kind === 'dlc').length;
  const unknown = entries.filter((entry) => entry.kind === 'unknown').length;
  console.log(`Biblioteca sincronizada: ${entries.length} entradas (${dlc} DLC, ${unknown} sin clasificar).`);
  console.log(`Snapshot: ${snapshotPath}`);
}

async function commandInspect(query: string | undefined): Promise<void> {
  const snapshot = await readSnapshot();
  if (!snapshot) throw new Error('No hay snapshot. Ejecutá npm run sync primero.');

  const needle = query?.trim().toLowerCase() ?? '';
  const matches = needle
    ? snapshot.entries.filter((entry) => entry.title.toLowerCase().includes(needle))
    : snapshot.entries;

  console.log(`Snapshot del ${snapshot.fetchedAt}: ${snapshot.entries.length} entradas, ${matches.length} mostradas.`);
  for (const entry of matches.slice(0, 50)) {
    const date = entry.acquisitionDate?.slice(0, 10) ?? 'sin fecha';
    console.log(`${date}  [${entry.kind}]  ${entry.title}`);
  }
  if (matches.length > 50) console.log(`... y ${matches.length - 50} más.`);
}

async function main(): Promise<void> {
  const [command, argument] = process.argv.slice(2);
  switch (command) {
    case 'login': return commandLogin();
    case 'sync': return commandSync();
    case 'inspect': return commandInspect(argument);
    default: return usage();
  }
}

main().catch((error: unknown) => {
  console.error(`\nERROR: ${error instanceof Error ? error.message : String(error)}`);
  console.error('No se sobrescribió ningún snapshot con datos dudosos.');
  process.exitCode = 1;
});
