from deck import Deck
from state import games

def start_game(chat_id, p1, p2):
    deck = Deck()
    deck.shuffle()
    hands = deck.deal(num_players=2, cards_each=3)
    # First player (p1) draws one more card
    if deck.cards:
        hands[0].append(deck.cards.pop())

    games[chat_id]["hands"][p1] = hands[0]
    games[chat_id]["hands"][p2] = hands[1]
    games[chat_id]["turn"] = p1
    games[chat_id]["deck"] = deck.cards
    games[chat_id]["discard_pile"] = []
    games[chat_id]["active_discard"] = None
    games[chat_id]["winner"] = None
    games[chat_id]["status"] = "active"
