import random
import string


games = {}
pending_games = {}

def create_game(chat_id, player1, player2, code=None, player_names=None):
    games[chat_id] = {
        "code": code,
        "players": [player1, player2],
        "player_names": player_names or {},
        "hands": {},
        "hand_message_ids": {},
        "turn": player1,
        "deck": [],
        "discard_pile": [],
        "active_discard": None,
        "winner": None,
        "status": "waiting"
    }


def find_game_by_player(player_id):
    for chat_id, game in games.items():
        if player_id in game["players"] and game["status"] in {"waiting", "active", "finished"}:
            return chat_id, game
    return None, None


def generate_game_code(length=6):
    return "".join(random.choices(string.ascii_uppercase + string.digits, k=length))


def generate_unique_game_code():
    code = generate_game_code()
    while code in pending_games or any(game.get("code") == code for game in games.values()):
        code = generate_game_code()
    return code


def user_in_active_game(player_id):
    for lobby in pending_games.values():
        if lobby["player1"] == player_id and lobby["status"] == "waiting":
            return True

    _, game = find_game_by_player(player_id)
    return game is not None and game["status"] in {"waiting", "active"}


def create_pending_game(chat_id, player1, player1_name):
    code = generate_unique_game_code()
    pending_games[code] = {
        "chat_id": chat_id,
        "player1": player1,
        "player_names": {
            player1: player1_name,
        },
        "status": "waiting",
    }
    return code


def join_pending_game(code, player2, player2_name):
    lobby = pending_games.get(code)
    if not lobby:
        return "NOT_FOUND", None

    if lobby["status"] != "waiting":
        return "NOT_AVAILABLE", None

    if lobby["player1"] == player2:
        return "CANNOT_JOIN_SELF", None

    chat_id = lobby["chat_id"]
    player_names = dict(lobby["player_names"])
    player_names[player2] = player2_name
    create_game(chat_id, lobby["player1"], player2, code=code, player_names=player_names)
    pending_games.pop(code, None)
    return "SUCCESS", games[chat_id]


def end_game_by_user(player_id):
    for code, lobby in list(pending_games.items()):
        if lobby["player1"] == player_id and lobby["status"] == "waiting":
            pending_games.pop(code, None)
            return {
                "type": "pending",
                "code": code,
                "player1_id": lobby["player1"],
                "player2_id": None,
            }

    for chat_id, game in games.items():
        if player_id in game["players"] and game["status"] in {"waiting", "active", "finished"}:
            game["status"] = "ended"
            game["turn"] = None
            game["active_discard"] = None
            game["discard_pile"] = []
            return {
                "type": "game",
                "chat_id": chat_id,
                "code": game.get("code"),
                "player1_id": game["players"][0],
                "player2_id": game["players"][1] if len(game["players"]) > 1 else None,
            }

    return None
