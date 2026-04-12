games = {}

def create_game(chat_id, player1, player2):
    games[chat_id] = {
        "players": [player1, player2],
        "hands": {},
        "turn": player1,
        "table": [],
        "status": "waiting"
    }