from django.contrib import admin

from game.models import Announcement, SupportMessage


@admin.register(Announcement)
class AnnouncementAdmin(admin.ModelAdmin):
    list_display = ("title", "is_published", "created_at")
    list_filter = ("is_published",)
    search_fields = ("title", "body")


@admin.register(SupportMessage)
class SupportMessageAdmin(admin.ModelAdmin):
    list_display = ("session_token", "is_staff", "text", "created_at")
    list_filter = ("is_staff", "created_at")
    search_fields = ("session_token", "text")
