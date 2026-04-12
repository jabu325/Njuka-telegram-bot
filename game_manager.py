from deck import Deck
from state import games

def start_game(chat_id, p1, p2):
    deck = Deck()
    deck.shuffle()
    hands = deck.deal()

    games[chat_id]["hands"][p1] = hands[0]
    games[chat_id]["hands"][p2] = hands[1]
    games[chat_id]["status"] = "active"