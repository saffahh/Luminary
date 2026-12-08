from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils.html import strip_tags
from rest_framework import serializers
from rest_framework.validators import UniqueValidator
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from api import models as api_models

MAX_IMAGE_SIZE = 5 * 1024 * 1024  # 5 MB


def validate_image_size(image):
    if image and image.size > MAX_IMAGE_SIZE:
        raise serializers.ValidationError("Image must be smaller than 5 MB.")
    return image


def run_password_validators(password, user=None):
    """Run Django's password validators and re-raise as a DRF error."""
    try:
        validate_password(password, user)
    except DjangoValidationError as exc:
        raise serializers.ValidationError(list(exc.messages))


# ---------------------------------------------------------------------------
# Authentication
# ---------------------------------------------------------------------------
class MyTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Adds a few public claims to the JWT and makes e-mail login case-insensitive."""

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["full_name"] = user.full_name
        token["email"] = user.email
        token["username"] = user.username
        return token

    def validate(self, attrs):
        email = attrs.get(self.username_field)
        if isinstance(email, str):
            attrs[self.username_field] = email.strip().lower()
        return super().validate(attrs)


class RegisterSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(max_length=100)
    email = serializers.EmailField(
        validators=[
            UniqueValidator(
                queryset=api_models.User.objects.all(),
                lookup="iexact",
                message="A user with this email already exists.",
            )
        ]
    )
    password = serializers.CharField(
        write_only=True, required=True, style={"input_type": "password"}
    )
    password2 = serializers.CharField(
        write_only=True, required=True, style={"input_type": "password"}
    )

    class Meta:
        model = api_models.User
        fields = ("full_name", "email", "password", "password2")

    def validate_email(self, value):
        return value.strip().lower()

    def validate(self, attrs):
        if attrs["password"] != attrs["password2"]:
            raise serializers.ValidationError({"password2": "Password fields didn't match."})
        # Validate against a transient user so "too similar to your email/name"
        # checks work.
        candidate = api_models.User(email=attrs["email"], full_name=attrs["full_name"])
        run_password_validators(attrs["password"], candidate)
        return attrs

    def create(self, validated_data):
        user = api_models.User(
            email=validated_data["email"],
            full_name=validated_data["full_name"].strip(),
        )
        user.set_password(validated_data["password"])
        user.save()  # User.save() generates a unique username
        return user


class PasswordResetSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordChangeSerializer(serializers.Serializer):
    otp = serializers.CharField()
    uidb64 = serializers.CharField()
    reset_token = serializers.CharField()
    password = serializers.CharField(write_only=True, style={"input_type": "password"})


# ---------------------------------------------------------------------------
# Users & profiles (public-safe: never expose e-mail, password hash, otp ...)
# ---------------------------------------------------------------------------
class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = api_models.User
        fields = ("id", "full_name", "username")


_PLACEHOLDER_STRINGS = {"null", "undefined"}
_PROFILE_TEXT_FIELDS = ("full_name", "bio", "about", "country", "facebook", "twitter")


def clean_text(value):
    """Older clients stored the literal strings "null"/"undefined" for empty fields."""
    if isinstance(value, str) and value.strip().lower() in _PLACEHOLDER_STRINGS:
        return ""
    return value


class ProfileSerializer(serializers.ModelSerializer):
    image = serializers.ImageField(required=False, validators=[validate_image_size])

    class Meta:
        model = api_models.Profile
        fields = ["image", "full_name", "bio", "about", "country", "facebook", "twitter"]

    def to_internal_value(self, data):
        validated = super().to_internal_value(data)
        for field in _PROFILE_TEXT_FIELDS:
            if field in validated:
                validated[field] = clean_text(validated[field])
        return validated

    def to_representation(self, instance):
        response = super().to_representation(instance)
        for field in _PROFILE_TEXT_FIELDS:
            response[field] = clean_text(response.get(field))
        response["user"] = UserSerializer(instance.user).data
        return response


class ProfileMiniSerializer(serializers.ModelSerializer):
    image = serializers.ImageField(read_only=True)

    class Meta:
        model = api_models.Profile
        fields = ["image", "full_name", "bio"]

    def to_representation(self, instance):
        response = super().to_representation(instance)
        response["bio"] = clean_text(response.get("bio"))
        return response


# ---------------------------------------------------------------------------
# Categories
# ---------------------------------------------------------------------------
class CategoryMiniSerializer(serializers.ModelSerializer):
    class Meta:
        model = api_models.Category
        fields = ["id", "title", "slug"]


class CategorySerializer(serializers.ModelSerializer):
    post_count = serializers.SerializerMethodField()

    class Meta:
        model = api_models.Category
        fields = ["id", "title", "image", "slug", "post_count"]

    def get_post_count(self, category):
        # The list view annotates this to avoid one query per category.
        annotated = getattr(category, "active_post_count", None)
        return annotated if annotated is not None else category.post_count()


# ---------------------------------------------------------------------------
# Comments
# ---------------------------------------------------------------------------
class PublicCommentSerializer(serializers.ModelSerializer):
    """Shown on the public post page: never exposes the commenter's e-mail."""

    class Meta:
        model = api_models.Comment
        fields = ["id", "name", "comment", "reply", "date"]


class PostMiniSerializer(serializers.ModelSerializer):
    class Meta:
        model = api_models.Post
        fields = ["id", "title", "slug"]


