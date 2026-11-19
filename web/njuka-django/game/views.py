from django.http import JsonResponse
from django.shortcuts import redirect, render
from django.views.decorators.http import require_POST

from game.models import Seat
from game.rules import card_face, card_label, is_red, is_winning_hand, sort_hand
from game.services import (
    GameError,
    claim,
    create_lobby,
    create_versus_bot,
    declare,
    discard,
    draw,
    end_table,
    join_lobby,
    redeal,
    settle_bot,
)


def _seat(request):
    secret = request.session.get("njuka_secret")
    code = request.session.get("njuka_code")
    if not secret or not code:
        return None
    return Seat.objects.select_related("game").filter(secret=secret, game__code=code, is_bot=False).first()


def _remember(request, seat):
    request.session["njuka_secret"] = seat.secret
    request.session["njuka_code"] = seat.game.code


def _table_context(seat):
    game = seat.game
    other = game.seats.exclude(pk=seat.pk).first()
    other_hand = list(other.hand) if other else []
    your_hand = sort_hand(list(seat.hand))
    you_must_answer = game.status == "active" and game.turn_seat == seat.seat and bool(game.active_card)
    you_can_discard = game.status == "active" and game.turn_seat == seat.seat and not game.active_card and len(your_hand) == 4
    claim_wins = you_must_answer and is_winning_hand(list(seat.hand) + [game.active_card])
    winning = None
    if game.status == "finished" and game.winner_seat is not None:
        winner = game.seats.filter(seat=game.winner_seat).first()
        winning = sort_hand(list(winner.hand)) if winner else None
    return {
        "game": game,
        "seat": seat,
        "your_hand": your_hand,
        "opponent_name": other.display_name if other else None,
        "opponent_cards": len(other_hand),
        "you_must_answer": you_must_answer,
        "you_can_discard": you_can_discard,
        "claim_wins": claim_wins,
        "you_can_declare": game.status == "active" and is_winning_hand(your_hand),
        "winning_hand": winning,
        "your_turn": game.status == "active" and game.turn_seat == seat.seat,
        "card_face": card_face,
        "card_label": card_label,
        "is_red": is_red,
        "active_face": card_face(game.active_card) if game.active_card else "",
    }


def lobby(request):
    if request.method == "POST":
        name = request.POST.get("name", "")
        action = request.POST.get("action")
        try:
            if action == "join":
                seat = join_lobby(request.POST.get("code", ""), name)
            elif action == "friend":
                seat = create_lobby(name)
            else:
                seat = create_versus_bot(name)
        except GameError as error:
            return render(request, "game/lobby.html", {"error": str(error), "name": name, "code": request.POST.get("code", "")})
        _remember(request, seat)
        return redirect("table")
    seat = _seat(request)
    if seat and seat.game.status != "ended":
        return redirect("table")
    return render(request, "game/lobby.html", {})


def table(request):
    seat = _seat(request)
    if seat is None:
        return redirect("lobby")
    if seat.game.status == "active":
        settle_bot(seat.game_id)
        seat.refresh_from_db()
        seat.game.refresh_from_db()
    context = _table_context(seat)
    context["error"] = request.session.pop("njuka_error", "")
    return render(request, "game/table.html", context)


def state(request):
    seat = _seat(request)
    if seat is None:
        return JsonResponse({"ok": False}, status=403)
    if seat.game.status == "active":
        settle_bot(seat.game_id)
        seat.game.refresh_from_db()
    game = seat.game
    return JsonResponse({"ok": True, "version": game.version, "status": game.status, "turn": game.turn_seat})


def _act(request, fn):
    seat = _seat(request)
    if seat is None:
        return redirect("lobby")
    try:
        fn(seat.secret)
    except GameError as error:
        request.session["njuka_error"] = str(error)
    return redirect("table")


@require_POST
def discard_view(request):
    return _act(request, lambda secret: discard(secret, request.POST.get("card", "")))


@require_POST
def claim_view(request):
    return _act(request, claim)


@require_POST
def draw_view(request):
    return _act(request, draw)


@require_POST
def declare_view(request):
    return _act(request, declare)


@require_POST
def redeal_view(request):
    return _act(request, redeal)


@require_POST
def leave_view(request):
    seat = _seat(request)
    if seat is not None:
        try:
            end_table(seat.secret)
        except GameError:
            pass
    request.session.pop("njuka_secret", None)
    request.session.pop("njuka_code", None)
    return redirect("lobby")
