// Run after changing browser assets so cached files cannot mix different releases.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '../../web');
for (const file of ['index.html', 'privacy.html']) {
  const target = path.join(root, file);
  const original = fs.readFileSync(target, 'utf8');
  const html = original.replace(
    /\b(src|href)="([^"?:]+\.(?:js|css))(?:\?v=[a-f0-9]+)?"/g,
    (_, attr, asset) => {
      const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, asset), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 12);
      return `${attr}="${asset}?v=${hash}"`;
    }
  );
  if (html !== original) {
    if (process.argv.includes('--check')) throw Error(file + ' has stale asset hashes. Run npm run assets:version.');
    fs.writeFileSync(target, html);
  }
}
