const TINTS = {
  Dating:  { A:"rgba(255,77,166,.12)", B:"rgba(255,31,143,.09)" },
  Spicy:   { A:"rgba(255,160,70,.14)", B:"rgba(255,105,0,.09)" },
  Couples: { A:"rgba(110,175,255,.12)", B:"rgba(55,120,255,.08)" },
  Party:   { A:"rgba(185,120,255,.12)", B:"rgba(125,55,255,.08)" }
};

// Canonical cards keep saves independent of the selected display language.
const {Dating, Spicy, Couples, PartyTruth, PartyDare, PartyDareOnly} = window.JUTUMASIN_LOCALES.et.decks;
window.isHandRaise = card => /^(?:Tõsta käsi|Raise your hand)$/i.test(card.title.trim());
window.DECKS = Object.fromEntries(Object.entries({Dating, Spicy, Couples})
  .map(([key, cards]) => [key, cards.filter(card => !window.isHandRaise(card))]));
window.PARTY_DECKS = {PartyTruth, PartyDare, PartyDareOnly};

window.TINTS = TINTS;
