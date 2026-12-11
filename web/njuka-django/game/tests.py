from datetime import timedelta

from django.test import Client, TestCase
from django.utils import timezone

from game.models import Seat
from game.rules import fresh_deal, is_winning_hand


class RulesTests(TestCase):
    def test_winning_shape(self):
        self.assertTrue(is_winning_hand(["AS", "AH", "2D", "3C"]))
        self.assertTrue(is_winning_hand(["KS", "KH", "QD", "JC"]))
        self.assertFalse(is_winning_hand(["7S", "7H", "7D", "8C"]))
        self.assertFalse(is_winning_hand(["9S", "9H", "2D", "4C"]))
        self.assertFalse(is_winning_hand(["AS", "AH", "2D"]))

    def test_deal_sizes(self):
        opener, other, deck = fresh_deal()
        cards = opener + other + deck
        self.assertEqual(len(opener), 4)
        self.assertEqual(len(other), 3)
        self.assertEqual(len(deck), 45)
        self.assertEqual(len(set(cards)), 52)


class TableTests(TestCase):
    def test_deal_against_grok(self):
        client = Client()
        response = client.post("/", {"name": "Jabu", "action": "bot"})
        self.assertEqual(response.status_code, 302)
        page = client.get("/table/")
        self.assertContains(page, "Grok")
        self.assertContains(page, "Your turn")
        self.assertContains(page, "45")

    def test_bot_discard_waits_then_state_poll_settles_without_page_reload(self):
        client = Client()
        client.post("/", {"name": "Jabu", "action": "bot"})
        player = Seat.objects.get(display_name="Jabu")
        game = player.game
        card = player.hand[0]

        client.post("/table/discard/", {"card": card})
        game.refresh_from_db()
        self.assertEqual(game.active_card, card)
        self.assertGreater(game.bot_move_at, timezone.now())

        waiting = client.get("/table/state/").json()
        self.assertEqual(waiting["active_card"], card)
        self.assertTrue(waiting["bot_thinking"])

        game.bot_move_at = timezone.now() - timedelta(seconds=1)
        game.save(update_fields=["bot_move_at"])
        settled = client.get("/table/state/").json()
        self.assertNotEqual(settled["version"], waiting["version"])
