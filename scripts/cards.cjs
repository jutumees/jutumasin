// Builds web/cards.js from the human-readable card files in cards/*.txt.
//   node scripts/cards.cjs          build (also gives new [+] cards an id and refreshes asset hashes)
//   node scripts/cards.cjs --export one-time: write cards/*.txt from the current web/cards.js
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const cardsDir = path.join(root, 'cards');
const output = path.join(root, 'web', 'cards.js');

// File name, deck key, id prefix, whether cards have a dare line.
const DECKS = [
  ['kohting.txt', 'Dating', 'dating', false, 'Kohtingukaardid · Dating'],
  ['vurtsikad.txt', 'Spicy', 'spicy', false, 'Vürtsikad · Spicy'],
  ['paaridele.txt', 'Couples', 'couples', false, 'Paaridele · Couples'],
  ['tode-voi-tosi.txt', 'PartyTruth', 'party-truth', false, 'Tõde või tõsi · Truth or Truth'],
  ['tode-voi-tegu.txt', 'PartyDare', 'party-dare', true, 'Tõde või tegu · Truth or Dare'],
  ['tegu-voi-tegu.txt', 'PartyDareOnly', 'party-dare-only', false, 'Tegu või tegu · Dare or Dare']
];

const HELP = `#
# Iga kaart on plokk, mille ees on tühi rida:
#
#   [kaardi-id]
#   et: Eestikeelne tekst
#   en: English text
#
# UUS KAART: kirjuta id asemele [+]. Käsk "npm run cards" annab sellele ise järgmise vaba id.
# Olemasoleva kaardi id-d ära muuda: selle järgi mäletab mäng lemmikuid ja ajalugu.
# Kaardi kustutamiseks kustuta kogu plokk.
# Teistsugune pealkiri ühele kaardile: [kaardi-id] Pealkiri | Title
# Read, mis algavad märgiga #, on kommentaarid.
#`;

const split = value => {
  const [et, en] = value.split('|').map(part => part.trim());
  return {et, en: en ?? et};
};

function parse(file, prefix, hasDare){
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const header = {};
  const cards = [];
  let card = null;
  const errors = [];
  text.split('\n').forEach((raw, index)=>{
    const line = raw.trim();
    const where = `${path.basename(file)}:${index + 1}`;
    if(!line || line.startsWith('#')) return;
    const start = line.match(/^\[([^\]]*)\]\s*(.*)$/);
    if(start){
      card = {id: start[1].trim(), line: index, where, title: start[2] ? split(start[2]) : null};
      cards.push(card);
      return;
    }
    const field = line.match(/^(title|foot|et|en|tegu|dare):\s*(.*)$/);
    if(!field){ errors.push(`${where}: ei saa aru reast "${line}"`); return; }
    const [, key, value] = field;
    if(!card){
      if(key === 'title' || key === 'foot') header[key] = split(value);
      else errors.push(`${where}: "${key}:" peab olema kaardi [id] rea all`);
      return;
    }
    card[key] = value;
  });
  for(const c of cards){
    for(const key of hasDare ? ['et', 'en', 'tegu', 'dare'] : ['et', 'en'])
      if(!c[key]) errors.push(`${c.where}: kaardil [${c.id}] puudub "${key}:" rida`);
    if(c.id !== '+' && !c.id.startsWith(prefix + '-')) errors.push(`${c.where}: id peab algama "${prefix}-"`);
  }
  if(!header.title || !header.foot) errors.push(`${path.basename(file)}: faili alguses peavad olema "title:" ja "foot:" read`);
  return {header, cards, errors, text};
}

