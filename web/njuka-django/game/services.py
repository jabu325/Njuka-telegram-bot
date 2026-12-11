import re
import secrets
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from game.models import Game, Seat
from game.rules import card_face, choose_discard, fresh_deal, fresh_deal_for_players, is_winning_hand

ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


class GameError(Exception):
    pass


def clean_name(raw):
    name = re.sub(r"\s+", " ", (raw or "")).strip()
    name = re.sub(r"[^\w '.-]", "", name, flags=re.UNICODE).strip()[:18]
    return name or "Player"


def _code():
    return "".join(secrets.choice(ALPHABET) for _ in range(6))


def _drop_one(hand, card):
    removed = False
    kept = []
    for held in hand:
        if not removed and held == card:
            removed = True
            continue
        kept.append(held)
    return kept


def _save(game, **fields):
    for key, value in fields.items():
        setattr(game, key, value)
    game.version += 1
    game.save()


def settle_bot(game_id):
    lead = ""
    for _ in range(4):
        with transaction.atomic():
            game = Game.objects.select_for_update().get(pk=game_id)
            bot = game.seats.filter(is_bot=True).first()
            if not bot or game.status != "active" or game.turn_seat != bot.seat:
                return
            hand = list(bot.hand)
            if is_winning_hand(hand):
                _save(
                    game,
                    status="finished",
                    turn_seat=None,
                    active_card="",
                    discarded_by=None,
                    winner_seat=bot.seat,
                    notice=f"{bot.display_name} declared a winning hand.",
                )
                return
            if game.active_card:
                if is_winning_hand(hand + [game.active_card]):
                    bot.hand = hand + [game.active_card]
                    bot.save(update_fields=["hand"])
                    _save(
                        game,
                        status="finished",
                        turn_seat=None,
                        active_card="",
                        discarded_by=None,
                        winner_seat=bot.seat,
                        notice=f"{bot.display_name} took {card_face(game.active_card)} and won.",
                    )
                    return
                deck = list(game.deck)
                drawn = deck.pop() if deck else None
                if drawn:
                    bot.hand = hand + [drawn]
                    bot.save(update_fields=["hand"])
                    _save(game, deck=deck, active_card="", discarded_by=None, notice=game.notice)
                    lead = f"{bot.display_name} drew {card_face(drawn)}."
                    continue
                _save(
                    game,
                    status="finished",
                    turn_seat=None,
                    active_card="",
                    discarded_by=None,
                    winner_seat=None,
                    deck=deck,
                    notice="The deck is empty, so the deal ends with no winner.",
                )
                return
            if len(hand) != 4:
                return
            card = choose_discard(hand)
            bot.hand = _drop_one(hand, card)
            bot.save(update_fields=["hand"])
            other = 0 if bot.seat == 1 else 1
            notice = (
                f"{lead} Then threw {card_face(card)}."
                if lead
                else f"{bot.display_name} threw {card_face(card)}. Take it only if it wins, or draw."
            )
            _save(
                game,
                turn_seat=other,
                active_card=card,
                discarded_by=bot.seat,
                notice=notice,
            )
            return


def _deal_into(game, first_name, second_name, second_is_bot):
    opener, other, deck = fresh_deal()
    game.status = "active"
    game.turn_seat = 0
    game.deck = deck
    game.active_card = ""
    game.discarded_by = None
    game.winner_seat = None
    game.notice = f"{first_name} opens. Throw one card, or declare if the hand already wins."
    game.version += 1
    game.save()
    first = game.seats.get(seat=0)
    first.hand = opener
    first.save(update_fields=["hand"])
    second = game.seats.filter(seat=1).first()
    if second is None:
        second = Seat(game=game, seat=1, display_name=second_name, secret=secrets.token_hex(24), is_bot=second_is_bot)
    second.display_name = second_name
    second.hand = other
    second.is_bot = second_is_bot
    second.save()
    return first


def create_versus_bot(name):
    name = clean_name(name)
    for _ in range(5):
        try:
            with transaction.atomic():
                game = Game.objects.create(code=_code(), status="active")
                Seat.objects.create(
                    game=game,
                    seat=0,
                    display_name=name,
                    secret=secrets.token_hex(24),
                    hand=[],
                )
                seat = _deal_into(game, name, "Grok", True)
            return seat
        except Exception as error:
            if "unique" not in str(error).lower():
                raise
    raise GameError("Could not open a table. Try again.")


