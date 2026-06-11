import { sortCards } from './cards';
import { canBeat, detectPlay, findHints } from './plays';
import type { Card, GameState } from './types';

function handStrength(hand: Card[]): number {
  const ranks = hand.map((c) => c.rank);
  let score = hand.length;

  for (const rank of ranks) {
    if (rank >= 15) score -= 2;
    if (rank === 16 || rank === 17) score -= 1;
  }

  const rankCount = new Map<number, number>();
  for (const rank of ranks) {
    rankCount.set(rank, (rankCount.get(rank) ?? 0) + 1);
  }

  for (const count of rankCount.values()) {
    if (count === 4) score -= 4;
    if (count === 3) score -= 1;
  }

  return score;
}

function chooseBid(hand: Card[], currentHigh: number): 0 | 1 | 2 | 3 {
  const strength = handStrength(hand);
  const hasBomb = [...new Map(hand.map((c) => [c.rank, 0])).keys()].some(
    (rank) => hand.filter((c) => c.rank === rank).length === 4,
  );
  const hasRocket = hand.some((c) => c.rank === 16) && hand.some((c) => c.rank === 17);
  const has2 = hand.filter((c) => c.rank === 15).length;
  const hasAce = hand.filter((c) => c.rank === 14).length;

  let target = 0;
  if (strength <= 8 || hasBomb || hasRocket) target = 3;
  else if (strength <= 11 || has2 >= 2) target = 2;
  else if (strength <= 14 || hasAce >= 2) target = 1;

  if (target <= currentHigh) return 0;
  return Math.min(target, 3) as 0 | 1 | 2 | 3;
}

function shouldPassAsFarmer(
  state: GameState,
  playerId: number,
  hints: Card[][],
): boolean {
  if (hints.length === 0) return true;

  const landlord = state.landlordId;
  const lastOwner = state.lastPlayOwnerId;
  if (landlord === null || lastOwner === null) return false;

  const isTeammate = lastOwner !== landlord && lastOwner !== playerId;
  if (isTeammate && hints.length > 0) {
    const smallest = hints.sort((a, b) => a.length - b.length)[0];
    if (smallest.length <= 2) return true;
  }

  return false;
}

export function aiBid(state: GameState, playerId: number): 0 | 1 | 2 | 3 {
  const player = state.players[playerId];
  const currentHigh = Math.max(0, ...state.bids.map((b) => b.score));
  return chooseBid(player.hand, currentHigh);
}

export function aiPlay(
  state: GameState,
  playerId: number,
): { pass: boolean; cards: Card[] } {
  const player = state.players[playerId];
  const previous = state.lastPlay
    ? detectPlay(state.lastPlay.cards)
    : null;

  const mustLead = !previous || state.passCount >= 2;
  const target = mustLead ? null : previous;

  const hints = findHints(player.hand, target);

  if (!mustLead && shouldPassAsFarmer(state, playerId, hints)) {
    return { pass: true, cards: [] };
  }

  if (hints.length === 0) {
    return { pass: !mustLead, cards: mustLead ? [player.hand[0]] : [] };
  }

  hints.sort((a, b) => {
    const pa = detectPlay(a)!;
    const pb = detectPlay(b)!;
    if (pa.type === 'bomb' || pa.type === 'rocket') return 1;
    if (pb.type === 'bomb' || pb.type === 'rocket') return -1;
    return a.length - b.length || pa.weight - pb.weight;
  });

  const choice = hints[0];
  const pattern = detectPlay(choice)!;

  if (!mustLead && previous && !canBeat(pattern, previous)) {
    return { pass: true, cards: [] };
  }

  return { pass: false, cards: sortCards(choice) };
}

export function evaluateHand(hand: Card[]): number {
  return handStrength(hand);
}
