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
    path("table/redeal/", views.redeal_view, name="redeal"),
    path("table/leave/", views.leave_view, name="leave"),
]
