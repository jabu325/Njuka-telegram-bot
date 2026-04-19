from aiogram import Bot, Dispatcher, types
from aiogram.types import InlineKeyboardMarkup, InlineKeyboardButton
from aiogram.utils import executor
from state import (
    games,
    find_game_by_player,
    user_in_active_game,
    create_pending_game,
    join_pending_game,
    end_game_by_user,
)
import logging
from stickers import CARD_MAP
from config import TOKEN
from rules import is_winning_hand, can_claim_discard_to_win


# ----------------------------
# LOGGING
# ----------------------------
logging.basicConfig(level=logging.DEBUG)

# ----------------------------
# BOT SETUP
# ----------------------------
bot = Bot(token=TOKEN)
dp = Dispatcher(bot)


def format_player_name(user: types.User):
    full_name = " ".join(part for part in [user.first_name, user.last_name] if part).strip()
    return full_name or user.username or str(user.id)

# ----------------------------
# TEST: BOT ALIVE
# ----------------------------
@dp.message_handler(commands=['start'])
async def start(message: types.Message):
    await message.reply(
        "Bot is alive ✅\n\n"
        "Use /startgame to create a game, /join CODE to join one, and /stopgame to end one."
    )

# ----------------------------
# BUILD HAND UI
# ----------------------------
def build_hand_keyboard(game, user_id):
    kb = InlineKeyboardMarkup(row_width=4)
    hand = game["hands"][user_id]
    active_discard = game.get("active_discard")
    waiting_on_discard = (
        active_discard
        and active_discard["eligible_player"] == user_id
        and game["turn"] == user_id
    )
    can_discard = game["turn"] == user_id and len(hand) == 4 and not waiting_on_discard

    for card in hand:
        callback_data = f"play:{card}" if can_discard else "view_hand"
        kb.insert(
            InlineKeyboardButton(
                text=card,
                callback_data=callback_data
            )
        )

    if waiting_on_discard:
        label = f"Take {active_discard['card']}"
        if can_claim_discard_to_win(hand, active_discard["card"]):
            label += " and Win"
        kb.add(
            InlineKeyboardButton(
                label,
                callback_data="claim_discard"
            )
        )
        kb.add(InlineKeyboardButton("Draw From Deck", callback_data="draw_from_deck"))

    kb.add(InlineKeyboardButton("🃏 win", callback_data="win"))
    return kb


def build_restart_keyboard():
    kb = InlineKeyboardMarkup(row_width=1)
    kb.add(InlineKeyboardButton("🔄 Restart Game", callback_data="restart_game"))
    return kb


def get_game_context(user_id, chat_id_hint):
    # 1. Try direct lookup
    game = games.get(chat_id_hint)
    if game and user_id in game["players"]:
        return chat_id_hint, game

    # 2. Fallback: search all games
    for chat_id, game in games.items():
        if user_id in game["players"]:
            return chat_id, game

    return None, None


def get_next_player(game, user_id):
    players = game["players"]
    return players[1] if players[0] == user_id else players[0]


def get_player_name(game, player_id):
    return game.get("player_names", {}).get(player_id, str(player_id))


async def send_hand_stickers(user_id, cards, header=None):
    if header:
        await bot.send_message(user_id, header)

    for card in cards:
        sticker_id = CARD_MAP.get(card)
        if sticker_id:
            await bot.send_sticker(user_id, sticker_id)
        else:
            await bot.send_message(user_id, card)


async def send_card_sticker(user_id, card, header=None):
    if header:
        await bot.send_message(user_id, header)

    sticker_id = CARD_MAP.get(card)
    if sticker_id:
        await bot.send_sticker(user_id, sticker_id)
    else:
        await bot.send_message(user_id, card)


