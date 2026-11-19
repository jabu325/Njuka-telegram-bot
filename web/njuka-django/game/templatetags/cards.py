from django import template

from game.rules import card_face, card_label, is_red

register = template.Library()


@register.filter
def face(card):
    return card_face(card)


@register.filter
def label(card):
    return card_label(card)


@register.filter
def red(card):
    return is_red(card)
