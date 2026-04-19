from collections import Counter


RANKS_ORDER = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"]
RANK_TO_VALUE = {rank: index + 1 for index, rank in enumerate(RANKS_ORDER)}
SUITS = ("♠️", "♥️", "♦️", "♣️")


def card_rank(card):
    for suit in SUITS:
        if card.endswith(suit):
            return card[: -len(suit)]
    return card


def card_value(card):
    return RANK_TO_VALUE[card_rank(card)]


def is_winning_hand(cards):
    """
    Winning hand = exactly four cards made of:
    - one pair of identical ranks
    - two single cards whose ranks differ by exactly one
    """
    if len(cards) != 4:
        return False

    values = [card_value(card) for card in cards]
    freq = Counter(values)
    counts = sorted(freq.values(), reverse=True)

    if counts != [2, 1, 1]:
        return False

    singletons = sorted(value for value, count in freq.items() if count == 1)
    return len(singletons) == 2 and singletons[1] - singletons[0] == 1


def can_claim_discard_to_win(hand, discard_card):
    return is_winning_hand(hand + [discard_card])


def is_twin(cards):
    return len(cards) == 2 and card_rank(cards[0]) == card_rank(cards[1])


def is_sequence(cards):
    if len(cards) < 2:
        return False

    values = sorted(card_value(card) for card in cards)
    return values == list(range(values[0], values[-1] + 1))