function build(){
  const decks = {et:{}, en:{}};
  const errors = [];
  const seen = new Set();
  for(const [name, key, prefix, hasDare] of DECKS){
    const file = path.join(cardsDir, name);
    const parsed = parse(file, prefix, hasDare);
    errors.push(...parsed.errors);
    // Give new [+] cards the next free number and write it back into the file.
    let next = Math.max(0, ...parsed.cards.map(c => Number(c.id.slice(prefix.length + 1)) || 0)) + 1;
    if(parsed.cards.some(c => c.id === '+')){
      const lines = parsed.text.split('\n');
      for(const c of parsed.cards.filter(c => c.id === '+')){
        c.id = `${prefix}-${String(next++).padStart(3, '0')}`;
        lines[c.line] = lines[c.line].replace('[+]', `[${c.id}]`);
        console.log(`Uus kaart: ${c.id}`);
      }
      fs.writeFileSync(file, lines.join('\n'));
    }
    for(const lang of ['et', 'en']){
      decks[lang][key] = parsed.cards.map(c => {
        const card = {id: c.id, title: (c.title || parsed.header.title)[lang], desc: c[lang], foot: parsed.header.foot[lang]};
        if(hasDare) card.dare = c[lang === 'et' ? 'tegu' : 'dare'];
        return card;
      });
    }
    for(const c of parsed.cards){
      if(seen.has(c.id)) errors.push(`${c.where}: id [${c.id}] on juba kasutusel`);
      seen.add(c.id);
    }
    for(const lang of ['et', 'en']){
      const texts = new Set();
      for(const c of decks[lang][key]){
        if(texts.has(c.desc)) errors.push(`${name}: sama tekst on kaks korda (${lang}): "${c.desc}"`);
        texts.add(c.desc);
      }
    }
  }
  // Every Truth-or-Dare dare is also a card in Dare-or-Dare.
  for(const lang of ['et', 'en']){
    const title = decks[lang].PartyDareOnly[0]?.title || (lang === 'et' ? 'Tegu' : 'Dare');
    const foot = decks[lang].PartyDare[0]?.foot;
    const fromDare = decks[lang].PartyDare.map(card => ({
      id: card.id.replace('party-dare-', 'party-dare-only-'), title, desc: card.dare, foot
    }));
    decks[lang].PartyDareOnly = [...fromDare, ...decks[lang].PartyDareOnly];
  }
  if(errors.length){
    console.error('Kaartide failides on vigu:\n  ' + errors.join('\n  '));
    process.exit(1);
  }
  const js = '// Generated by scripts/cards.cjs from cards/*.txt. Edit the text files, not this file.\n' +
    `window.JUTUMASIN_LOCALES.et.decks = ${JSON.stringify(decks.et)};\n` +
    `window.JUTUMASIN_LOCALES.en.decks = ${JSON.stringify(decks.en)};\n`;
  fs.writeFileSync(output, js);
  const counts = Object.entries(decks.et).map(([k, v]) => `${k} ${v.length}`).join(', ');
  console.log(`web/cards.js: ${counts}`);
  require('./version-assets.cjs');
}

function exportCards(source){
  const most = values => [...values.reduce((m, v) => m.set(v, (m.get(v) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1])[0][0];
  fs.mkdirSync(cardsDir, {recursive:true});
  for(const [name, key, prefix, hasDare, label] of DECKS){
    let et = source.et[key], en = source.en[key];
    if(key === 'PartyDareOnly'){
      const derived = new Set(source.et.PartyDare.map(c => c.id.replace('party-dare-', 'party-dare-only-')));
      et = et.filter(c => !derived.has(c.id)); en = en.filter(c => !derived.has(c.id));
    }
    const title = {et: most(et.map(c => c.title)), en: most(en.map(c => c.title))};
    const foot = {et: most(et.map(c => c.foot)), en: most(en.map(c => c.foot))};
    let out = `# ${label}\n${HELP}\n`;
    if(hasDare) out += '# Selles failis on igal kaardil küsimus (et/en) ja tegu (tegu/dare).\n#\n';
    if(key === 'PartyDareOnly') out += '# Kõik teod failist tode-voi-tegu.txt tulevad siia automaatselt juurde.\n# Siia kirjuta ainult teod, mida seal ei ole.\n#\n';
    out += `\ntitle: ${title.et} | ${title.en}\nfoot: ${foot.et} | ${foot.en}\n`;
    et.forEach((c, i)=>{
      const e = en[i];
      if(e.id !== c.id) throw Error('id mismatch ' + c.id);
      const custom = c.title !== title.et || e.title !== title.en ? ` ${c.title} | ${e.title}` : '';
      out += `\n[${c.id}]${custom}\net: ${c.desc}\nen: ${e.desc}\n`;
      if(hasDare) out += `tegu: ${c.dare}\ndare: ${e.dare}\n`;
    });
    fs.writeFileSync(path.join(cardsDir, name), out);
    console.log(`cards/${name}: ${et.length}`);
  }
}

if(process.argv.includes('--export')){
  const window = {JUTUMASIN_LOCALES:{}};
  const run = file => new Function('window', fs.readFileSync(file, 'utf8'))(window);
  for(const code of ['et', 'en']) run(path.join(root, 'web/locales', code + '.js'));
  exportCards({et: window.JUTUMASIN_LOCALES.et.decks, en: window.JUTUMASIN_LOCALES.en.decks});
} else {
  build();
}
