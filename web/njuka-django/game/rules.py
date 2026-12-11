import random

RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"]
SUITS = ["S", "H", "D", "C"]
RANK_VALUE = {rank: index + 1 for index, rank in enumerate(RANKS)}
SUIT_SYMBOL = {"S": "♠", "H": "♥", "D": "♦", "C": "♣"}
SUIT_NAME = {"S": "spades", "H": "hearts", "D": "diamonds", "C": "clubs"}
RANK_NAME = {
    "A": "ace",
    "K": "king",
    "Q": "queen",
    "J": "jack",
    "10": "ten",
    "9": "nine",
    "8": "eight",
    "7": "seven",
    "6": "six",
    "5": "five",
    "4": "four",
    "3": "three",
    "2": "two",
}


def rank_of(card):
    return card[:-1]


def suit_of(card):
    return card[-1]


def rank_value(card):
    return RANK_VALUE.get(rank_of(card), 0)


def is_red(card):
    return suit_of(card) in {"H", "D"}


def card_face(card):
    return f"{rank_of(card)}{SUIT_SYMBOL.get(suit_of(card), suit_of(card))}"


def card_label(card):
    return f"{RANK_NAME.get(rank_of(card), rank_of(card))} of {SUIT_NAME.get(suit_of(card), 'card')}"


def is_winning_hand(cards):
    if len(cards) != 4:
        return False
    freq = {}
    for card in cards:
        value = RANK_VALUE.get(rank_of(card))
        if not value:
            return False
        freq[value] = freq.get(value, 0) + 1
    counts = sorted(freq.values(), reverse=True)
    if counts != [2, 1, 1]:
        return False
    singles = sorted(value for value, count in freq.items() if count == 1)
    return len(singles) == 2 and singles[1] - singles[0] == 1


def sort_hand(cards):
    return sorted(cards, key=lambda card: (rank_value(card), SUITS.index(suit_of(card)) if suit_of(card) in SUITS else 9))


def keep_score(cards):
    freq = {}
    for card in cards:
        value = rank_value(card)
        if not value:
            continue
        freq[value] = freq.get(value, 0) + 1
    pairs = [value for value, count in freq.items() if count >= 2]
    singles = sorted(value for value, count in freq.items() if count == 1)
    score = 8 if pairs else 0
    for index, left in enumerate(singles):
        for right in singles[index + 1 :]:
            gap = right - left
            if gap == 1:
                score += 5
            elif gap == 2:
                score += 1
    for pair in pairs:
        for single in singles:
            if abs(pair - single) == 1:
                score += 3
    return score


def choose_discard(hand):
    best = hand[0]
    best_score = -1
    best_rank = -1
    for index, card in enumerate(hand):
        rest = [held for held_index, held in enumerate(hand) if held_index != index]
        score = keep_score(rest)
        rank = rank_value(card)
        if score > best_score or (score == best_score and rank > best_rank):
            best = card
            best_score = score
            best_rank = rank
    return best


def fresh_deal():
    hands, deck = fresh_deal_for_players(2)
    return hands[0], hands[1], deck


def fresh_deal_for_players(player_count):
    deck = [f"{rank}{suit}" for suit in SUITS for rank in ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"]]
    random.shuffle(deck)
    hands = [[deck.pop(), deck.pop(), deck.pop()] for _ in range(player_count)]
    hands[0].append(deck.pop())
    return hands, deck