async def send_private_hand(user_id, game, text):
    previous_message_id = game.get("hand_message_ids", {}).get(user_id)
    if previous_message_id:
        try:
            await bot.delete_message(user_id, previous_message_id)
        except Exception:
            pass

    sent_message = await bot.send_message(
        user_id,
        text,
        reply_markup=build_hand_keyboard(game, user_id)
    )
    if sent_message is not None and hasattr(sent_message, "message_id"):
        game.setdefault("hand_message_ids", {})[user_id] = sent_message.message_id


async def start_turn_from_deck(chat_id, game, user_id):
    active_discard = game.get("active_discard")
    expired_card = active_discard["card"] if active_discard else None
    player_name = get_player_name(game, user_id)

    game["active_discard"] = None
    game["discard_pile"] = []

    drawn_card = None
    if game["deck"]:
        drawn_card = game["deck"].pop()
        game["hands"][user_id].append(drawn_card)

    if drawn_card:
        text = f"Your turn. The discard {expired_card} expired, and you drew {drawn_card}."
    else:
        text = (
            f"Your turn. The discard {expired_card} expired, and the deck is empty."
            " Play your winning hand if you have one."
        )

    await send_private_hand(user_id, game, text)
    await bot.send_message(
        chat_id,
        f"{player_name} starts their turn after the discard {expired_card} was not claimed."
    )


async def finish_game(chat_id, game, user_id, winning_hand, source_text):
    winner_name = get_player_name(game, user_id)
    game["status"] = "finished"
    game["winner"] = user_id
    game["turn"] = None
    game["active_discard"] = None
    game["discard_pile"] = []
    game["hands"][user_id] = winning_hand

    await bot.send_message(chat_id, f"🏆 {winner_name} wins! {source_text}")
    await send_hand_stickers(user_id, winning_hand, "🏆 You won! Winning hand:")
    await bot.send_message(user_id, "Game over. You won.", reply_markup=build_restart_keyboard())

    for player_id in game["players"]:
        if player_id == user_id:
            continue

        await bot.send_message(
            player_id,
            f"Game over. {winner_name} won. {source_text}",
            reply_markup=build_restart_keyboard()
        )
        await send_hand_stickers(player_id, winning_hand, "Winning hand:")

# ----------------------------
# START GAME
# ----------------------------
@dp.message_handler(commands=['startgame', 'newgame'])
async def start_game_cmd(message: types.Message):
    chat_id = message.chat.id
    p1 = message.from_user.id
    p1_name = format_player_name(message.from_user)

    if user_in_active_game(p1):
        return await message.reply("❌ You are already in an active game.")

    code = create_pending_game(chat_id, p1, p1_name)
    await message.reply(
        "🎮 Game created!\n\n"
        "Share this code so another player can join:\n\n"
        f"🔑 {code}\n\n"
        "They should message the bot with:"
    )
    await message.reply(f"/join {code}")


@dp.message_handler(commands=['join'])
async def join_game_cmd(message: types.Message):
    user_id = message.from_user.id
    args = message.get_args().strip()
    user_name = format_player_name(message.from_user)

    if not args:
        return await message.reply("Usage: /join CODE")

    if user_in_active_game(user_id):
        return await message.reply("❌ You are already in an active game.")

    code = args.upper()
    result, game = join_pending_game(code, user_id, user_name)

    if result == "NOT_FOUND":
        return await message.reply("❌ Game not found.")
    if result == "NOT_AVAILABLE":
        return await message.reply("❌ Game is not available.")
    if result == "CANNOT_JOIN_SELF":
        return await message.reply("❌ You cannot join your own game.")

    chat_id = next((gid for gid, current_game in games.items() if current_game is game), None)
    if chat_id is None:
        return await message.reply("❌ Failed to start the game.")

    from game_manager import start_game
    start_game(chat_id, game["players"][0], game["players"][1])

    await message.reply("✅ You joined the game!\n\nWaiting for hands...")

    for player_id in game["players"]:

       
        if player_id in game["players"]:
            try:
                await bot.send_message(
                    player_id,
                    "Your hand:",
                    reply_markup=build_hand_keyboard(game, player_id)
                )
            except Exception as e:
                print(f"Failed to send to {player_id}: {e}")
 # send once
    await bot.send_message(
            chat_id,
            f"🎮 Both players joined! Game started.\n{get_player_name(game, game['turn'])} goes first."
        )    

        

