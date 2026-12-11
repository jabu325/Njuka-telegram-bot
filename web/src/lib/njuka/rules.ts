export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"] as const;
export const SUIT_LETTERS = ["S", "H", "D", "C"] as const;

const RANK_VALUE: Record<string, number> = Object.fromEntries(RANKS.map((rank, index) => [rank, index + 1]));

const SUIT_SYMBOL: Record<string, string> = { S: "♠", H: "♥", D: "♦", C: "♣" };
const SUIT_NAME: Record<string, string> = {
  S: "spades",
  H: "hearts",
  D: "diamonds",
  C: "clubs",
};
const RANK_NAME: Record<string, string> = {
  A: "ace",
  K: "king",
  Q: "queen",
  J: "jack",
  "10": "ten",
  "9": "nine",
  "8": "eight",
  "7": "seven",
  "6": "six",
  "5": "five",
  "4": "four",
  "3": "three",
  "2": "two",
};

export type CardId = string;

export function rankOf(card: CardId): string {
  return card.slice(0, -1);
}

export function rankValue(card: CardId): number {
  return RANK_VALUE[rankOf(card)] ?? 0;
}

export function keepScore(cards: CardId[]): number {
  const freq = new Map<number, number>();
  for (const card of cards) {
    const value = rankValue(card);
    if (!value) continue;
    freq.set(value, (freq.get(value) ?? 0) + 1);
  }
  const pairs = [...freq.entries()].filter(([, count]) => count >= 2).map(([value]) => value);
  const singles = [...freq.entries()].filter(([, count]) => count === 1).map(([value]) => value).sort((a, b) => a - b);
  let score = pairs.length > 0 ? 8 : 0;
  for (let i = 0; i < singles.length; i += 1) {
    for (let j = i + 1; j < singles.length; j += 1) {
      const gap = singles[j]! - singles[i]!;
      if (gap === 1) score += 5;
      else if (gap === 2) score += 1;
    }
  }
  for (const pair of pairs) {
    for (const single of singles) {
      if (Math.abs(pair - single) === 1) score += 3;
    }
  }
  return score;
}

export function chooseDiscard(hand: CardId[]): CardId {
  let best = hand[0] ?? "";
  let bestScore = -1;
  let bestRank = -1;
  hand.forEach((card, index) => {
    const rest = hand.filter((_, cardIndex) => cardIndex !== index);
    const score = keepScore(rest);
    const rank = rankValue(card);
    if (score > bestScore || (score === bestScore && rank > bestRank)) {
      best = card;
      bestScore = score;
      bestRank = rank;
    }
  });
  return best;
}

export function suitOf(card: CardId): string {
  return card.slice(-1);
}

export function isRed(card: CardId): boolean {
  const suit = suitOf(card);
  return suit === "H" || suit === "D";
}

export function suitSymbol(card: CardId): string {
  return SUIT_SYMBOL[suitOf(card)] ?? suitOf(card);
}

export function cardLabel(card: CardId): string {
  const rank = RANK_NAME[rankOf(card)] ?? rankOf(card);
  const suit = SUIT_NAME[suitOf(card)] ?? "card";
  return `${rank} of ${suit}`;
}

export function cardFace(card: CardId): string {
  return `${rankOf(card)}${suitSymbol(card)}`;
}

export function isWinningHand(cards: CardId[]): boolean {
  if (cards.length !== 4) return false;
  const freq = new Map<number, number>();
  for (const card of cards) {
    const value = RANK_VALUE[rankOf(card)];
    if (!value) return false;
    freq.set(value, (freq.get(value) ?? 0) + 1);
  }
  const counts = [...freq.values()].sort((a, b) => b - a);
  if (counts.length !== 3 || counts[0] !== 2 || counts[1] !== 1 || counts[2] !== 1) return false;
  const singles = [...freq.entries()]
    .filter(([, count]) => count === 1)
    .map(([value]) => value)
    .sort((a, b) => a - b);
  return singles.length === 2 && singles[1] - singles[0] === 1;
}

export function sortHand(cards: CardId[]): CardId[] {
  return [...cards].sort((a, b) => {
    const byRank = (RANK_VALUE[rankOf(a)] ?? 0) - (RANK_VALUE[rankOf(b)] ?? 0);
    if (byRank !== 0) return byRank;
    return SUIT_LETTERS.indexOf(suitOf(a) as (typeof SUIT_LETTERS)[number]) -
      SUIT_LETTERS.indexOf(suitOf(b) as (typeof SUIT_LETTERS)[number]);
  });
}

export function freshDeal(): { hands: [CardId[], CardId[]]; deck: CardId[] } {
  const deal = freshDealForPlayers(2);
  return { hands: [deal.hands[0]!, deal.hands[1]!], deck: deal.deck };
}

export function freshDealForPlayers(playerCount: number): { hands: CardId[][]; deck: CardId[] } {
  const deck: CardId[] = [];
  for (const suit of SUIT_LETTERS) {
    for (const rank of ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"]) {
      deck.push(`${rank}${suit}`);
    }
  }
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const swap = deck[i];
    deck[i] = deck[j]!;
    deck[j] = swap!;
  }
  const take = () => {
    const card = deck.pop();
    if (!card) throw new Error("Deck ran out during the deal.");
    return card;
  };
  const hands = Array.from({ length: playerCount }, () => [take(), take(), take()] as CardId[]);
  hands[0]!.push(take());
  return { hands, deck };
}