def create_lobby(name):
    name = clean_name(name)
    for _ in range(5):
        try:
            with transaction.atomic():
                game = Game.objects.create(code=_code(), status="waiting", notice="Waiting for the second player.")
                seat = Seat.objects.create(
                    game=game,
                    seat=0,
                    display_name=name,
                    secret=secrets.token_hex(24),
                    hand=[],
                )
            return seat
        except Exception as error:
            if "unique" not in str(error).lower():
                raise
    raise GameError("Could not open a table. Try again.")


def create_group_lobby(name):
    name = clean_name(name)
    for _ in range(5):
        try:
            with transaction.atomic():
                game = Game.objects.create(code=_code(), status="waiting", mode="group", max_players=4, notice="Waiting for players.")
                seat = Seat.objects.create(game=game, seat=0, display_name=name, secret=secrets.token_hex(24), hand=[])
            return seat
        except Exception as error:
            if "unique" not in str(error).lower():
                raise
    raise GameError("Could not open a group game. Try again.")


def start_group_game(secret):
    seat, game = _locked_actor(secret)
    if game.mode != "group":
        raise GameError("Only group games can use group start.")
    if seat.seat != 0:
        raise GameError("Only the host can start the game.")
    if game.status != "waiting":
        raise GameError("This game has already started.")
    players = list(game.seats.order_by("seat"))
    if len(players) < 2:
        raise GameError("At least two players are needed to start.")
    hands, deck = fresh_deal_for_players(len(players))
    for index, player in enumerate(players):
        player.hand = hands[index]
        player.save(update_fields=["hand"])
    _save(game, status="active", turn_seat=0, deck=deck, active_card="", discarded_by=None, winner_seat=None,
          notice=f"{players[0].display_name} opens. Throw one card, or declare if the hand already wins.")


def join_lobby(code, name):
    name = clean_name(name)
    code = re.sub(r"[^A-Z0-9]", "", (code or "").upper())
    with transaction.atomic():
        game = Game.objects.select_for_update().filter(code=code).first()
        if game is None:
            raise GameError("No table with that code.")
        if game.status != "waiting":
            raise GameError("That table has already started.")
        if game.mode == "group":
            occupied = set(game.seats.values_list("seat", flat=True))
            next_seat = next((seat_number for seat_number in range(4) if seat_number not in occupied), None)
            if next_seat is None or len(occupied) >= game.max_players:
                raise GameError("This group is already full.")
            seat = Seat.objects.create(game=game, seat=next_seat, display_name=name,
                                       secret=secrets.token_hex(24), hand=[])
            game.notice = f"Waiting for players. {name} joined seat {next_seat + 1}."
            game.version += 1
            game.save(update_fields=["notice", "version"])
            return seat
        if game.seats.filter(seat=1).exists():
            raise GameError("That seat was just taken.")
        seat = Seat.objects.create(game=game, seat=1, display_name=name,
                                   secret=secrets.token_hex(24), hand=[])
        host = game.seats.get(seat=0)
        _deal_into(game, host.display_name, name, False)
    return seat


def _locked_actor(secret):
    with transaction.atomic():
        seat = Seat.objects.select_for_update().select_related("game").filter(secret=secret, is_bot=False).first()
        if seat is None:
            raise GameError("This seat is no longer at the table.")
        game = Game.objects.select_for_update().get(pk=seat.game_id)
        return seat, game


def discard(secret, card):
    card = (card or "").upper()
    with transaction.atomic():
        seat = Seat.objects.select_for_update().filter(secret=secret, is_bot=False).first()
        if seat is None:
            raise GameError("This seat is no longer at the table.")
        game = Game.objects.select_for_update().get(pk=seat.game_id)
        hand = list(seat.hand)
        if game.status != "active":
            raise GameError("This deal is already over.")
        if game.turn_seat != seat.seat:
            raise GameError("Not your turn.")
        if game.active_card:
            raise GameError("Answer the discard first.")
        if len(hand) != 4 or card not in hand:
            raise GameError("You can only throw a card you hold, and only when you hold four.")
        occupied = list(game.seats.order_by("seat").values_list("seat", flat=True))
        next_seat = next((candidate for offset in range(1, 4)
                          for candidate in [(seat.seat + offset) % 4]
                          if candidate in occupied), seat.seat)
        other = game.seats.filter(seat=next_seat).first()
        other_name = other.display_name if other else "the other player"
        seat.hand = _drop_one(hand, card)
        seat.save(update_fields=["hand"])
        bot_moves_next = bool(game.seats.filter(seat=next_seat, is_bot=True).exists())
        _save(
            game,
            turn_seat=next_seat,
            active_card=card,
            discarded_by=seat.seat,
            bot_move_at=timezone.now() + timedelta(seconds=3) if bot_moves_next else None,
            notice=f"{seat.display_name} threw {card_face(card)}. {other_name} may take it only to win, or draw.",
        )
