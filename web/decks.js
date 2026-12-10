// Deck lists used by the game. The cards themselves come from cards/*.txt (built into cards.js).
const {Dating, Spicy, Couples, PartyTruth, PartyDare, PartyDareOnly} = window.JUTUMASIN_LOCALES.et.decks;
window.DECKS = {Dating, Spicy, Couples};
window.PARTY_DECKS = {PartyTruth, PartyDare, PartyDareOnly};
// Card tint per deck when decks are mixed.
window.TINTS = {
  Dating:  { A:"rgba(255,77,166,.12)", B:"rgba(255,31,143,.09)" },
  Spicy:   { A:"rgba(255,160,70,.14)", B:"rgba(255,105,0,.09)" },
  Couples: { A:"rgba(110,175,255,.12)", B:"rgba(55,120,255,.08)" }
};
// Retired "raise your hand" cards are dropped from old saves.
window.isHandRaise = card => /^(?:Tõsta käsi|Raise your hand)$/i.test((card.title || '').trim());
