import { createDeck, sortCards } from './cards';
import type { Card } from './types';

export function shuffleDeck(cards: Card[], seed?: number): Card[] {
  const deck = [...cards];
  let s = seed ?? Date.now();

  const random = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };

  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }

  return deck;
}

export function dealCards(seed?: number): {
  hands: Card[][];
  bottomCards: Card[];
} {
  const deck = shuffleDeck(createDeck(), seed);
  const hands = [
    sortCards(deck.slice(0, 17)),
    sortCards(deck.slice(17, 34)),
    sortCards(deck.slice(34, 51)),
  ];
  const bottomCards = sortCards(deck.slice(51));

  return { hands, bottomCards };
}
