# Njuka Bot

Telegram card game bot for a 2-player "twins and followers" game.

## Setup

Use Python 3.11 with the project environment:

```bash
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
```

Set the token supplied by BotFather before starting the bot:

```bash
export TELEGRAM_BOT_TOKEN="your-token"
.venv/bin/python bot.py
```

Never commit the token or put it directly in `config.py`.

## Commands

- `/start`: health check and quick help
- `/startgame` or `/newgame`: create a new game lobby and get a join code
- `/join CODE`: join an existing lobby
- `/stopgame`, `/stop`, or `/endgame`: end the current waiting or active game

## Game Summary

- The deck is a standard 52-card deck.
- Players are judged by rank only. Suits are ignored for winning logic.
- Each player starts with 3 cards.
- Player 1 immediately gets 1 extra card, so Player 1 starts with 4 cards and Player 2 starts with 3.
- Both players can see their current hand privately from the start.
- Player 2 sees their 3-card hand before Player 1 makes the first discard.

## Winning Hand

A winning hand must contain exactly 4 cards:

- one pair of identical ranks
- two single cards whose ranks differ by exactly 1

Examples:

- `6♣️ 6♦️ 4♠️ 5♥️` is a win
- `A♠️ A♥️ 2♦️ 3♣️` is a win
- `7♠️ 7♥️ 7♦️ 8♣️` is not a win

The win check lives in [rules.py](/home/jabu/Documents/TeleG Bots/Njuka/rules.py).

## Turn Flow

1. Player 1 starts.
2. If the current player already has a winning hand, they can press `Meld`.
3. Otherwise, the current player must discard exactly 1 card.
4. That discarded card becomes the active discard for that turn only.
5. The next player sees the discarded card and must choose whether to take it or draw from the deck.
6. If the next player takes the discard, it must complete an immediate win.
7. If the discard is not taken, the next player draws 1 card from the deck.
8. The old discard then expires and cannot be claimed later.
9. Play continues clockwise.

## Priority Rule

- Only the latest discarded card is active.
- It must be claimed immediately, before play advances.
- Once the next turn moves on, that discard is gone.

This behavior is tracked with `active_discard` in [state.py](/home/jabu/Documents/TeleG Bots/Njuka/state.py) and enforced in [bot.py](/home/jabu/Documents/TeleG Bots/Njuka/bot.py).

## Sticker Behavior

Sticker use is intentionally limited so private hands are not exposed as sticker spam.

Current behavior:

- Normal hand updates are shown as text plus inline buttons.
- A player can always see their own current hand in private chat.
- When a hand is refreshed, the bot replaces the previous private hand message instead of leaving multiple old hand messages behind.
- A discarded card is shown to the next player as a sticker.
- The final winning hand is revealed as stickers when a player wins.

This means the bot does **not** send your full hand as stickers during normal play.

Sticker mapping comes from [stickers.py](/home/jabu/Documents/TeleG Bots/Njuka/stickers.py), which uses Telegram file IDs from the `CardGame8` pack.

## Lobby Model

- `/startgame` creates an in-memory lobby with a 6-character join code.
- `/join CODE` converts that lobby into a live game.
- A player cannot join their own lobby.
- A player cannot be in more than one waiting or active game at the same time.
- A waiting lobby counts as an active session for the host.
- `/stopgame` can end either a waiting lobby or a live game.

Lobby and game state are stored in memory in [state.py](/home/jabu/Documents/TeleG Bots/Njuka/state.py).

## Important Files

- [bot.py](/home/jabu/Documents/TeleG Bots/Njuka/bot.py): Telegram handlers and gameplay flow
- [rules.py](/home/jabu/Documents/TeleG Bots/Njuka/rules.py): winning-hand logic
- [state.py](/home/jabu/Documents/TeleG Bots/Njuka/state.py): in-memory lobbies and games
- [game_manager.py](/home/jabu/Documents/TeleG Bots/Njuka/game_manager.py): deck setup and initial dealing
- [deck.py](/home/jabu/Documents/TeleG Bots/Njuka/deck.py): deck creation, shuffle, and deal
- [stickers.py](/home/jabu/Documents/TeleG Bots/Njuka/stickers.py): sticker file ID mapping
- [extract_stickers.py](/home/jabu/Documents/TeleG Bots/Njuka/extract_stickers.py): regenerate sticker mapping from Telegram

## Notes

- Game state is in memory only. Restarting the bot clears waiting lobbies and active games.
- The bot currently works best in private chats because hands are sent privately to each player.
