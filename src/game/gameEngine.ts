import { removeCards, sortCards } from './cards';
import { dealCards } from './deck';
import { aiBid, aiPlay } from './ai';
import { canBeat, detectPlay } from './plays';
import type {
  BidAction,
  Card,
  GameEvent,
  GameState,
  PlayAction,
  PlayerState,
} from './types';

type Listener = (event: GameEvent) => void;

function createPlayers(hands: Card[][]): PlayerState[] {
  return [
    { id: 0, name: '你', isHuman: true, hand: hands[0], role: null },
    { id: 1, name: '电脑左', isHuman: false, hand: hands[1], role: null },
    { id: 2, name: '电脑右', isHuman: false, hand: hands[2], role: null },
  ];
}

export class GameEngine {
  private state: GameState;
  private listeners = new Set<Listener>();
  private bidTurn = 0;
  private biddingOrder: number[] = [];

  constructor(seed?: number) {
    const { hands, bottomCards } = dealCards(seed);
    this.biddingOrder = [0, 1, 2];
    this.bidTurn = 0;

    this.state = {
      phase: 'bidding',
      players: createPlayers(hands),
      bottomCards,
      landlordId: null,
      bidScore: 0,
      bids: [],
      currentPlayerId: 0,
      lastPlay: null,
      lastPlayOwnerId: null,
      passCount: 0,
      winnerId: null,
      message: '请叫分：1 / 2 / 3 分，或选择不叫',
    };
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener({ type: 'state', state: this.cloneState() });
    return () => this.listeners.delete(listener);
  }

  getState(): GameState {
    return this.cloneState();
  }

  private cloneState(): GameState {
    return JSON.parse(JSON.stringify(this.state)) as GameState;
  }

  private emit(): void {
    const state = this.cloneState();
    for (const listener of this.listeners) {
      listener({ type: 'state', state });
    }
  }

  private setMessage(text: string): void {
    this.state.message = text;
  }

  humanBid(score: 0 | 1 | 2 | 3): void {
    if (this.state.phase !== 'bidding') return;
    if (this.state.currentPlayerId !== 0) return;
    this.applyBid(0, score);
    this.advanceBidding();
  }

  humanPlay(cards: Card[]): void {
    if (this.state.phase !== 'playing') return;
    if (this.state.currentPlayerId !== 0) return;

    const pass = cards.length === 0;
    if (!this.validatePlay(0, cards, pass)) return;

    this.applyPlay(0, cards, pass);
    if (this.state.phase !== 'playing') return;
    this.advanceTurn();
  }

  runAiTurn(): void {
    if (this.state.phase === 'finished') return;

    if (this.state.phase === 'bidding') {
      this.runBiddingAi();
      return;
    }

    if (this.state.phase === 'playing') {
      const current = this.state.currentPlayerId;
      if (current === 0) return;
      this.runPlayingAi(current);
    }
  }

  private runBiddingAi(): void {
    while (this.state.phase === 'bidding' && this.state.currentPlayerId !== 0) {
      const pid = this.state.currentPlayerId;
      const score = aiBid(this.state, pid);
      this.applyBid(pid, score);
      this.advanceBidding();
    }
  }

  private runPlayingAi(playerId: number): void {
    const decision = aiPlay(this.state, playerId);
    if (!this.validatePlay(playerId, decision.cards, decision.pass)) {
      this.applyPlay(playerId, [], true);
    } else {
      this.applyPlay(playerId, decision.cards, decision.pass);
    }

    if (this.state.phase === 'finished') return;
    this.advanceTurn();
  }

  private applyBid(playerId: number, score: 0 | 1 | 2 | 3): void {
    const player = this.state.players[playerId];
    const currentHigh = Math.max(0, ...this.state.bids.map((b) => b.score));

    let finalScore = score;
    if (score > 0 && score <= currentHigh) finalScore = 0;

    const action: BidAction = { playerId, score: finalScore };
    this.state.bids.push(action);

    const label = finalScore === 0 ? '不叫' : `${finalScore} 分`;
    this.setMessage(`${player.name} 叫分：${label}`);
  }

