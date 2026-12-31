import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const exists = (path) => existsSync(new URL(path, import.meta.url));

function pngSize(path) {
  const buffer = readFileSync(new URL(path, import.meta.url));
  assert.equal(buffer.subarray(1, 4).toString(), 'PNG', `${path} is a PNG`);
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

const manifest = JSON.parse(read('../static/manifest.json'));
assert.ok(manifest.name, 'the manifest has a name');
assert.ok(manifest.short_name, 'the manifest has a short name');
assert.equal(manifest.display, 'standalone', 'the manifest runs standalone');
assert.ok(manifest.icons.length >= 3, 'the manifest lists icons');

for (const icon of manifest.icons) {
  assert.ok(exists(`../static/${icon.src}`), `${icon.src} exists`);
  const [width, height] = icon.sizes.split('x').map(Number);
  const size = pngSize(`../static/${icon.src}`);
  assert.deepEqual(size, { width, height }, `${icon.src} matches its declared size`);
}

const page = read('../static/index.html');
assert.match(page, /<link rel="icon"[^>]+href="img\/favicon\.png"/, 'the page links the favicon');
assert.match(page, /<link rel="apple-touch-icon"[^>]+href="img\/icon-192\.png"/, 'the page links the touch icon');
assert.match(page, /<link rel="manifest" href="manifest\.json"/, 'the page links the manifest');
assert.match(page, /name="apple-mobile-web-app-capable"/, 'the page declares the web app capable meta');
assert.ok(exists('../static/img/favicon.png'), 'the favicon exists');
assert.ok(exists('../static/img/logo.png'), 'the logo exists');
const logo = pngSize('../static/img/logo.png');
assert.ok(logo.height > logo.width, 'the logo is portrait');

console.log('pwa checks passed');
