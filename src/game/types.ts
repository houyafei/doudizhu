export type Suit = 'spade' | 'heart' | 'club' | 'diamond' | 'joker';

export type Rank =
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16
  | 17;

export interface Card {
  id: string;
  suit: Suit;
  rank: Rank;
}

export type PlayerRole = 'landlord' | 'farmer';

export type GamePhase = 'bidding' | 'playing' | 'finished';

export type PlayType =
  | 'pass'
  | 'single'
  | 'pair'
  | 'triple'
  | 'triple_single'
  | 'triple_pair'
  | 'straight'
  | 'consecutive_pairs'
  | 'airplane'
  | 'airplane_single'
  | 'airplane_pair'
  | 'four_two_singles'
  | 'four_two_pairs'
  | 'bomb'
  | 'rocket';

export interface PlayPattern {
  type: PlayType;
  cards: Card[];
  weight: number;
  length: number;
}

export interface PlayerState {
  id: number;
  name: string;
  isHuman: boolean;
  hand: Card[];
  role: PlayerRole | null;
}

export interface BidAction {
  playerId: number;
  score: 0 | 1 | 2 | 3;
}

export interface PlayAction {
  playerId: number;
  cards: Card[];
}

export interface GameState {
  phase: GamePhase;
  players: PlayerState[];
  bottomCards: Card[];
  landlordId: number | null;
  bidScore: number;
  bids: BidAction[];
  currentPlayerId: number;
  lastPlay: PlayAction | null;
  lastPlayOwnerId: number | null;
  passCount: number;
  winnerId: number | null;
  message: string;
}

export type GameEvent =
  | { type: 'state'; state: GameState }
  | { type: 'message'; text: string };
