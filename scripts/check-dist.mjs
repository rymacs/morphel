/* eslint-disable @typescript-eslint/no-unsafe-assignment --
   JSON.parse(), import() and require() return any; the JSDoc casts type them. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

/** @typedef {typeof import('../src/index.ts')} Library */
/** @typedef {{ import: { default: string }, require: { default: string } }} Entry */

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('..', import.meta.url));
const pkg = /** @type {{ name: string, exports: { '.': Entry } }} */ (
  JSON.parse(readFileSync(`${root}package.json`, 'utf8'))
);
const { import: esmEntry, require: cjsEntry } = pkg.exports['.'];
const missing = [esmEntry.default, cjsEntry.default].filter(
  (entry) => !existsSync(`${root}${entry}`)
);

if (missing.length > 0) {
  console.error(`${missing.join(', ')} not built. Run \`npm run test:dist\`.`);
  process.exitCode = 1;
} else if (process.features.require_module) {
  // Set before the library loads, because morphdom looks for a document then.
  const { JSDOM } = await import('jsdom');
  const { document, HTMLElement } = new JSDOM().window;
  Object.assign(globalThis, { document, HTMLElement });

  const { esm, cjs } = await load();
  smoke(esm);
  console.log(`ESM build OK (${esmEntry.default})`);

  const commonJs = /** @type {Library} */ (
    require(`${root}${cjsEntry.default}`)
  );
  smoke(commonJs);
  console.log(`CommonJS build OK (${cjsEntry.default})`);

  smoke(await bundled());
  console.log('Bundled for browsers OK');

  // The "module-sync" condition sends require() to the ESM build too.
  assert.equal(cjs.Morphel, esm.Morphel, 'require() loaded a second copy');
  console.log('require() and import share one copy');
  execFileSync(
    process.execPath,
    ['--no-experimental-require-module', fileURLToPath(import.meta.url)],
    { stdio: 'inherit' }
  );
} else {
  // jsdom needs require(esm), so this rerun checks only which build loads.
  const { esm, cjs } = await load();
  assert.equal(typeof cjs.default, 'function');
  assert.notEqual(cjs.Morphel, esm.Morphel, 'require() skipped the CJS build');
  console.log('require() falls back to the CommonJS build');
}

/**
 * Loaded by package name, so the exports map is what resolves each build.
 * @returns {Promise<{ esm: Library, cjs: Library }>}
 */
async function load() {
  return { esm: await import(pkg.name), cjs: require(pkg.name) };
}

/**
 * The package as a browser bundler resolves it, bundled and minified the way
 * an app would ship it.
 * @returns {Promise<Library>}
 */
async function bundled() {
  const result = await build({
    stdin: {
      contents: `export * from '${pkg.name}'; export { default } from '${pkg.name}';`,
      resolveDir: root,
    },
    bundle: true,
    minify: true,
    format: 'esm',
    platform: 'browser',
    write: false,
    logLevel: 'error',
  });
  const code = Buffer.from(result.outputFiles[0].contents).toString('base64');
  const library = /** @type {Library} */ (
    await import(`data:text/javascript;base64,${code}`)
  );
  return library;
}

/** @param {Library} library */
function smoke({ default: morphel, Morphel }) {
  const parent = globalThis.document.createElement('div');
  parent.innerHTML = '<p class="a"><b>1</b></p>';
  const element = /** @type {Element} */ (parent.firstElementChild);
  const child = element.firstChild;

  const morphed = morphel(element, '<span>2</span>');
  assert.ok(morphed instanceof Morphel);
  assert.equal(parent.innerHTML, '<span>2</span>');

  morphed.restore();
  assert.equal(parent.innerHTML, '<p class="a"><b>1</b></p>');
  assert.equal(parent.firstChild, element);
  assert.equal(element.firstChild, child);
}
