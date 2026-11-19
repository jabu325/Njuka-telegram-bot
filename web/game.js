const SUITS = [
  { symbol: '♠', color: 'black' },
  { symbol: '♥', color: 'red' },
  { symbol: '♦', color: 'red' },
  { symbol: '♣', color: 'black' },
];

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

const state = {
  players: { 1: [], 2: [] },
  turn: 1,
  deck: [],
  discard: null,
  activeDiscard: null,
  winner: null,
  lastMessage: 'Round ready.',
  revealHand: [],
};

const playerNames = {
  1: 'Player 1',
  2: 'Player 2',
};

const els = {
  turnIndicator: document.getElementById('turn-indicator'),
  statusMessage: document.getElementById('status-message'),
  deckCount: document.getElementById('deck-count'),
  discardCard: document.getElementById('discard-card'),
  hand1: document.getElementById('hand-1'),
  hand2: document.getElementById('hand-2'),
  newGameBtn: document.getElementById('new-game-btn'),
  drawBtn: document.getElementById('draw-btn'),
  winBtn: document.getElementById('win-btn'),
  takeDiscardBtn: document.getElementById('take-discard-btn'),
  player1Panel: document.getElementById('player-1-panel'),
  player2Panel: document.getElementById('player-2-panel'),
  player1Badge: document.getElementById('player-1-badge'),
  player2Badge: document.getElementById('player-2-badge'),
  player1Name: document.getElementById('player-1-name'),
  player2Name: document.getElementById('player-2-name'),
  animationLayer: document.getElementById('animation-layer'),
};

function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        rank,
        suit: suit.symbol,
        color: suit.color,
        value: `${rank}${suit.symbol}`,
      });
    }
  }
  return deck;
}

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function cardRankValue(card) {
  const rankOrder = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  return rankOrder.indexOf(card.rank) + 1;
}

function getCardRankValue(card) {
  return card.rank === 'A' ? 1 : card.rank === 'K' ? 13 : card.rank;
}

function rankKey(card) {
  return card.rank;
}

function isWinningHand(cards) {
  if (cards.length !== 4) return false;

  const values = cards.map(cardRankValue);
  const freq = {};

  values.forEach((value) => {
    freq[value] = (freq[value] || 0) + 1;
  });

  const counts = Object.values(freq).sort((a, b) => b - a);
  if (counts.join(',') !== '2,1,1') return false;

  const singles = Object.entries(freq)
    .filter(([, count]) => count === 1)
    .map(([value]) => Number(value));

  if (singles.length !== 2) return false;
  return Math.abs(singles[0] - singles[1]) === 1;
}

function getOpponent(playerId) {
  return playerId === 1 ? 2 : 1;
}

function getCurrentPlayerName() {
  return playerNames[state.turn];
}

function formatCard(card) {
  return `${card.rank}${card.suit}`;
}

function cardElement(card, playable = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `card ${card.color === 'red' ? 'red' : ''} ${playable ? 'playable' : 'inactive'}`;
  button.dataset.card = formatCard(card);
  button.setAttribute('aria-label', formatCard(card));

  const rankTop = document.createElement('span');
  rankTop.className = 'card-rank';
  rankTop.textContent = card.rank;

  const suit = document.createElement('span');
  suit.className = 'card-suit';
  suit.textContent = card.suit;

  const rankBottom = document.createElement('span');
  rankBottom.className = 'card-rank-bottom';
  rankBottom.textContent = card.rank;

  button.append(rankTop, suit, rankBottom);
  return button;
}

function setMessage(message) {
  state.lastMessage = message;
  els.statusMessage.textContent = message;
}

function renderPlayerArea(playerId) {
  const container = playerId === 1 ? els.hand1 : els.hand2;
  const panel = playerId === 1 ? els.player1Panel : els.player2Panel;
  const badge = playerId === 1 ? els.player1Badge : els.player2Badge;
  const isActive = state.turn === playerId && state.winner === null;

  panel.classList.toggle('active', isActive);
  badge.textContent = isActive ? 'Turn' : 'Waiting';

  container.innerHTML = '';
  const cards = state.players[playerId] || [];

  if (cards.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-hand';
    empty.textContent = 'No cards';
    container.appendChild(empty);
    return;
  }

  const canDiscard = state.turn === playerId && state.winner === null && cards.length === 4 && !state.activeDiscard;

  cards.forEach((card) => {
    const el = cardElement(card, canDiscard);

    if (canDiscard) {
      el.addEventListener('click', () => {
        discardCard(card, playerId);
      });
    }

    container.appendChild(el);
  });
}

function renderBoard() {
  const deckCards = state.deck.length;
  els.deckCount.textContent = String(deckCards);

  if (state.discard) {
    const card = state.discard;
    els.discardCard.textContent = formatCard(card);
    els.discardCard.classList.toggle('red', card.color === 'red');
  } else {
    els.discardCard.textContent = '—';
    els.discardCard.classList.remove('red');
  }

  els.turnIndicator.textContent = state.winner
    ? `Winner: ${playerNames[state.winner]}`
    : `${playerNames[state.turn]} to play`;

  const currentHasWinning = isWinningHand(state.players[state.turn] || []);
  const canTakeDiscard = state.activeDiscard && state.activeDiscard.eligible === state.turn;

  els.drawBtn.disabled = !(state.activeDiscard && state.activeDiscard.eligible === state.turn) || state.winner !== null;
  els.winBtn.disabled = !(state.turn && currentHasWinning && state.winner === null);
  els.takeDiscardBtn.disabled = !(state.activeDiscard && state.activeDiscard.eligible === state.turn) || state.winner !== null;

  renderPlayerArea(1);
  renderPlayerArea(2);

  if (state.winner) {
    revealWinnerHand(state.winner);
  }
}

