from aiogram import Bot, Dispatcher, types
from aiogram.types import InlineKeyboardMarkup, InlineKeyboardButton
from aiogram.utils import executor
from state import games
import logging

# ----------------------------
# LOGGING
# ----------------------------
logging.basicConfig(level=logging.DEBUG)

# ----------------------------
# BOT SETUP
# ----------------------------
bot = Bot(token="8622355883:AAFI3ofvwgyULw3AUb5qtgWh2V1iZ8aKr2o")
dp = Dispatcher(bot)

# ----------------------------
# TEST: BOT ALIVE
# ----------------------------
@dp.message_handler(commands=['start'])
async def start(message: types.Message):
    await message.reply("Bot is alive ✅")

# ----------------------------
# BUILD HAND UI
# ----------------------------
def build_hand_keyboard(hand):
    kb = InlineKeyboardMarkup(row_width=4)

    for card in hand:
        kb.insert(
            InlineKeyboardButton(
                text=card,
                callback_data=f"play:{card}"
            )
        )

    kb.add(InlineKeyboardButton("🃏 Meld", callback_data="meld"))
    return kb

# ----------------------------
# START GAME
# ----------------------------
@dp.message_handler(commands=['startgame'])
async def start_game_cmd(message: types.Message):
    chat_id = message.chat.id

    # TEMP FIX (SAME USER = 2 PLAYERS)
    p1 = message.from_user.id
    p2 = p1   # 🔥 TEMP TEST FIX

    from state import create_game
    create_game(chat_id, p1, p2)

    from game_manager import start_game
    start_game(chat_id, p1, p2)

    # send hands privately
    for p in [p1, p2]:
        try:
            hand = games[chat_id]["hands"][p]
            await bot.send_message(
                p,
                "Your hand:",
                reply_markup=build_hand_keyboard(hand)
            )
        except Exception as e:
            print(f"Failed to send to {p}: {e}")

    await message.answer("Game started! 🃏")

# ----------------------------
# PLAY CARD
# ----------------------------
@dp.callback_query_handler(lambda c: c.data.startswith("play:"))
async def play_card(callback_query: types.CallbackQuery):
    user_id = callback_query.from_user.id
    chat_id = callback_query.message.chat.id
    card = callback_query.data.split(":")[1]

    game = games[chat_id]

    # check turn
    if game["turn"] != user_id:
        return await callback_query.answer("Not your turn!", show_alert=True)

    hand = game["hands"][user_id]

    if card not in hand:
        return

    hand.remove(card)
    game["table"].append(card)

    # switch turn
    players = game["players"]
    game["turn"] = players[1] if players[0] == user_id else players[0]

    await bot.send_message(chat_id, f"🃏 Played: {card}")

    await callback_query.message.edit_reply_markup(
        reply_markup=build_hand_keyboard(hand)
    )

    await callback_query.answer()

# ----------------------------
# MELD CHECK
# ----------------------------
@dp.callback_query_handler(lambda c: c.data == "meld")
async def meld_handler(callback_query: types.CallbackQuery):
    user_id = callback_query.from_user.id
    chat_id = callback_query.message.chat.id

    hand = games[chat_id]["hands"][user_id]

    from rules import is_twin, is_sequence

    if is_sequence(hand) or is_twin(hand):
        await bot.send_message(chat_id, f"🏆 Player {user_id} wins!")
    else:
        await callback_query.answer("Invalid meld!", show_alert=True)

# ----------------------------
# RUN BOT
# ----------------------------
if __name__ == "__main__":
    try:
        print("🚀 Starting bot...")
        executor.start_polling(dp, skip_updates=True)
    except Exception as e:
        print(f"❌ Bot crashed: {e}")