import { countByRank, sortCards } from './cards';
import type { Card, PlayPattern, PlayType, Rank } from './types';

const STRAIGHT_RANKS: Rank[] = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

function isConsecutive(ranks: Rank[]): boolean {
  const sorted = [...ranks].sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] !== sorted[i - 1] + 1) return false;
  }
  return true;
}

function getStraightSegments(counts: Map<Rank, number>, need: number): Rank[][] {
  const segments: Rank[][] = [];
  let current: Rank[] = [];

  for (const rank of STRAIGHT_RANKS) {
    if ((counts.get(rank) ?? 0) >= need) {
      current.push(rank);
    } else {
      if (current.length >= (need === 1 ? 5 : 3)) segments.push([...current]);
      current = [];
    }
  }

  if (current.length >= (need === 1 ? 5 : 3)) segments.push(current);
  return segments;
}

export function detectPlay(cards: Card[]): PlayPattern | null {
  if (cards.length === 0) return null;

  const sorted = sortCards(cards);
  const counts = countByRank(sorted);
  const entries = [...counts.entries()].sort((a, b) => a[0] - b[0]);
  const size = sorted.length;

  if (size === 2 && counts.get(16) === 1 && counts.get(17) === 1) {
    return { type: 'rocket', cards: sorted, weight: 17, length: 2 };
  }

  const bombEntry = entries.find(([, c]) => c === 4);
  if (bombEntry && size === 4) {
    return { type: 'bomb', cards: sorted, weight: bombEntry[0], length: 4 };
  }

  if (size === 1) {
    return { type: 'single', cards: sorted, weight: sorted[0].rank, length: 1 };
  }

  if (size === 2 && entries.length === 1 && entries[0][1] === 2) {
    return { type: 'pair', cards: sorted, weight: entries[0][0], length: 2 };
  }

  if (size === 3 && entries.length === 1 && entries[0][1] === 3) {
    return { type: 'triple', cards: sorted, weight: entries[0][0], length: 3 };
  }

  if (size === 4 && entries.length === 2) {
    const triple = entries.find(([, c]) => c === 3);
    if (triple) {
      return { type: 'triple_single', cards: sorted, weight: triple[0], length: 4 };
    }
  }

  if (size === 5 && entries.length === 2) {
    const triple = entries.find(([, c]) => c === 3);
    const pair = entries.find(([, c]) => c === 2);
    if (triple && pair) {
      return { type: 'triple_pair', cards: sorted, weight: triple[0], length: 5 };
    }
  }

  const allSameCount = entries.every(([, c]) => c === 1);
  if (allSameCount && size >= 5 && isConsecutive(entries.map(([r]) => r))) {
    const maxRank = entries[entries.length - 1][0];
    if (maxRank <= 14) {
      return { type: 'straight', cards: sorted, weight: maxRank, length: size };
    }
  }

  const allPairs = entries.every(([, c]) => c === 2);
  if (allPairs && entries.length >= 3 && isConsecutive(entries.map(([r]) => r))) {
    const maxRank = entries[entries.length - 1][0];
    if (maxRank <= 14) {
      return {
        type: 'consecutive_pairs',
        cards: sorted,
        weight: maxRank,
        length: entries.length,
      };
    }
  }

  const triples = entries.filter(([, c]) => c === 3);
  if (triples.length >= 2 && isConsecutive(triples.map(([r]) => r))) {
    const planeLen = triples.length;
    const maxRank = triples[triples.length - 1][0];
    if (maxRank <= 14) {
      if (size === planeLen * 3) {
        return { type: 'airplane', cards: sorted, weight: maxRank, length: planeLen };
      }
      if (size === planeLen * 4) {
        return { type: 'airplane_single', cards: sorted, weight: maxRank, length: planeLen };
      }
      if (size === planeLen * 5 && entries.length === planeLen * 2) {
        return { type: 'airplane_pair', cards: sorted, weight: maxRank, length: planeLen };
      }
    }
  }

  if (bombEntry && size === 6) {
    const singles = entries.filter(([, c]) => c === 1);
    if (singles.length === 2) {
      return { type: 'four_two_singles', cards: sorted, weight: bombEntry[0], length: 6 };
    }
  }

  if (bombEntry && size === 8) {
    const pairs = entries.filter(([, c]) => c === 2);
    if (pairs.length === 2) {
      return { type: 'four_two_pairs', cards: sorted, weight: bombEntry[0], length: 8 };
    }
  }

  return null;
}

function canBeatSameType(current: PlayPattern, previous: PlayPattern): boolean {
  if (current.type !== previous.type) return false;
  if (current.length !== previous.length) return false;
  return current.weight > previous.weight;
}

export function canBeat(current: PlayPattern | null, previous: PlayPattern | null): boolean {
  if (!current) return false;
  if (!previous) return true;

  if (current.type === 'rocket') return true;
  if (previous.type === 'rocket') return false;

  if (current.type === 'bomb' && previous.type !== 'bomb') return true;
  if (current.type === 'bomb' && previous.type === 'bomb') {
    return current.weight > previous.weight;
  }

  return canBeatSameType(current, previous);
}

export function playTypeLabel(type: PlayType): string {
  const labels: Record<PlayType, string> = {
    pass: '不要',
    single: '单牌',
    pair: '对子',
    triple: '三张',
    triple_single: '三带一',
    triple_pair: '三带二',
    straight: '顺子',
    consecutive_pairs: '连对',
    airplane: '飞机',
    airplane_single: '飞机带单',
    airplane_pair: '飞机带对',
    four_two_singles: '四带二',
    four_two_pairs: '四带两对',
    bomb: '炸弹',
    rocket: '王炸',
  };
  return labels[type];
}

export function findHints(hand: Card[], previous: PlayPattern | null): Card[][] {
  const hints: Card[][] = [];
  const n = hand.length;

  const tryCombo = (indices: number[]) => {
    const cards = indices.map((i) => hand[i]);
    const play = detectPlay(cards);
    if (play && canBeat(play, previous)) {
      hints.push(cards);
    }
  };

  if (!previous) {
    for (let i = 0; i < n; i++) tryCombo([i]);
    return dedupeHints(hints).slice(0, 8);
  }

  // singles
  for (let i = 0; i < n; i++) tryCombo([i]);

  // pairs
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (hand[i].rank === hand[j].rank) tryCombo([i, j]);
    }
  }

  // triples
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      for (let k = j + 1; k < n; k++) {
        if (hand[i].rank === hand[j].rank && hand[j].rank === hand[k].rank) {
          tryCombo([i, j, k]);
        }
      }
    }
  }

  // bombs
  const byRank = new Map<Rank, number[]>();
  hand.forEach((card, idx) => {
    const list = byRank.get(card.rank) ?? [];
    list.push(idx);
    byRank.set(card.rank, list);
  });

  for (const indices of byRank.values()) {
    if (indices.length === 4) tryCombo(indices);
  }

  const jokers = hand
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => c.rank === 16 || c.rank === 17);
  if (jokers.length === 2) tryCombo(jokers.map((j) => j.i));

  return dedupeHints(hints).slice(0, 6);
}

function dedupeHints(hints: Card[][]): Card[][] {
  const seen = new Set<string>();
  const result: Card[][] = [];

  for (const hint of hints) {
    const key = hint
      .map((c) => c.id)
      .sort()
      .join(',');
    if (!seen.has(key)) {
      seen.add(key);
      result.push(hint);
    }
  }

  return result;
}

export function getStraightSegmentsForHint(hand: Card[]): Rank[][] {
  const counts = countByRank(hand);
  return getStraightSegments(counts, 1);
}
