import random

SUITS = ['♠️', '♥️', '♦️', '♣️']
RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A']

class Deck:
    def __init__(self):
        self.cards = [f"{r}{s}" for s in SUITS for r in RANKS]

    def shuffle(self):
        random.shuffle(self.cards)

    def deal(self, num_players=2, cards_each=7):
        dealt_hands = []
        for _ in range(num_players):
            hand = []
            for _ in range(cards_each):
                if self.cards:
                    hand.append(self.cards.pop())
            dealt_hands.append(hand)
        return dealt_hands
