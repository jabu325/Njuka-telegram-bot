//#region node_modules/.nitro/vite/services/ssr/assets/rules-B2Ifqrra.js
var RANKS = [
	"A",
	"2",
	"3",
	"4",
	"5",
	"6",
	"7",
	"8",
	"9",
	"10",
	"J",
	"Q",
	"K"
];
var SUIT_LETTERS = [
	"S",
	"H",
	"D",
	"C"
];
var RANK_VALUE = Object.fromEntries(RANKS.map((rank, index) => [rank, index + 1]));
var SUIT_SYMBOL = {
	S: "♠",
	H: "♥",
	D: "♦",
	C: "♣"
};
var SUIT_NAME = {
	S: "spades",
	H: "hearts",
	D: "diamonds",
	C: "clubs"
};
var RANK_NAME = {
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
	"2": "two"
};
function rankOf(card) {
	return card.slice(0, -1);
}
function suitOf(card) {
	return card.slice(-1);
}
function isRed(card) {
	const suit = suitOf(card);
	return suit === "H" || suit === "D";
}
function suitSymbol(card) {
	return SUIT_SYMBOL[suitOf(card)] ?? suitOf(card);
}
function cardLabel(card) {
	return `${RANK_NAME[rankOf(card)] ?? rankOf(card)} of ${SUIT_NAME[suitOf(card)] ?? "card"}`;
}
function cardFace(card) {
	return `${rankOf(card)}${suitSymbol(card)}`;
}
function isWinningHand(cards) {
	if (cards.length !== 4) return false;
	const freq = /* @__PURE__ */ new Map();
	for (const card of cards) {
		const value = RANK_VALUE[rankOf(card)];
		if (!value) return false;
		freq.set(value, (freq.get(value) ?? 0) + 1);
	}
	const counts = [...freq.values()].sort((a, b) => b - a);
	if (counts.length !== 3 || counts[0] !== 2 || counts[1] !== 1 || counts[2] !== 1) return false;
	const singles = [...freq.entries()].filter(([, count]) => count === 1).map(([value]) => value).sort((a, b) => a - b);
	return singles.length === 2 && singles[1] - singles[0] === 1;
}
function sortHand(cards) {
	return [...cards].sort((a, b) => {
		const byRank = (RANK_VALUE[rankOf(a)] ?? 0) - (RANK_VALUE[rankOf(b)] ?? 0);
		if (byRank !== 0) return byRank;
		return SUIT_LETTERS.indexOf(suitOf(a)) - SUIT_LETTERS.indexOf(suitOf(b));
	});
}
function freshDeal() {
	const deck = [];
	for (const suit of SUIT_LETTERS) for (const rank of [
		"2",
		"3",
		"4",
		"5",
		"6",
		"7",
		"8",
		"9",
		"10",
		"J",
		"Q",
		"K",
		"A"
	]) deck.push(`${rank}${suit}`);
	for (let i = deck.length - 1; i > 0; i -= 1) {
		const j = Math.floor(Math.random() * (i + 1));
		const swap = deck[i];
		deck[i] = deck[j];
		deck[j] = swap;
	}
	const take = () => {
		const card = deck.pop();
		if (!card) throw new Error("Deck ran out during the deal.");
		return card;
	};
	const opener = [
		take(),
		take(),
		take()
	];
	const other = [
		take(),
		take(),
		take()
	];
	opener.push(take());
	return {
		hands: [opener, other],
		deck
	};
}
//#endregion
export { isWinningHand as a, suitSymbol as c, isRed as i, cardLabel as n, rankOf as o, freshDeal as r, sortHand as s, cardFace as t };
