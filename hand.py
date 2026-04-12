def sort_hand(hand):
    order = {r: i for i, r in enumerate(
        ['2','3','4','5','6','7','8','9','10','J','Q','K','A']
    )}
    return sorted(hand, key=lambda x: order[x[:-2]])


def remove_card(hand, card):
    if card in hand:
        hand.remove(card)
    return hand