function revealWinnerHand(playerId) {
  const winnerHand = state.players[playerId];
  if (!winnerHand || winnerHand.length === 0) return;

  const winnerPanel = playerId === 1 ? els.hand1 : els.hand2;
  const cards = winnerPanel.querySelectorAll('.card');
  cards.forEach((cardEl, index) => {
    cardEl.classList.add('reveal-burst');
    cardEl.style.animationDelay = `${index * 70}ms`;
  });
}

function animateCardMove(card, startRect, endRect, duration = 800) {
  const flyingCard = document.createElement('div');
  flyingCard.className = `flying-card ${card.color === 'red' ? 'red' : ''}`;
  flyingCard.textContent = card.rank;

  const suit = document.createElement('span');
  suit.textContent = card.suit;
  suit.style.display = 'block';
  suit.style.fontSize = '2.2rem';
  flyingCard.appendChild(suit);

  const layer = els.animationLayer;
  const leftStart = startRect.left + window.scrollX;
  const topStart = startRect.top + window.scrollY;
  const leftEnd = endRect.left + window.scrollX;
  const topEnd = endRect.top + window.scrollY;

  flyingCard.style.left = `${leftStart}px`;
  flyingCard.style.top = `${topStart}px`;
  flyingCard.style.transform = 'rotate(0deg) scale(1)';

  layer.appendChild(flyingCard);

  requestAnimationFrame(() => {
    flyingCard.style.left = `${leftEnd}px`;
    flyingCard.style.top = `${topEnd}px`;
    flyingCard.style.transform = 'rotate(18deg) scale(0.9)';
  });

  setTimeout(() => {
    flyingCard.remove();
  }, duration);
}

function discardCard(card, playerId) {
  if (state.winner) return;
  if (state.turn !== playerId) return;
  if (!state.players[playerId].includes(card)) return;
  if (state.players[playerId].length !== 4) return;
  if (state.activeDiscard) return;

  const currentHand = state.players[playerId];
  const index = currentHand.findIndex((c) => c.value === card.value);
  if (index === -1) return;

  currentHand.splice(index, 1);
  const nextPlayer = getOpponent(playerId);
  const startRect = document.querySelector(`[data-card="${formatCard(card)}"]`)?.getBoundingClientRect();
  const endRect = document.getElementById('discard-pile').getBoundingClientRect();

  state.discard = card;
  state.turn = nextPlayer;
  state.activeDiscard = {
    card,
    owner: playerId,
    eligible: nextPlayer,
  };

  setMessage(`${playerNames[playerId]} discarded ${formatCard(card)}.`);

  if (startRect && endRect) {
    animateCardMove(card, startRect, endRect, 780);
  }

  renderBoard();
}

function drawFromDeck() {
  if (!state.activeDiscard) return;
  if (state.activeDiscard.eligible !== state.turn) return;
  if (state.winner) return;

  const currentPlayer = state.turn;
  const drawn = state.deck.pop();

  if (drawn) {
    state.players[currentPlayer].push(drawn);
    const deckRect = document.getElementById('deck-pile').getBoundingClientRect();
    const handRect = document.getElementById(`hand-${currentPlayer}`)?.getBoundingClientRect();

    if (handRect) {
      animateCardMove(drawn, deckRect, handRect, 700);
    }

    setMessage(`${playerNames[currentPlayer]} drew ${formatCard(drawn)} from the deck.`);
  } else {
    setMessage(`${playerNames[currentPlayer]} drew from an empty deck.`);
  }

  state.activeDiscard = null;
  renderBoard();
}

function takeDiscard() {
  if (!state.activeDiscard) return;
  if (state.activeDiscard.eligible !== state.turn) return;
  if (state.winner) return;

  const playerId = state.turn;
  const winningHand = [...state.players[playerId], state.activeDiscard.card];

  if (!isWinningHand(winningHand)) {
    setMessage('That discard does not complete a winning hand.');
    return;
  }

  state.players[playerId].push(state.activeDiscard.card);
  state.winner = playerId;
  state.revealHand = winningHand;
  state.activeDiscard = null;
  state.discard = null;
  setMessage(`${playerNames[playerId]} revealed a winning hand!`);
  renderBoard();
}

function revealCurrentHand() {
  if (state.winner) return;
  const playerId = state.turn;
  const hand = state.players[playerId] || [];

  if (!isWinningHand(hand)) {
    setMessage('This hand is not a valid win yet.');
    return;
  }

  state.winner = playerId;
  state.revealHand = [...hand];
  setMessage(`${playerNames[playerId]} revealed a winning hand!`);
  renderBoard();
}

function startNewGame() {
  const deck = shuffle(createDeck());
  const p1 = deck.splice(0, 3);
  const p2 = deck.splice(0, 3);

  p1.push(deck.pop());

  state.players = {
    1: p1,
    2: p2,
  };
  state.turn = 1;
  state.deck = deck;
  state.discard = null;
  state.activeDiscard = null;
  state.winner = null;
  state.revealHand = [];
  setMessage('Round ready. Player 1 opens the hand.');
  renderBoard();
}

els.newGameBtn.addEventListener('click', startNewGame);
els.drawBtn.addEventListener('click', drawFromDeck);
els.takeDiscardBtn.addEventListener('click', takeDiscard);
els.winBtn.addEventListener('click', revealCurrentHand);

startNewGame();
