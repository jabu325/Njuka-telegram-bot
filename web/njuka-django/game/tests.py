from django.test import Client, TestCase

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
