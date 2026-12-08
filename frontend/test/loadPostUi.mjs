import { after } from 'node:test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

// Load the production TypeScript modules with their real shared contract.
export async function loadPostUi() {
  const dir = await mkdtemp(join(tmpdir(), 'campusfind-web-'));
  after(() => rm(dir, { recursive: true, force: true }));
  const contract = import.meta.resolve('@campusfind/contracts');
  for (const [source, target] of [
    ['../src/api/demoRoutes.ts', 'demoRoutes.mjs'],
    ['../src/api/client.ts', 'client.mjs'],
    ['../src/features/posts/shared/postUi.ts', 'postUi.mjs'],
  ]) {
    const text = (await readFile(new URL(source, import.meta.url), 'utf8'))
      .replaceAll("'@campusfind/contracts'", JSON.stringify(contract))
      .replaceAll("'./demoRoutes'", "'./demoRoutes.mjs'")
      .replaceAll('import.meta.env', '({ DEV: true, MODE: "test" })')
      .replaceAll("'../../../api/client'", "'./client.mjs'");
    await writeFile(
      join(dir, target),
      ts.transpileModule(text, {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
      }).outputText,
    );
  }
  const client = await import(pathToFileURL(join(dir, 'client.mjs')));
  const postUi = await import(pathToFileURL(join(dir, 'postUi.mjs')));
  return { client, postUi };
}
