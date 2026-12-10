const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const context = {window:{}};
vm.createContext(context);
for(const code of ['et','en']) vm.runInContext(fs.readFileSync(path.join(__dirname,`../locales/${code}.js`),'utf8'),context);
const {et,en} = context.window.JUTUMASIN_LOCALES;
test('language catalogs cover identical UI keys, placeholders and stable card IDs',()=>{
 assert.deepEqual(Object.keys(et.ui),Object.keys(en.ui));
 for(const key of Object.keys(et.ui)){
  assert(et.ui[key].trim(),key);
  assert(en.ui[key].trim(),key);
  assert.deepEqual(et.ui[key].match(/\{\w+\}/g),en.ui[key].match(/\{\w+\}/g),key);
 }
 assert.deepEqual(Object.keys(et.decks),Object.keys(en.decks));
 const seen=new Set();
 for(const deck of Object.keys(et.decks)){
  assert.equal(et.decks[deck].length,en.decks[deck].length);
  et.decks[deck].forEach((card,index)=>{
   const translated=en.decks[deck][index];
   assert.equal(card.id,translated.id);
   assert(!seen.has(card.id),`duplicate ID ${card.id}`);seen.add(card.id);
   assert.deepEqual(Object.keys(card),Object.keys(translated));
   for(const key of ['title','desc','foot']) assert(translated[key].trim(),`${card.id}.${key}`);
   assert.notEqual(card.desc,translated.desc,`untranslated card ${card.id}`);
  });
 }
 assert(seen.size>0,'card catalogs should not have a fixed total-card limit');
});

test('original wording in pre-ID saves resolves to current cards in both languages',()=>{
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../locales/legacy.js'),'utf8'),context);
 context.localStorage={getItem:()=>null,setItem:()=>{}};
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../i18n.js'),'utf8'),context);
 for(const [key,id] of Object.entries(context.window.JUTUMASIN_LEGACY_CARDS)){
  const [__deck,title,...words]=key.split('|');
  const saved={__deck,title,desc:words.join('|')};
  context.window.I18n.migrate(saved);
  assert.equal(saved.id,id,key);
  assert.equal(context.window.I18n.cardText(saved).desc,et.decks[__deck].find(c=>c.id===id).desc);
 }
});

test('Every active deck has at least 50 unique cards and Truth or Dare has two choices',()=>{
 for(const locale of [et,en]){
  for(const key of ['Dating','Spicy','Couples','PartyTruth','PartyDare','PartyDareOnly']){
   const cards = locale.decks[key];
   assert(cards.length>=50,key);
   assert.equal(new Set(cards.map(card=>card.desc)).size,cards.length);
   assert(cards.every(card=>!/^(?:Tõsta käsi|Raise your hand)$/i.test(card.title)));
  }
  const dares = locale.decks.PartyDare.map(card=>card.dare);
  assert(dares.every(dare=>dare.trim()));
  assert.equal(new Set(dares).size,dares.length);
 }
});

test('every UI translation referenced by HTML or scripts exists in both catalogs', () => {
 const root = path.join(__dirname, '..');
 const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
 const keys = new Set(Array.from(html.matchAll(/data-i18n(?:-label)?="([^"]+)"/g), match => match[1]));
 for (const script of ['game.js','i18n.js','card-idea.js']) {
  const source = fs.readFileSync(path.join(root, script), 'utf8');
  for (const match of source.matchAll(/\bt\(\s*['"]([^'"]+)['"]\s*[,)]/g)) keys.add(match[1]);
 }
 for (const [lang, locale] of Object.entries({et,en})) {
  for (const key of keys) assert(locale.ui[key]?.trim(), lang + '.' + key);
 }
});

test('Party truths stay spicy and removed prompts are absent from active decks', () => {
 for (const locale of [et,en]) {
  const truths = locale.decks.PartyTruth;
  assert.equal(truths.length,76);
  const oldTruths = /pohmaka|eksi pilte|punastama|kohtingurakenduse kogemus|avarepliiki|hangover|photos of your ex|blush|dating app experience|opening line/i;
  assert(truths.every(card => !oldTruths.test(card.desc)));
  const allDares = [...locale.decks.PartyDare.map(card => card.dare), ...locale.decks.PartyDareOnly.map(card => card.desc)];
  assert(!locale.decks.PartyDareOnly.some(card => card.id === 'party-dare-only-067'));
  const removed = /Lakku soovija kaelalt|Lick whipped cream or ice cream off|Vali soovija ja andke teineteisele käevangus|Link elbows with a willing player and take a couple of turns|Võta soovijalt hammastega|Remove an accessory or item of clothing from a willing player|arva suudluse järgi|guess who kissed you|seljad vastamisi istudes|back-to-back with a willing player and clap|Lakku soovija sõrmedelt|Lick chocolate or honey off|Saada eksile „Ma igatsen sind”|Text an ex “I miss you”|Masseeri soovija reisi|Massage a willing player’s thighs|Lase kõrval istujal sinu galeriis|Let the person next to you scroll through your gallery|Lama põrandal|Mõtle välja enda käiguks poos|Tee üks kiire tiir ümber toa|Lase soovijal sind üks minut|Lie on the floor|Strike a pose and hold|Take a lap around the room holding a pillow|Let a willing player touch you over your clothes/i;
  assert(allDares.every(dare => !removed.test(dare)));
 }
 assert(!et.decks.PartyDare.some(card => /\bkink\b/i.test(card.desc)));
});