@dp.message_handler(commands=['stop', 'stopgame', 'endgame'])
async def stop_game_cmd(message: types.Message):
    user_id = message.from_user.id

    ctx = find_game_by_player(user_id)
    if not ctx:
        return await message.reply("❌ You are not in an active game.")

    chat_id, game = ctx

    # Capture players before deletion
    p1, p2 = game["players"]

    # Mark game as finished
    game["status"] = "finished"
    game["turn"] = None
    game["active_discard"] = None
    game["discard_pile"] = []

    # 🔥 CRITICAL: Remove game completely
    if chat_id in games:
        del games[chat_id]

    await message.reply("🛑 Game ended successfully.")

    other_player = p2 if user_id == p1 else p1

    try:
        await bot.send_message(
            other_player,
            "🛑 The game has been ended by the other player."
        )
    except Exception:
        pass
# ----------------------------
# PLAY CARD
# ----------------------------
@dp.callback_query_handler(lambda c: c.data.startswith("play:"))
async def play_card(callback_query: types.CallbackQuery):
    user_id = callback_query.from_user.id
    chat_id, game = get_game_context(user_id, callback_query.message.chat.id)
    card = callback_query.data.split(":")[1]

    if not game:
        return await callback_query.answer("Game no longer exists.", show_alert=True)

    if game["status"] != "active":
        return await callback_query.answer("This game is already finished.", show_alert=True)

    # check turn
    if game["turn"] != user_id:
        return await callback_query.answer("Not your turn!", show_alert=True)

    if game.get("active_discard"):
        return await callback_query.answer(
            "Resolve the active discard first by claiming it to win or drawing from the deck.",
            show_alert=True
        )

    hand = game["hands"][user_id]

    if card not in hand:
        return await callback_query.answer("That card is no longer in your hand.", show_alert=True)

    if len(hand) != 4:
        return await callback_query.answer(
            "You can only discard when you have 4 cards.",
            show_alert=True
        )

    hand.remove(card)
    game["discard_pile"] = [card]

    next_player = get_next_player(game, user_id)
    current_player_name = get_player_name(game, user_id)
    next_player_name = get_player_name(game, next_player)
    game["turn"] = next_player
    game["active_discard"] = {
        "card": card,
        "discarded_by": user_id,
        "eligible_player": next_player,
    }

    await callback_query.answer(f"You discarded {card}.")
    await bot.send_message(
        chat_id,
        f"{current_player_name} discarded {card}. It is active until {next_player_name} responds."
    )
    await send_private_hand(
        user_id,
        game,
        f"You discarded {card}. Waiting on {next_player_name} to claim the discard or draw from the deck."
    )
    await send_card_sticker(next_player, card, f"{current_player_name} discarded:")
    await send_private_hand(
        next_player,
        game,
        f"{card} is active. Take it if it completes your hand, or draw from the deck."
    )


@dp.callback_query_handler(lambda c: c.data == "view_hand")
async def view_hand_handler(callback_query: types.CallbackQuery):
    user_id = callback_query.from_user.id
    chat_id, game = get_game_context(user_id, callback_query.message.chat.id)

    if not game:
        return await callback_query.answer("Game no longer exists.", show_alert=True)

    if game["status"] not in {"waiting", "active"}:
        return await callback_query.answer("This game is no longer active.", show_alert=True)

    if game.get("active_discard") and game["active_discard"]["eligible_player"] == user_id and game["turn"] == user_id:
        return await callback_query.answer("Choose whether to take the discard or draw from the deck.", show_alert=True)

    if game["turn"] == user_id and len(game["hands"][user_id]) == 4:
        return await callback_query.answer("It's your turn. Choose a card to discard or press win.", show_alert=True)

    current_player_name = get_player_name(game, game["turn"]) if game.get("turn") else "the other player"
    await callback_query.answer(
        f"This is your hand. Wait for {current_player_name}.",
        show_alert=True
    )


