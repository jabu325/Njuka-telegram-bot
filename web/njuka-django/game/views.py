import secrets

from django.http import JsonResponse
from django.shortcuts import redirect, render
from django.views.decorators.http import require_http_methods, require_POST
from django.utils import timezone

from game.models import Announcement, Message, Seat, SupportMessage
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
    create_group_lobby,
    start_group_game,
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
    players = list(game.seats.order_by("seat").values("seat", "display_name"))
    return {
        "game": game,
        "seat": seat,
        "your_hand": your_hand,
        "opponent_name": other.display_name if other else None,
        "opponent_is_bot": bool(other and other.is_bot),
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
        "players": players,
        "is_host": seat.seat == 0,
        "can_start_group": game.mode == "group" and game.status == "waiting" and len(players) >= 2,
        "messages": game.messages.select_related("seat").order_by("created_at")[:100],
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
            elif action == "group":
                seat = create_group_lobby(name)
            else:
                seat = create_versus_bot(name)
        except GameError as error:
            submitted_code = request.POST.get("code", "").upper()
            return render(request, "game/lobby.html", {
                "error": str(error),
                "name": name,
                "code": submitted_code,
                "invite_code": submitted_code,
                "invite_mode": action == "join" and bool(submitted_code),
                "app_version": "1.1.7",
            })
        _remember(request, seat)
        return redirect("table")
    seat = _seat(request)
    if seat and seat.game.status != "ended":
        return redirect("table")
    invite_code = request.GET.get("join", "").upper()
    return render(request, "game/lobby.html", {
        "invite_code": invite_code,
        "invite_mode": bool(invite_code),
        "app_version": "1.1.7",
    })


def table(request):
    seat = _seat(request)
    if seat is None:
        return redirect("lobby")
    context = _table_context(seat)
    context["invite_url"] = request.build_absolute_uri(f"/?join={seat.game.code}")
    context["error"] = request.session.pop("njuka_error", "")
    context["app_version"] = "1.1.7"
    context["bot_thinking"] = bool(
        seat.game.status == "active"
        and seat.game.turn_seat is not None
        and seat.game.turn_seat != seat.seat
        and seat.game.seats.filter(seat=seat.game.turn_seat, is_bot=True).exists()
        and (seat.game.bot_move_at is None or seat.game.bot_move_at > timezone.now())
    )
    return render(request, "game/table.html", context)


def state(request):
    seat = _seat(request)
    if seat is None:
        return JsonResponse({"ok": False}, status=403)
    if seat.game.status == "active":
        bot_turn = seat.game.seats.filter(seat=seat.game.turn_seat, is_bot=True).exists()
        move_due = seat.game.bot_move_at is None or seat.game.bot_move_at <= timezone.now()
        if bot_turn and move_due:
            settle_bot(seat.game_id)
        seat.game.refresh_from_db()
    game = seat.game
    bot_turn = game.status == "active" and game.seats.filter(seat=game.turn_seat, is_bot=True).exists()
    bot_thinking = bool(bot_turn and game.bot_move_at and game.bot_move_at > timezone.now())
    turn_player = game.seats.filter(seat=game.turn_seat).first() if game.turn_seat is not None else None
    your_turn = game.status == "active" and game.turn_seat == seat.seat
    you_must_answer = your_turn and bool(game.active_card)
    your_hand = list(seat.hand)
    claim_wins = bool(you_must_answer and game.active_card and is_winning_hand(your_hand + [game.active_card]))
    you_can_declare = game.status == "active" and is_winning_hand(your_hand)
    return JsonResponse({
        "ok": True,
        "version": game.version,
        "status": game.status,
        "turn": game.turn_seat,
        "turn_name": turn_player.display_name if turn_player else "",
        "your_turn": your_turn,
        "notice": game.notice,
        "active_card": game.active_card,
        "active_face": card_face(game.active_card) if game.active_card else "",
        "deck_count": len(game.deck),
        "bot_thinking": bot_thinking,
        "you_must_answer": you_must_answer,
        "claim_wins": claim_wins,
        "you_can_declare": you_can_declare,
    })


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
@require_POST
def start_group_view(request):
    seat = _seat(request)
    if seat is None:
        return redirect("lobby")
    try:
        start_group_game(seat.secret)
    except GameError as error:
        request.session["njuka_error"] = str(error)
    return redirect("table")


@require_http_methods(["GET", "POST"])
def send_chat_view(request):
    seat = _seat(request)
    if seat is None:
        if request.headers.get("Accept") == "application/json":
            return JsonResponse({"error": "Your table session ended."}, status=403)
        return redirect("lobby")
    if request.method == "GET":
        rows = seat.game.messages.select_related("seat").order_by("created_at")[:100]
        return JsonResponse({"messages": [{
            "name": row.seat.display_name,
            "seat": row.seat.seat,
            "kind": row.kind,
            "body": row.body,
            "audio_data": row.audio_data,
            "duration_seconds": row.duration_seconds,
            "created_at": row.created_at.strftime("%H:%M"),
        } for row in rows]})
    kind = request.POST.get("kind", "text")
    if kind == "voice":
        audio_data = request.POST.get("audio_data", "")
        duration = request.POST.get("duration_seconds", "")
        if not audio_data.startswith("data:audio/") or len(audio_data) > 1_500_000:
            request.session["njuka_error"] = "That voice note could not be sent."
            if request.headers.get("Accept") == "application/json":
                return JsonResponse({"error": request.session["njuka_error"]}, status=400)
            return redirect("table")
        try:
            duration_seconds = min(30, max(1, int(duration)))
        except ValueError:
            duration_seconds = 1
        Message.objects.create(game=seat.game, seat=seat, kind="voice", body="Voice note",
                               audio_data=audio_data, duration_seconds=duration_seconds)
        if request.headers.get("Accept") == "application/json":
            return JsonResponse({"sent": True}, status=201)
    else:
        body = (request.POST.get("body", "") or "").strip()[:1000]
        if body:
            Message.objects.create(game=seat.game, seat=seat, kind="text", body=body)
    if request.headers.get("Accept") == "application/json":
        return JsonResponse({"sent": True}, status=201)
    return redirect("table")


def _support_token(request):
    token = request.session.get("njuka_support_token")
    if not token:
        token = secrets.token_urlsafe(32)
        request.session["njuka_support_token"] = token
    return token


def support_chat_view(request):
    token = _support_token(request)
    if request.method == "GET":
        rows = SupportMessage.objects.filter(session_token=token)
        return JsonResponse({"messages": [{
            "text": row.text,
            "is_staff": row.is_staff,
            "created_at": row.created_at.strftime("%H:%M"),
        } for row in rows]})
    if request.method != "POST":
        return JsonResponse({"error": "Method not allowed."}, status=405)
    text = request.POST.get("message", "").strip()
    if not text or len(text) > 2000:
        return JsonResponse({"error": "Write a message under 2000 characters."}, status=400)
    SupportMessage.objects.create(session_token=token, text=text)
    return JsonResponse({"sent": True}, status=201)


def announcements_feed(request):
    return JsonResponse({"announcements": [{
        "id": item.pk,
        "title": item.title,
        "body": item.body,
        "created_at": item.created_at.strftime("%b %-d, %Y"),
    } for item in Announcement.objects.filter(is_published=True)[:20]]})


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