class CommentSerializer(serializers.ModelSerializer):
    """Used in the author's dashboard (includes the commenter's e-mail)."""

    post = PostMiniSerializer(read_only=True)

    class Meta:
        model = api_models.Comment
        fields = ["id", "post", "name", "email", "comment", "reply", "date"]


class CommentCreateSerializer(serializers.Serializer):
    post_id = serializers.PrimaryKeyRelatedField(
        queryset=api_models.Post.objects.filter(status="Active"), source="post"
    )
    name = serializers.CharField(max_length=100)
    email = serializers.EmailField(max_length=100)
    comment = serializers.CharField(max_length=2000)


class CommentReplySerializer(serializers.Serializer):
    comment_id = serializers.IntegerField()
    reply = serializers.CharField(max_length=2000)


# ---------------------------------------------------------------------------
# Posts
# ---------------------------------------------------------------------------
class PostListSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    profile = ProfileMiniSerializer(source="user.profile", read_only=True)
    category = CategoryMiniSerializer(read_only=True)
    image = serializers.ImageField(read_only=True)
    likes = serializers.PrimaryKeyRelatedField(many=True, read_only=True)
    like_count = serializers.SerializerMethodField()
    comment_count = serializers.SerializerMethodField()
    is_liked_by_user = serializers.SerializerMethodField()
    excerpt = serializers.SerializerMethodField()

    class Meta:
        model = api_models.Post
        fields = [
            "id",
            "title",
            "slug",
            "image",
            "tags",
            "status",
            "view",
            "date",
            "user",
            "profile",
            "category",
            "likes",
            "like_count",
            "comment_count",
            "is_liked_by_user",
            "excerpt",
        ]

    def get_like_count(self, post):
        return len(post.likes.all())

    def get_comment_count(self, post):
        return len(post.comment_set.all())

    def get_is_liked_by_user(self, post):
        request = self.context.get("request")
        if not request or not request.user.is_authenticated:
            return False
        return any(user.id == request.user.id for user in post.likes.all())

    def get_excerpt(self, post):
        text = strip_tags(post.description or "").strip()
        return text if len(text) <= 160 else text[:157].rstrip() + "..."


class PostDetailSerializer(PostListSerializer):
    profile = ProfileSerializer(source="user.profile", read_only=True)
    comments = PublicCommentSerializer(many=True, read_only=True)
    is_bookmarked_by_user = serializers.SerializerMethodField()

    class Meta(PostListSerializer.Meta):
        fields = PostListSerializer.Meta.fields + [
            "description",
            "comments",
            "is_bookmarked_by_user",
        ]

    def get_is_bookmarked_by_user(self, post):
        request = self.context.get("request")
        if not request or not request.user.is_authenticated:
            return False
        return api_models.Bookmark.objects.filter(post=post, user=request.user).exists()


class PostWriteSerializer(serializers.Serializer):
    """Validates the author's create / edit form."""

    title = serializers.CharField(max_length=100)
    description = serializers.CharField(allow_blank=True, allow_null=True, required=False)
    tags = serializers.CharField(max_length=100, allow_blank=True, required=False)
    category = serializers.PrimaryKeyRelatedField(queryset=api_models.Category.objects.all())
    status = serializers.ChoiceField(choices=api_models.Post.STATUS, default="Active")
    image = serializers.ImageField(
        required=False, allow_null=True, validators=[validate_image_size]
    )


# ---------------------------------------------------------------------------
# Notifications & dashboard stats
# ---------------------------------------------------------------------------
class NotificationSerializer(serializers.ModelSerializer):
    post = PostMiniSerializer(read_only=True)

    class Meta:
        model = api_models.Notification
        fields = ["id", "type", "seen", "date", "post"]


class AuthorStats(serializers.Serializer):
    views = serializers.IntegerField(default=0)
    posts = serializers.IntegerField(default=0)
    likes = serializers.IntegerField(default=0)
    bookmarks = serializers.IntegerField(default=0)


# ---------------------------------------------------------------------------
# Conversations / messages
# ---------------------------------------------------------------------------
class MessageSerializer(serializers.ModelSerializer):
    sender_username = serializers.CharField(source="sender.username", read_only=True)
    sender_id = serializers.IntegerField(source="sender.id", read_only=True)
    content = serializers.CharField(max_length=5000)

    class Meta:
        model = api_models.Message
        fields = [
            "id",
            "conversation",
            "sender",
            "sender_id",
            "sender_username",
            "content",
            "timestamp",
            "is_read",
        ]
        # conversation and sender are always taken from the URL / session.
        read_only_fields = ("conversation", "sender", "timestamp", "is_read")


class ConversationSerializer(serializers.ModelSerializer):
    participants = UserSerializer(many=True, read_only=True)
    last_message = serializers.SerializerMethodField()
    other_user_id = serializers.SerializerMethodField()

    class Meta:
        model = api_models.Conversation
        fields = ["id", "participants", "last_message_at", "last_message", "other_user_id"]
        read_only_fields = ("last_message_at",)

    def get_last_message(self, obj):
        latest_message = obj.messages.order_by("-timestamp").first()
        return latest_message.content if latest_message else None

    def get_other_user_id(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if user and user.is_authenticated:
            other = obj.participants.exclude(id=user.id).first()
            if other:
                return other.id
        return None
