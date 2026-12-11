from django.urls import path

from game import views

urlpatterns = [
    path("", views.lobby, name="lobby"),
    path("table/", views.table, name="table"),
    path("table/state/", views.state, name="state"),
    path("table/discard/", views.discard_view, name="discard"),
    path("table/claim/", views.claim_view, name="claim"),
    path("table/draw/", views.draw_view, name="draw"),
    path("table/declare/", views.declare_view, name="declare"),
    path("table/start-group/", views.start_group_view, name="start_group"),
    path("table/chat/", views.send_chat_view, name="send_chat"),
    path("support/chat/", views.support_chat_view, name="support_chat"),
    path("support/announcements/", views.announcements_feed, name="announcements_feed"),
    path("table/redeal/", views.redeal_view, name="redeal"),
    path("table/leave/", views.leave_view, name="leave"),
]
