// The faces of the card table, its public surface: what another feature (the Paquets de cartes app) draws of it — a
// card, a back, a trump and its shapes, a player's picture on a card — and a seat's pill. Outside features/cards/ and
// app/, the cards are reached only through here (scripts/cards-boundaries.mjs). Their look: faces.css (a face's size:
// `--card-w` and `--card-h` on it or an ancestor), seats.css.
export { ArtImage } from './ArtImage';
export { BackFace, CardBack, PlayingCard, RuleCards } from './PlayingCard';
export { TrumpArtContext, TrumpCard } from './TrumpCard';
export { CORNER_BOX, CORNER_TEXT, INSET, TRUMP_EMOJI, trumpColors, trumpLabel } from './trumps';
export { ROBOT_COLOR, type Seated } from '../model';
export { SeatPill } from '../SeatPill';