@dp.callback_query_handler(lambda c: c.data == "claim_discard")
async def claim_discard_handler(callback_query: types.CallbackQuery):
    user_id = callback_query.from_user.id
    chat_id, game = get_game_context(user_id, callback_query.message.chat.id)

    if not game:
        return await callback_query.answer("Game no longer exists.", show_alert=True)

    active_discard = game.get("active_discard")
    if (
        game["status"] != "active"
        or not active_discard
        or active_discard["eligible_player"] != user_id
        or game["turn"] != user_id
    ):
        return await callback_query.answer("There is no active discard for you to claim.", show_alert=True)

    card = active_discard["card"]
    hand = game["hands"][user_id]
    winning_hand = hand + [card]

    if not is_winning_hand(winning_hand):
        return await callback_query.answer(
            "You can only claim the active discard if it completes the twins and followers hand.",
            show_alert=True
        )

    await callback_query.answer(f"You claimed {card}.")
    await finish_game(chat_id, game, user_id, winning_hand, f"Claimed the active discard {card}.")


@dp.callback_query_handler(lambda c: c.data == "draw_from_deck")
async def draw_from_deck_handler(callback_query: types.CallbackQuery):
    user_id = callback_query.from_user.id
    chat_id, game = get_game_context(user_id, callback_query.message.chat.id)

    if not game:
        return await callback_query.answer("Game no longer exists.", show_alert=True)

    active_discard = game.get("active_discard")
    if (
        game["status"] != "active"
        or not active_discard
        or active_discard["eligible_player"] != user_id
        or game["turn"] != user_id
    ):
        return await callback_query.answer("There is no active discard to skip.", show_alert=True)

    await callback_query.answer("Drawing from the deck.")
    await start_turn_from_deck(chat_id, game, user_id)

# ----------------------------
# win CHECK
# ----------------------------
@dp.callback_query_handler(lambda c: c.data == "win")
async def win_handler(callback_query: types.CallbackQuery):
    user_id = callback_query.from_user.id
    chat_id, game = get_game_context(user_id, callback_query.message.chat.id)

    if not game:
        return await callback_query.answer("Game no longer exists.", show_alert=True)

    hand = game["hands"][user_id]
    if is_winning_hand(hand):
        await callback_query.answer("Winning hand declared!")
        await finish_game(chat_id, game, user_id, hand, "Declared a winning hand.")
    else:
        await callback_query.answer("Invalid win!", show_alert=True)


@dp.callback_query_handler(lambda c: c.data == "restart_game")
async def restart_game_handler(callback_query: types.CallbackQuery):
    user_id = callback_query.from_user.id
    chat_id, game = get_game_context(user_id, callback_query.message.chat.id)

    if not game:
        return await callback_query.answer("No game found to restart.", show_alert=True)

    if game["status"] != "finished":
        return await callback_query.answer("You can restart only after the current game ends.", show_alert=True)

    players = game["players"]

    from game_manager import start_game
    start_game(chat_id, players[0], players[1])

    await callback_query.answer("Game restarted!")

    for player_id in players:
        await send_private_hand(player_id, game, "🔄 New game started. Your hand:")

    await bot.send_message(
        chat_id,
        f"🔄 Game restarted. {get_player_name(game, game['turn'])} goes first."
    )

# ----------------------------
# RUN BOT
# ----------------------------
if __name__ == "__main__":
    try:
        print("🚀 Starting bot...")
        executor.start_polling(dp, skip_updates=True)
    except Exception as e:
        print(f"❌ Bot crashed: {e}")
