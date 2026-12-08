import re

import shortuuid
from django.contrib.auth.models import AbstractUser
from django.db import models
from django.db.models.signals import post_save
from django.dispatch import receiver
from django.utils import timezone
from django.utils.html import format_html
from django.utils.text import slugify


def _unique_username(base, exclude_pk=None):
    """Return a username derived from ``base`` that is not used by anyone else."""
    base = re.sub(r"[^\w.@+-]", "", base or "")[:80] or "user"
    candidate, counter = base, 1
    while User.objects.filter(username=candidate).exclude(pk=exclude_pk).exists():
        counter += 1
        candidate = f"{base}{counter}"
    return candidate


class User(AbstractUser):
    username = models.CharField(unique=True, max_length=100)
    email = models.EmailField(unique=True)
    full_name = models.CharField(max_length=100, null=True, blank=True)
    otp = models.CharField(max_length=100, null=True, blank=True)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username"]

    def __str__(self):
        return self.email

    def save(self, *args, **kwargs):
        email_username = (self.email or "").partition("@")[0]
        if not self.full_name:
            self.full_name = email_username
        if not self.username:
            # Two people can share an e-mail prefix (john@a.com / john@b.com),
            # so make sure the generated username is unique.
            self.username = _unique_username(email_username, exclude_pk=self.pk)
        super().save(*args, **kwargs)


class Profile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE)
    image = models.FileField(
        upload_to="image",
        default="default/default-user.jpg",
        null=True,
        blank=True,
    )
    full_name = models.CharField(max_length=100, null=True, blank=True)
    bio = models.TextField(null=True, blank=True)
    about = models.TextField(null=True, blank=True)
    author = models.BooleanField(default=False)
    country = models.CharField(max_length=100, null=True, blank=True)
    facebook = models.CharField(max_length=100, null=True, blank=True)
    twitter = models.CharField(max_length=100, null=True, blank=True)
    date = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return str(self.full_name or self.user.full_name)

    def save(self, *args, **kwargs):
        if not self.full_name:
            self.full_name = self.user.full_name
        super().save(*args, **kwargs)

    def thumbnail(self):
        if not self.image:
            return "-"
        return format_html(
            '<img src="{}" width="50" height="50" '
            'style="border-radius: 30px; object-fit: cover;" />',
            self.image.url,
        )


@receiver(post_save, sender=User)
def create_user_profile(sender, instance, created, **kwargs):
    """Every user gets exactly one profile."""
    Profile.objects.get_or_create(user=instance)


class Category(models.Model):
    title = models.CharField(max_length=100)
    image = models.FileField(upload_to="image", null=True, blank=True)
    slug = models.SlugField(unique=True, null=True, blank=True)

    def __str__(self):
        return self.title

    class Meta:
        verbose_name_plural = "Category"

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.title)
        super().save(*args, **kwargs)

    def post_count(self):
        return Post.objects.filter(category=self, status="Active").count()


class Post(models.Model):
    STATUS = (
        ("Active", "Active"),
        ("Draft", "Draft"),
        ("Disabled", "Disabled"),
    )

    user = models.ForeignKey(User, on_delete=models.CASCADE)
    profile = models.ForeignKey(Profile, on_delete=models.CASCADE, null=True, blank=True)
    title = models.CharField(max_length=100)
    image = models.FileField(upload_to="image", null=True, blank=True)
    description = models.TextField(null=True, blank=True)
    tags = models.CharField(max_length=100)
    category = models.ForeignKey(
        Category, on_delete=models.SET_NULL, null=True, related_name="posts"
    )
    status = models.CharField(max_length=100, choices=STATUS, default="Active")
    view = models.IntegerField(default=0)
    likes = models.ManyToManyField(User, blank=True, related_name="likes_user")
    slug = models.SlugField(unique=True, null=True, blank=True)
    date = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title

    class Meta:
        verbose_name_plural = "Post"

    def _generate_slug(self):
        base = slugify(self.title)[:80] or "post"
        while True:
            candidate = f"{base}-{shortuuid.uuid()[:6].lower()}"
            if not Post.objects.filter(slug=candidate).exists():
                return candidate

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = self._generate_slug()
        if self.profile_id is None and self.user_id:
            self.profile = Profile.objects.filter(user_id=self.user_id).first()
        super().save(*args, **kwargs)

    def comments(self):
        return Comment.objects.filter(post=self).order_by("-id")


class Comment(models.Model):
    post = models.ForeignKey(Post, on_delete=models.CASCADE)
    name = models.CharField(max_length=100)
    email = models.CharField(max_length=100)
    comment = models.TextField()
    reply = models.TextField(null=True, blank=True)
    date = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.post.title} - {self.name}"

    class Meta:
        verbose_name_plural = "Comment"


class Bookmark(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    post = models.ForeignKey(Post, on_delete=models.CASCADE)
    date = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.post.title} - {self.user.username}"

    class Meta:
        verbose_name_plural = "Bookmark"


class Notification(models.Model):
    NOTI_TYPE = (("Like", "Like"), ("Comment", "Comment"), ("Bookmark", "Bookmark"))
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    post = models.ForeignKey(Post, on_delete=models.CASCADE)
    type = models.CharField(max_length=100, choices=NOTI_TYPE)
    seen = models.BooleanField(default=False)
    date = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name_plural = "Notification"

    def __str__(self):
        if self.post:
            return f"{self.type} - {self.post.title}"
        return "Notification"


# ---------------------------------------------------------------------------
# One-to-one conversations between users
# ---------------------------------------------------------------------------
class Conversation(models.Model):
    participants = models.ManyToManyField(User, related_name="chats")
    last_message_at = models.DateTimeField(default=timezone.now)

    def __str__(self):
        usernames = ", ".join(self.participants.values_list("username", flat=True))
        return f"Conversation: {usernames}"

    class Meta:
        verbose_name_plural = "Conversations"
        ordering = ["-last_message_at"]


class Message(models.Model):
    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name="messages"
    )
    sender = models.ForeignKey(User, on_delete=models.CASCADE, related_name="sent_messages")
    content = models.TextField()
    timestamp = models.DateTimeField(auto_now_add=True)
    is_read = models.BooleanField(default=False)

    def __str__(self):
        return f"Msg in {self.conversation.id} by {self.sender.username}"

    class Meta:
        verbose_name_plural = "Messages"
        ordering = ["timestamp"]
