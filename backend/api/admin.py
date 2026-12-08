from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin
from django.contrib.auth.forms import UserChangeForm, UserCreationForm

from api import models as api_models


class UserCreateForm(UserCreationForm):
    class Meta(UserCreationForm.Meta):
        model = api_models.User
        fields = ("email", "username", "full_name")


class UserEditForm(UserChangeForm):
    class Meta(UserChangeForm.Meta):
        model = api_models.User
        fields = "__all__"


@admin.register(api_models.User)
class UserAdmin(DjangoUserAdmin):
    """Keeps password hashing / permissions UI working for the custom user model."""

    form = UserEditForm
    add_form = UserCreateForm
    ordering = ("email",)
    search_fields = ("full_name", "username", "email")
    list_display = ("email", "username", "full_name", "is_staff", "is_active")
    fieldsets = (
        (None, {"fields": ("email", "username", "password")}),
        ("Personal info", {"fields": ("full_name", "first_name", "last_name")}),
        (
            "Permissions",
            {"fields": ("is_active", "is_staff", "is_superuser", "groups", "user_permissions")},
        ),
        ("Important dates", {"fields": ("last_login", "date_joined")}),
    )
    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": ("email", "username", "full_name", "password1", "password2"),
            },
        ),
    )


@admin.register(api_models.Profile)
class ProfileAdmin(admin.ModelAdmin):
    search_fields = ["user__email", "user__username", "full_name"]
    list_display = ["thumbnail", "user", "full_name"]


@admin.register(api_models.Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ["title", "slug"]
    search_fields = ["title"]


@admin.register(api_models.Post)
class PostAdmin(admin.ModelAdmin):
    list_display = ["title", "user", "category", "status", "view", "date"]
    list_filter = ["status", "category"]
    search_fields = ["title", "tags", "user__email"]


@admin.register(api_models.Comment)
class CommentAdmin(admin.ModelAdmin):
    list_display = ["post", "name", "email", "comment", "date"]
    search_fields = ["name", "email", "comment"]


@admin.register(api_models.Bookmark)
class BookmarkAdmin(admin.ModelAdmin):
    list_display = ["user", "post", "date"]


@admin.register(api_models.Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ["user", "post", "type", "seen", "date"]
    list_filter = ["type", "seen"]


@admin.register(api_models.Conversation)
class ConversationAdmin(admin.ModelAdmin):
    list_display = ["__str__", "last_message_at"]


@admin.register(api_models.Message)
class MessageAdmin(admin.ModelAdmin):
    list_display = ["conversation", "sender", "timestamp", "is_read"]
