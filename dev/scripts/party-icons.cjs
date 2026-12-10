// Generates the party mode icons in the same pink double-line style as the Date deck icons.
// Run: node scripts/party-icons.cjs
const sharp = require('sharp');
const path = require('node:path');
const PINK = '#e84697';

// Each shape is drawn as a thick pink line with a thin transparent line through its middle.
const icon = shapes => `<svg xmlns="http://www.w3.org/2000/svg" width="190" height="190" viewBox="0 0 190 190">
  <defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="190" height="190">
    <rect width="190" height="190" fill="#fff"/>
    <g fill="none" stroke="#000" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${shapes}</g>
  </mask></defs>
  <g mask="url(#m)" fill="none" stroke="${PINK}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round">${shapes}</g>
</svg>`;

const bubble = (x, y, w, h, tailLeft = true) => {
  const r = 22;
  const tail = tailLeft
    ? `L${x + 46} ${y + h} L${x + 22} ${y + h + 28} L${x + 26} ${y + h}`
    : `L${x + w - 26} ${y + h} L${x + w - 22} ${y + h + 28} L${x + w - 46} ${y + h}`;
  return tailLeft
    ? `<path d="M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} ${tail} H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z"/>`
    : `<path d="M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} ${tail} H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z"/>`;
};
const question = (cx, cy, s = 1) =>
  `<path d="M${cx - 15 * s} ${cy - 14 * s} Q${cx - 15 * s} ${cy - 34 * s} ${cx} ${cy - 34 * s} Q${cx + 17 * s} ${cy - 34 * s} ${cx + 17 * s} ${cy - 17 * s} Q${cx + 17 * s} ${cy - 5 * s} ${cx} ${cy + 2 * s} V${cy + 10 * s}"/>` +
  `<circle cx="${cx}" cy="${cy + 28 * s}" r="${2.5 * s}" fill="${PINK}"/>`;
const bolt = (x, y, s = 1) =>
  `<path d="M${x + 22 * s} ${y} L${x} ${y + 52 * s} H${x + 24 * s} L${x + 12 * s} ${y + 96 * s} L${x + 50 * s} ${y + 36 * s} H${x + 26 * s} L${x + 40 * s} ${y} Z"/>`;
const sparkle = (cx, cy, r) =>
  `<path d="M${cx} ${cy - r} Q${cx + r * .18} ${cy - r * .18} ${cx + r} ${cy} Q${cx + r * .18} ${cy + r * .18} ${cx} ${cy + r} Q${cx - r * .18} ${cy + r * .18} ${cx - r} ${cy} Q${cx - r * .18} ${cy - r * .18} ${cx} ${cy - r} Z"/>`;

const icons = {
  // Tõde või tõsi: two speech bubbles, one with a question mark.
  'party-truth': icon(bubble(14, 22, 112, 88) + question(70, 70, 1) + `<path d="M138 70 H160 Q176 70 176 86 V128 Q176 144 160 144 H152 L156 168 L134 144 H96 Q80 144 80 128 V122"/>`),
  // Tõde või tegu: a question bubble and a lightning bolt.
  'party-dare': icon(bubble(12, 26, 104, 84) + question(64, 72, .95) + bolt(122, 52, 1.1)),
  // Tegu või tegu: a big lightning bolt with sparkles.
  'party-dare-only': icon(bolt(58, 14, 1.65) + sparkle(36, 52, 16) + sparkle(154, 124, 18) + sparkle(148, 34, 10))
};

(async () => {
  for (const [name, svg] of Object.entries(icons)) {
    const out = path.join(__dirname, '..', '..', 'web', 'assets', name + '.png');
    await sharp(Buffer.from(svg)).png().toFile(out);
    console.log('wrote', out);
  }
})();
