import { isRedSuit, rankLabel, suitSymbol } from '../game/cards';
import { GameEngine } from '../game/gameEngine';
import { detectPlay, findHints, playTypeLabel } from '../game/plays';
import type { Card, GameState } from '../game/types';

export function mountApp(root: HTMLElement): void {
  const engine = new GameEngine();
  let state = engine.getState();
  const selected = new Set<string>();
  let aiTimer: number | null = null;

  root.innerHTML = `
    <div class="app">
      <header class="header">
        <h1>斗地主</h1>
        <p class="subtitle">Web 单机版 · 你 vs 2 电脑</p>
      </header>
      <main class="table">
        <section class="opponent opponent-left">
          <div class="player-badge" id="badge-left"></div>
          <div class="card-count" id="count-left"></div>
          <div class="avatar">🤖</div>
        </section>
        <section class="opponent opponent-right">
          <div class="player-badge" id="badge-right"></div>
          <div class="card-count" id="count-right"></div>
          <div class="avatar">🤖</div>
        </section>
        <section class="center-area">
          <div class="bottom-cards" id="bottom-cards"></div>
          <div class="last-play" id="last-play"></div>
          <div class="status-bar" id="status-bar"></div>
        </section>
        <section class="player-area">
          <div class="player-badge human" id="badge-human">你</div>
          <div class="hand" id="hand"></div>
          <div class="actions" id="actions"></div>
        </section>
      </main>
      <footer class="footer">
        <button class="btn secondary" id="btn-restart">新一局</button>
        <span class="hint-text">点击手牌选择，再点「出牌」；叫分阶段选择不叫或 1/2/3 分</span>
      </footer>
    </div>
  `;

  const els = {
    badgeLeft: root.querySelector('#badge-left') as HTMLElement,
    badgeRight: root.querySelector('#badge-right') as HTMLElement,
    badgeHuman: root.querySelector('#badge-human') as HTMLElement,
    countLeft: root.querySelector('#count-left') as HTMLElement,
    countRight: root.querySelector('#count-right') as HTMLElement,
    bottomCards: root.querySelector('#bottom-cards') as HTMLElement,
    lastPlay: root.querySelector('#last-play') as HTMLElement,
    statusBar: root.querySelector('#status-bar') as HTMLElement,
    hand: root.querySelector('#hand') as HTMLElement,
    actions: root.querySelector('#actions') as HTMLElement,
    restart: root.querySelector('#btn-restart') as HTMLButtonElement,
  };

  const clearAiTimer = () => {
    if (aiTimer !== null) {
      window.clearTimeout(aiTimer);
      aiTimer = null;
    }
  };

  const scheduleAi = () => {
    clearAiTimer();
    aiTimer = window.setTimeout(() => {
      engine.runAiTurn();
      scheduleAi();
    }, 700);
  };

  const renderCard = (card: Card, mini = false): string => {
    const red = isRedSuit(card.suit);
    const joker = card.suit === 'joker';
    return `
      <div class="card ${red ? 'red' : 'black'} ${joker ? 'joker' : ''} ${mini ? 'mini' : ''}" data-id="${card.id}">
        <span class="rank">${rankLabel(card.rank)}</span>
        <span class="suit">${suitSymbol(card.suit)}</span>
      </div>
    `;
  };

  const render = () => {
    const left = state.players[1];
    const right = state.players[2];
    const human = state.players[0];

    els.badgeLeft.textContent = `${left.name}${roleTag(left)}`;
    els.badgeRight.textContent = `${right.name}${roleTag(right)}`;
    els.badgeHuman.textContent = `你${roleTag(human)}`;
    els.countLeft.textContent = `${left.hand.length} 张`;
    els.countRight.textContent = `${right.hand.length} 张`;

    els.bottomCards.innerHTML = `
      <span class="label">底牌</span>
      ${state.bottomCards.map((c) => renderCard(c, true)).join('')}
      ${state.landlordId !== null ? `<span class="bid-score">${state.bidScore} 分</span>` : ''}
    `;

    if (state.lastPlay && state.lastPlay.cards.length > 0) {
      const pattern = detectPlay(state.lastPlay.cards);
      const owner = state.players[state.lastPlay.playerId].name;
      els.lastPlay.innerHTML = `
        <div class="play-owner">${owner}</div>
        <div class="play-cards">
          ${state.lastPlay.cards.map((c) => renderCard(c, true)).join('')}
        </div>
        <div class="play-type">${pattern ? playTypeLabel(pattern.type) : ''}</div>
      `;
    } else {
      els.lastPlay.innerHTML = '<div class="play-empty">等待出牌</div>';
    }

    els.statusBar.innerHTML = `
      <span class="phase">${phaseLabel(state)}</span>
      <span class="message">${state.message}</span>
    `;

    els.hand.innerHTML = human.hand
      .map((card) => {
        const selectedClass = selected.has(card.id) ? 'selected' : '';
        return `<button type="button" class="hand-card ${selectedClass}" data-id="${card.id}" aria-label="${rankLabel(card.rank)}">
          ${renderCard(card)}
        </button>`;
      })
      .join('');

    renderActions();
  };

  const roleTag = (player: GameState['players'][number]): string => {
    if (!player.role) return '';
    return player.role === 'landlord' ? ' · 地主' : ' · 农民';
  };

  const phaseLabel = (s: GameState): string => {
    if (s.phase === 'bidding') return '叫分阶段';
    if (s.phase === 'playing') return '出牌阶段';
    return '游戏结束';
  };

  const renderActions = () => {
    if (state.phase === 'finished') {
      els.actions.innerHTML = `<button class="btn primary" id="btn-new-game">再来一局</button>`;
      root.querySelector('#btn-new-game')?.addEventListener('click', () => {
        selected.clear();
        engine.restart();
      });
      return;
    }

    if (state.phase === 'bidding' && state.currentPlayerId === 0) {
      els.actions.innerHTML = `
        <button class="btn secondary" data-bid="0">不叫</button>
        <button class="btn primary" data-bid="1">1 分</button>
        <button class="btn primary" data-bid="2">2 分</button>
        <button class="btn primary" data-bid="3">3 分</button>
      `;
      return;
    }

    if (state.phase === 'playing' && state.currentPlayerId === 0) {
      const previous = state.lastPlay ? detectPlay(state.lastPlay.cards) : null;
      const mustLead = !previous || state.passCount >= 2;
      els.actions.innerHTML = `
        <button class="btn secondary" id="btn-hint">提示</button>
        ${mustLead ? '' : '<button class="btn secondary" id="btn-pass">不要</button>'}
        <button class="btn primary" id="btn-play">出牌</button>
      `;
      return;
    }

    els.actions.innerHTML = `<span class="waiting">请等待其他玩家…</span>`;
  };

  els.hand.addEventListener('click', (event) => {
    const target = (event.target as HTMLElement).closest('.hand-card') as HTMLElement | null;
    if (!target || state.phase !== 'playing' || state.currentPlayerId !== 0) return;

    const id = target.dataset.id!;
    if (selected.has(id)) selected.delete(id);
    else selected.add(id);
    render();
  });

  els.actions.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;

    const bid = target.dataset.bid;
    if (bid !== undefined && state.phase === 'bidding') {
      engine.humanBid(Number(bid) as 0 | 1 | 2 | 3);
      scheduleAi();
      return;
    }

    if (target.id === 'btn-pass') {
      selected.clear();
      engine.humanPlay([]);
      scheduleAi();
      return;
    }

    if (target.id === 'btn-play') {
      const human = state.players[0];
      const cards = human.hand.filter((c) => selected.has(c.id));
      engine.humanPlay(cards);
      selected.clear();
      scheduleAi();
      return;
    }

    if (target.id === 'btn-hint') {
      const human = state.players[0];
      const previous = state.lastPlay ? detectPlay(state.lastPlay.cards) : null;
      const mustLead = !previous || state.passCount >= 2;
      const hints = findHints(human.hand, mustLead ? null : previous);
      if (hints.length > 0) {
        selected.clear();
        hints[0].forEach((c) => selected.add(c.id));
        render();
      }
    }
  });

  els.restart.addEventListener('click', () => {
    selected.clear();
    engine.restart();
    scheduleAi();
  });

  engine.subscribe((event) => {
    if (event.type === 'state') {
      state = event.state;
      render();
    }
  });

  render();
  scheduleAi();
}
