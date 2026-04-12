def is_twin(cards):
    return len(cards) == 2 and cards[0][:-2] == cards[1][:-2]


def is_sequence(cards):
    ranks_order = ['2','3','4','5','6','7','8','9','10','J','Q','K','A']
    values = [c[:-2] for c in cards]

    indices = [ranks_order.index(v) for v in values]

    return sorted(indices) == list(range(min(indices), max(indices)+1)) and len(cards) >= 3