def claim(secret):
    with transaction.atomic():
        seat = Seat.objects.select_for_update().filter(secret=secret, is_bot=False).first()
        if seat is None:
            raise GameError("This seat is no longer at the table.")
        game = Game.objects.select_for_update().get(pk=seat.game_id)
        if game.status != "active" or game.turn_seat != seat.seat or not game.active_card:
            raise GameError("There is no discard for you to take.")
        winning = list(seat.hand) + [game.active_card]
        if not is_winning_hand(winning):
            raise GameError("You can only take that card if it completes the hand.")
        seat.hand = winning
        seat.save(update_fields=["hand"])
        taken = card_face(game.active_card)
        _save(
            game,
            status="finished",
            turn_seat=None,
            active_card="",
            discarded_by=None,
            winner_seat=seat.seat,
            notice=f"{seat.display_name} took {taken} and won.",
        )


def draw(secret):
    with transaction.atomic():
        seat = Seat.objects.select_for_update().filter(secret=secret, is_bot=False).first()
        if seat is None:
            raise GameError("This seat is no longer at the table.")
        game = Game.objects.select_for_update().get(pk=seat.game_id)
        if game.status != "active" or game.turn_seat != seat.seat or not game.active_card:
            raise GameError("There is no discard to pass on.")
        deck = list(game.deck)
        hand = list(seat.hand)
        expired = card_face(game.active_card)
        drawn = deck.pop() if deck else None
        if drawn:
            seat.hand = hand + [drawn]
            seat.save(update_fields=["hand"])
            _save(
                game,
                deck=deck,
                active_card="",
                discarded_by=None,
                notice=f"{seat.display_name} let {expired} die and drew {card_face(drawn)}. Throw one card, or declare.",
            )
        else:
            _save(
                game,
                status="finished",
                turn_seat=None,
                deck=deck,
                active_card="",
                discarded_by=None,
                winner_seat=None,
                notice="The deck is empty, so the deal ends with no winner.",
            )
    settle_bot(seat.game_id)


def declare(secret):
    with transaction.atomic():
        seat = Seat.objects.select_for_update().filter(secret=secret, is_bot=False).first()
        if seat is None:
            raise GameError("This seat is no longer at the table.")
        game = Game.objects.select_for_update().get(pk=seat.game_id)
        if game.status != "active":
            raise GameError("This deal is already over.")
        if not is_winning_hand(list(seat.hand)):
            raise GameError("That is not a winning hand.")
        _save(
            game,
            status="finished",
            turn_seat=None,
            active_card="",
            discarded_by=None,
            winner_seat=seat.seat,
            notice=f"{seat.display_name} declared a winning hand.",
        )


def end_table(secret):
    with transaction.atomic():
        seat = Seat.objects.select_for_update().filter(secret=secret, is_bot=False).first()
        if seat is None:
            raise GameError("This seat is no longer at the table.")
        game = Game.objects.select_for_update().get(pk=seat.game_id)
        if game.status == "ended":
            return
        _save(
            game,
            status="ended",
            turn_seat=None,
            active_card="",
            discarded_by=None,
            notice=f"{seat.display_name} ended the table.",
        )


def redeal(secret):
    with transaction.atomic():
        seat = Seat.objects.select_for_update().filter(secret=secret, is_bot=False).first()
        if seat is None:
            raise GameError("This seat is no longer at the table.")
        game = Game.objects.select_for_update().get(pk=seat.game_id)
        if game.status != "finished":
            raise GameError("Finish this deal before starting another.")
        players = list(game.seats.order_by("seat"))
        if len(players) < 2:
            raise GameError("Need at least two seats for a new deal.")
        if game.mode == "group":
            hands, deck = fresh_deal_for_players(len(players))
            for index, player in enumerate(players):
                player.hand = hands[index]
                player.save(update_fields=["hand"])
            _save(game, status="active", turn_seat=0, deck=deck, active_card="", discarded_by=None,
                  winner_seat=None, notice=f"New deal. {players[0].display_name} opens.")
        else:
            _deal_into(game, players[0].display_name, players[1].display_name, players[1].is_bot)
    settle_bot(seat.game_id)
