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
