from django.db import models


class Game(models.Model):
    code = models.CharField(max_length=8, unique=True)
    mode = models.CharField(max_length=16, default="private")
    max_players = models.PositiveSmallIntegerField(default=2)
    status = models.CharField(max_length=16, default="waiting")
    turn_seat = models.PositiveSmallIntegerField(null=True, blank=True)
    deck = models.JSONField(default=list)
    active_card = models.CharField(max_length=3, blank=True, default="")
    discarded_by = models.PositiveSmallIntegerField(null=True, blank=True)
    winner_seat = models.PositiveSmallIntegerField(null=True, blank=True)
    bot_move_at = models.DateTimeField(null=True, blank=True)
    notice = models.TextField(blank=True, default="")
    version = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.code


class Seat(models.Model):
    game = models.ForeignKey(Game, related_name="seats", on_delete=models.CASCADE)
    seat = models.PositiveSmallIntegerField()
    display_name = models.CharField(max_length=18)
    secret = models.CharField(max_length=64, unique=True)
    hand = models.JSONField(default=list)
    is_bot = models.BooleanField(default=False)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["game", "seat"], name="unique_game_seat"),
        ]

    def __str__(self):
        return f"{self.display_name} @ {self.game.code}"


class Message(models.Model):
    game = models.ForeignKey(Game, related_name="messages", on_delete=models.CASCADE)
    seat = models.ForeignKey(Seat, related_name="messages", on_delete=models.CASCADE)
    kind = models.CharField(max_length=8, default="text")
    body = models.TextField(blank=True, default="")
    audio_data = models.TextField(blank=True, default="")
    duration_seconds = models.PositiveSmallIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class SupportMessage(models.Model):
    session_token = models.CharField(max_length=64, db_index=True)
    is_staff = models.BooleanField(default=False)
    text = models.CharField(max_length=2000)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "pk"]


class Announcement(models.Model):
    title = models.CharField(max_length=160)
    body = models.TextField(max_length=3000)
    is_published = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-pk"]