  private advanceBidding(): void {
    this.bidTurn += 1;

    if (this.bidTurn < 3) {
      this.state.currentPlayerId = this.biddingOrder[this.bidTurn];
      this.emit();
      return;
    }

    const highest = this.state.bids.reduce(
      (best, bid) => (bid.score > best.score ? bid : best),
      { playerId: -1, score: 0 },
    );

    if (highest.score === 0) {
      this.redeal('三家都不叫，重新发牌');
      return;
    }

    this.startPlaying(highest.playerId, highest.score);
  }

  private startPlaying(landlordId: number, bidScore: number): void {
    const landlord = this.state.players[landlordId];
    landlord.role = 'landlord';
    landlord.hand = sortCards([...landlord.hand, ...this.state.bottomCards]);

    for (const player of this.state.players) {
      if (player.id !== landlordId) player.role = 'farmer';
    }

    this.state.landlordId = landlordId;
    this.state.bidScore = bidScore;
    this.state.phase = 'playing';
    this.state.currentPlayerId = landlordId;
    this.state.lastPlay = null;
    this.state.lastPlayOwnerId = null;
    this.state.passCount = 0;
    this.setMessage(`${landlord.name} 成为地主（${bidScore} 分），请出牌`);
    this.emit();
  }

  private validatePlay(playerId: number, cards: Card[], pass: boolean): boolean {
    const player = this.state.players[playerId];
    const previous = this.state.lastPlay
      ? detectPlay(this.state.lastPlay.cards)
      : null;
    const mustLead = !previous || this.state.passCount >= 2;

    if (pass) {
      return !mustLead;
    }

    if (cards.length === 0) return false;

    const owned = new Set(player.hand.map((c) => c.id));
    if (!cards.every((c) => owned.has(c.id))) return false;

    const pattern = detectPlay(cards);
    if (!pattern) return false;

    if (mustLead) return true;
    return canBeat(pattern, previous);
  }

  private applyPlay(playerId: number, cards: Card[], pass: boolean): void {
    const player = this.state.players[playerId];

    if (pass) {
      this.state.passCount += 1;
      this.setMessage(`${player.name} 不要`);
      this.emit();
      return;
    }

    const pattern = detectPlay(cards)!;
    player.hand = removeCards(player.hand, cards);

    const action: PlayAction = { playerId, cards };
    this.state.lastPlay = action;
    this.state.lastPlayOwnerId = playerId;
    this.state.passCount = 0;

    this.setMessage(`${player.name} 出牌：${pattern.type}`);

    if (player.hand.length === 0) {
      this.state.phase = 'finished';
      this.state.winnerId = playerId;
      const role = player.role === 'landlord' ? '地主' : '农民';
      this.setMessage(`${player.name}（${role}）获胜！`);
    }

    this.emit();
  }

  private advanceTurn(): void {
    if (this.state.phase === 'finished') {
      this.emit();
      return;
    }

    this.state.currentPlayerId = (this.state.currentPlayerId + 1) % 3;

    const current = this.state.players[this.state.currentPlayerId];
    if (this.state.currentPlayerId === 0) {
      this.setMessage('轮到你出牌');
    } else {
      this.setMessage(`等待 ${current.name} 出牌…`);
    }

    this.emit();
  }

  private redeal(message: string): void {
    const seed = Date.now();
    const { hands, bottomCards } = dealCards(seed);
    this.biddingOrder = [0, 1, 2];
    this.bidTurn = 0;

    this.state = {
      phase: 'bidding',
      players: createPlayers(hands),
      bottomCards,
      landlordId: null,
      bidScore: 0,
      bids: [],
      currentPlayerId: 0,
      lastPlay: null,
      lastPlayOwnerId: null,
      passCount: 0,
      winnerId: null,
      message,
    };

    this.emit();
  }

  restart(): void {
    const engine = new GameEngine(Date.now());
    this.state = engine.getState();
    this.bidTurn = 0;
    this.biddingOrder = [0, 1, 2];
    this.setMessage('新一局开始，请叫分');
    this.emit();
  }
}
