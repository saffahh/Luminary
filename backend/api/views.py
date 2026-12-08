import logging
import secrets

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.db.models import Count, F, Q, Sum
from django.http import Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from drf_yasg import openapi
from drf_yasg.utils import swagger_auto_schema
from rest_framework import generics, mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from api import models as api_models
from api import serializer as api_serializer
from api.chatbot_core import ChatbotError, ChatbotNotConfigured, get_gemini_response

logger = logging.getLogger(__name__)

MAX_CHAT_MESSAGE_LENGTH = 2000


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
class IsSelf(permissions.BasePermission):
    """The authenticated user must be the user named in the URL (`user_id`)."""

    message = "You can only access your own data."

    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated):
            return False
        return str(user.id) == str(view.kwargs.get("user_id"))


def is_swagger(view):
    """drf-yasg instantiates views without real URL kwargs when building docs."""
    return getattr(view, "swagger_fake_view", False)


def post_queryset():
    """Posts with everything the list/detail serializers need, fetched in bulk."""
    return (
        api_models.Post.objects.select_related("user", "user__profile", "category")
        .prefetch_related("likes", "comment_set")
        .order_by("-date", "-id")
    )


def active_posts():
    return post_queryset().filter(status="Active")


def notify(author, post, noti_type, actor):
    """Create a notification for the post's author (never for their own actions)."""
    if author.id == actor.id:
        return
    api_models.Notification.objects.create(user=author, post=post, type=noti_type)


# ---------------------------------------------------------------------------
# Authentication & profile
# ---------------------------------------------------------------------------
class MyTokenObtainPairView(TokenObtainPairView):
    serializer_class = api_serializer.MyTokenObtainPairSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"


class RegisterView(generics.CreateAPIView):
    queryset = api_models.User.objects.all()
    permission_classes = (AllowAny,)
    serializer_class = api_serializer.RegisterSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"


class ProfileView(generics.RetrieveUpdateAPIView):
    """Anyone can read a profile; only its owner can edit it."""

    serializer_class = api_serializer.ProfileSerializer
    http_method_names = ["get", "put", "patch", "head", "options"]

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [AllowAny()]
        return [IsAuthenticated(), IsSelf()]

    def get_object(self):
        user = get_object_or_404(api_models.User, id=self.kwargs["user_id"])
        profile, _ = api_models.Profile.objects.get_or_create(user=user)
        return profile


class PasswordResetRequestAPIView(APIView):
    """Sends a password-reset link. Always answers 200 so e-mails can't be enumerated."""

    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"

    @swagger_auto_schema(request_body=api_serializer.PasswordResetSerializer)
    def post(self, request):
        serializer = api_serializer.PasswordResetSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip()

        user = api_models.User.objects.filter(email__iexact=email, is_active=True).first()
        if user:
            otp = f"{secrets.randbelow(10**6):06d}"
            user.otp = otp
            user.save(update_fields=["otp"])

            uidb64 = urlsafe_base64_encode(force_bytes(user.pk))
            reset_token = default_token_generator.make_token(user)
            link = (
                f"{settings.CLIENT_URL}/create-password/"
                f"?otp={otp}&uidb64={uidb64}&reset_token={reset_token}"
            )
            try:
                send_mail(
                    subject="Reset your Luminary password",
                    message=(
                        f"Hi {user.full_name or user.username},\n\n"
                        "We received a request to reset your password. "
                        f"Open the link below to choose a new one:\n\n{link}\n\n"
                        "If you didn't ask for this, you can ignore this email."
                    ),
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[user.email],
                )
            except Exception:
                logger.exception("Could not send the password reset e-mail")

        return Response(
            {"message": "If an account exists for that email, a reset link has been sent."},
            status=status.HTTP_200_OK,
        )


class PasswordChangeAPIView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"

    invalid_link = {"detail": "This password reset link is invalid or has expired."}

    @swagger_auto_schema(request_body=api_serializer.PasswordChangeSerializer)
    def post(self, request):
        serializer = api_serializer.PasswordChangeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        try:
            user = api_models.User.objects.get(pk=force_str(urlsafe_base64_decode(data["uidb64"])))
        except (TypeError, ValueError, OverflowError, api_models.User.DoesNotExist):
            return Response(self.invalid_link, status=status.HTTP_400_BAD_REQUEST)

        otp_ok = bool(user.otp) and secrets.compare_digest(user.otp, str(data["otp"]))
        if not (otp_ok and default_token_generator.check_token(user, data["reset_token"])):
            return Response(self.invalid_link, status=status.HTTP_400_BAD_REQUEST)

        api_serializer.run_password_validators(data["password"], user)
        user.set_password(data["password"])
        user.otp = None
        user.save()
        return Response({"message": "Password changed successfully."}, status=status.HTTP_200_OK)


# ---------------------------------------------------------------------------
# Categories & posts (public)
# ---------------------------------------------------------------------------
class CategoryListAPIView(generics.ListAPIView):
    serializer_class = api_serializer.CategorySerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        return api_models.Category.objects.annotate(
            active_post_count=Count("posts", filter=Q(posts__status="Active"))
        ).order_by("title")


class PostCategoryListAPIView(generics.ListAPIView):
    serializer_class = api_serializer.PostListSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        if is_swagger(self):
            return api_models.Post.objects.none()
        category = get_object_or_404(api_models.Category, slug__iexact=self.kwargs["category_slug"])
        return active_posts().filter(category=category)


class PostListAPIView(generics.ListAPIView):
    """Active posts, newest first. Use ``?q=`` to search title, tags, text, category and author."""

    serializer_class = api_serializer.PostListSerializer
    permission_classes = [AllowAny]

    @swagger_auto_schema(
        manual_parameters=[
            openapi.Parameter("q", openapi.IN_QUERY, description="Search text", type=openapi.TYPE_STRING)
        ]
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    def get_queryset(self):
        queryset = active_posts()
        query = self.request.query_params.get("q", "").strip()
        if query:
            queryset = queryset.filter(
                Q(title__icontains=query)
                | Q(tags__icontains=query)
                | Q(description__icontains=query)
                | Q(category__title__icontains=query)
                | Q(user__full_name__icontains=query)
            )
        return queryset


class PostDetailAPIView(generics.RetrieveAPIView):
    serializer_class = api_serializer.PostDetailSerializer
    permission_classes = [AllowAny]

    def get_object(self):
        post = get_object_or_404(post_queryset(), slug=self.kwargs["slug"])
        user = self.request.user
        is_author = user.is_authenticated and post.user_id == user.id

        # Drafts / disabled posts are only visible to their author.
        if post.status != "Active" and not is_author:
            raise Http404

        if not is_author:
            api_models.Post.objects.filter(pk=post.pk).update(view=F("view") + 1)
            post.view += 1
        return post


class LikePostAPIView(APIView):
    permission_classes = [IsAuthenticated]

    @swagger_auto_schema(
        request_body=openapi.Schema(
            type=openapi.TYPE_OBJECT,
            properties={"post_id": openapi.Schema(type=openapi.TYPE_INTEGER)},
            required=["post_id"],
        ),
        responses={200: "Post Disliked", 201: "Post Liked", 400: "Missing post_id", 404: "Post not found"},
    )
    def post(self, request):
        post_id = request.data.get("post_id")
        if not post_id:
            return Response({"error": "'post_id' is required."}, status=status.HTTP_400_BAD_REQUEST)

        post = get_object_or_404(api_models.Post, id=post_id)
        if post.status != "Active" and post.user_id != request.user.id:
            return Response({"error": "Post not found."}, status=status.HTTP_404_NOT_FOUND)

        if post.likes.filter(id=request.user.id).exists():
            post.likes.remove(request.user)
            action_label, is_liked = "Disliked", False
        else:
            post.likes.add(request.user)
            notify(post.user, post, "Like", request.user)
            action_label, is_liked = "Liked", True

        return Response(
            {
                "message": f"Post {action_label}",
                "likes_count": post.likes.count(),
                "is_liked": is_liked,
                "post_id": post.id,
            },
            status=status.HTTP_201_CREATED if is_liked else status.HTTP_200_OK,
        )


class PostCommentAPIView(APIView):
    """Anyone (even logged out) can comment with a name and e-mail."""

    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "comments"

    @swagger_auto_schema(request_body=api_serializer.CommentCreateSerializer)
    def post(self, request):
        serializer = api_serializer.CommentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        comment = api_models.Comment.objects.create(
            post=data["post"],
            name=data["name"].strip(),
            email=data["email"].strip(),
            comment=data["comment"].strip(),
        )
        api_models.Notification.objects.create(user=data["post"].user, post=data["post"], type="Comment")

        return Response(
            {
                "message": "Commented Sent",
                "comment": api_serializer.PublicCommentSerializer(comment).data,
            },
            status=status.HTTP_201_CREATED,
        )


class BookmarkPostAPIView(APIView):
    permission_classes = [IsAuthenticated]

    @swagger_auto_schema(
        request_body=openapi.Schema(
            type=openapi.TYPE_OBJECT,
            properties={"post_id": openapi.Schema(type=openapi.TYPE_INTEGER)},
            required=["post_id"],
        ),
    )
    def post(self, request):
        post_id = request.data.get("post_id")
        if not post_id:
            return Response({"error": "'post_id' is required."}, status=status.HTTP_400_BAD_REQUEST)

        post = get_object_or_404(api_models.Post, id=post_id)
        if post.status != "Active" and post.user_id != request.user.id:
            return Response({"error": "Post not found."}, status=status.HTTP_404_NOT_FOUND)

        bookmark = api_models.Bookmark.objects.filter(post=post, user=request.user).first()
        if bookmark:
            bookmark.delete()
            return Response(
                {"message": "Post Un-Bookmarked", "is_bookmarked": False}, status=status.HTTP_200_OK
            )

        api_models.Bookmark.objects.create(user=request.user, post=post)
        notify(post.user, post, "Bookmark", request.user)
        return Response(
            {"message": "Post Bookmarked", "is_bookmarked": True}, status=status.HTTP_201_CREATED
        )


# ---------------------------------------------------------------------------
# Author dashboard (private: authenticated + owner only)
# ---------------------------------------------------------------------------
class DashboardStats(APIView):
    permission_classes = [IsAuthenticated, IsSelf]

    @swagger_auto_schema(responses={200: api_serializer.AuthorStats(many=True)})
    def get(self, request, user_id):
        posts = api_models.Post.objects.filter(user=request.user)
        stats = {
            "views": posts.aggregate(total=Sum("view"))["total"] or 0,
            "posts": posts.count(),
            "likes": api_models.Post.likes.through.objects.filter(post__user=request.user).count(),
            "bookmarks": api_models.Bookmark.objects.filter(post__user=request.user).count(),
        }
        # The list shape is kept for backwards compatibility with the front-end.
        return Response([stats])


class DashboardPostLists(generics.ListAPIView):
    serializer_class = api_serializer.PostListSerializer
    permission_classes = [IsAuthenticated, IsSelf]

    def get_queryset(self):
        if is_swagger(self):
            return api_models.Post.objects.none()
        return post_queryset().filter(user=self.request.user).order_by("-id")


class DashboardCommentLists(generics.ListAPIView):
    serializer_class = api_serializer.CommentSerializer
    permission_classes = [IsAuthenticated, IsSelf]

    def get_queryset(self):
        if is_swagger(self):
            return api_models.Comment.objects.none()
        return (
            api_models.Comment.objects.filter(post__user=self.request.user)
            .select_related("post")
            .order_by("-date")
        )


class DashboardNotificationLists(generics.ListAPIView):
    serializer_class = api_serializer.NotificationSerializer
    permission_classes = [IsAuthenticated, IsSelf]

    def get_queryset(self):
        if is_swagger(self):
            return api_models.Notification.objects.none()
        return (
            api_models.Notification.objects.filter(seen=False, user=self.request.user)
            .select_related("post")
            .order_by("-date")
        )


class DashboardMarkNotiSeenAPIView(APIView):
    permission_classes = [IsAuthenticated]

    @swagger_auto_schema(
        request_body=openapi.Schema(
            type=openapi.TYPE_OBJECT,
            properties={"noti_id": openapi.Schema(type=openapi.TYPE_INTEGER)},
            required=["noti_id"],
        ),
    )
    def post(self, request):
        noti = get_object_or_404(
            api_models.Notification, id=request.data.get("noti_id"), user=request.user
        )
        noti.seen = True
        noti.save(update_fields=["seen"])
        return Response({"message": "Noti Marked As Seen"}, status=status.HTTP_200_OK)


class DashboardCommentReplyAPIView(APIView):
    permission_classes = [IsAuthenticated]

    @swagger_auto_schema(request_body=api_serializer.CommentReplySerializer)
    def post(self, request):
        serializer = api_serializer.CommentReplySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        comment = get_object_or_404(
            api_models.Comment,
            id=serializer.validated_data["comment_id"],
            post__user=request.user,
        )
        comment.reply = serializer.validated_data["reply"].strip()
        comment.save(update_fields=["reply"])
        return Response({"message": "Comment Response Sent"}, status=status.HTTP_201_CREATED)


def _post_form_data(request):
    """Normalise the incoming form: accept the legacy `post_status` name and ignore
    the placeholder strings that browsers/clients send for 'no new image'."""
    data = {key: value for key, value in request.data.items()}
    if "status" not in data and "post_status" in data:
        data["status"] = data["post_status"]
    if data.get("image") in ("", "undefined", "null", None):
        data.pop("image", None)
    return data


class DashboardPostCreateAPIView(generics.CreateAPIView):
    serializer_class = api_serializer.PostWriteSerializer
    permission_classes = [IsAuthenticated]

    @swagger_auto_schema(request_body=api_serializer.PostWriteSerializer)
    def create(self, request, *args, **kwargs):
        serializer = api_serializer.PostWriteSerializer(data=_post_form_data(request))
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        post = api_models.Post.objects.create(
            user=request.user,
            title=data["title"].strip(),
            image=data.get("image"),
            description=data.get("description") or "",
            tags=data.get("tags", ""),
            category=data["category"],
            status=data["status"],
        )
        return Response(
            {"message": "Post Created Successfully", "id": post.id, "slug": post.slug},
            status=status.HTTP_201_CREATED,
        )


class DashboardPostEditAPIView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = api_serializer.PostDetailSerializer
    permission_classes = [IsAuthenticated, IsSelf]
    http_method_names = ["get", "put", "patch", "delete", "head", "options"]

    def get_object(self):
        return get_object_or_404(post_queryset(), user=self.request.user, id=self.kwargs["post_id"])

    def update(self, request, *args, **kwargs):
        post = self.get_object()
        serializer = api_serializer.PostWriteSerializer(
            data=_post_form_data(request), partial=True
        )
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        for field in ("title", "description", "tags", "category", "status"):
            if field in data:
                setattr(post, field, data[field])
        if data.get("image"):
            post.image = data["image"]
        post.save()
        return Response({"message": "Post Updated Successfully"}, status=status.HTTP_200_OK)


# ---------------------------------------------------------------------------
# Conversations (one-to-one chat between users)
# ---------------------------------------------------------------------------
class ConversationViewSet(
    mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet
):
    serializer_class = api_serializer.ConversationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        if is_swagger(self) or not self.request.user.is_authenticated:
            return api_models.Conversation.objects.none()
        user = self.request.user
        return (
            api_models.Conversation.objects.filter(participants=user)
            .prefetch_related("participants")
            .order_by("-last_message_at")
        )

    def create(self, request, *args, **kwargs):
        """Start (or fetch) a conversation with another user: ``{"user_id": <id>}``."""
        other_user_id = request.data.get("user_id")
        current_user = request.user

        if not other_user_id:
            return Response({"detail": "Missing target user_id."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            other_user = api_models.User.objects.get(id=other_user_id)
        except (api_models.User.DoesNotExist, ValueError, TypeError):
            return Response({"detail": "Target user not found."}, status=status.HTTP_404_NOT_FOUND)

        if current_user.id == other_user.id:
            return Response(
                {"detail": "Cannot start a chat with yourself."}, status=status.HTTP_400_BAD_REQUEST
            )

        existing = (
            api_models.Conversation.objects.filter(participants=current_user)
            .filter(participants=other_user)
            .first()
        )
        if existing:
            return Response(self.get_serializer(existing).data, status=status.HTTP_200_OK)

        conversation = api_models.Conversation.objects.create()
        conversation.participants.add(current_user, other_user)
        return Response(self.get_serializer(conversation).data, status=status.HTTP_201_CREATED)


class MessageViewSet(
    mixins.ListModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet
):
    serializer_class = api_serializer.MessageSerializer
    permission_classes = [permissions.IsAuthenticated]

    def _conversation(self):
        return get_object_or_404(
            api_models.Conversation,
            pk=self.kwargs.get("conversation_pk"),
            participants=self.request.user,
        )

    def get_queryset(self):
        if is_swagger(self):
            return api_models.Message.objects.none()
        conversation = self._conversation()
        return (
            api_models.Message.objects.filter(conversation=conversation)
            .select_related("sender")
            .order_by("timestamp")
        )

    def perform_create(self, serializer):
        conversation = self._conversation()
        serializer.save(sender=self.request.user, conversation=conversation)
        conversation.last_message_at = timezone.now()
        conversation.save(update_fields=["last_message_at"])

    @action(detail=False, methods=["post"], url_path="mark_read")
    def mark_read(self, request, conversation_pk=None):
        conversation = self._conversation()
        updated = (
            conversation.messages.filter(is_read=False)
            .exclude(sender=request.user)
            .update(is_read=True)
        )
        return Response({"detail": f"{updated} messages marked as read."}, status=status.HTTP_200_OK)


# ---------------------------------------------------------------------------
# AI chatbot
# ---------------------------------------------------------------------------
class ChatBotAPIView(APIView):
    """Sends a message (plus optional history) to Gemini and returns the reply."""

    permission_classes = [IsAuthenticated]
    http_method_names = ["post", "options"]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "chatbot"

    @swagger_auto_schema(
        request_body=openapi.Schema(
            type=openapi.TYPE_OBJECT,
            properties={
                "message": openapi.Schema(type=openapi.TYPE_STRING),
                "history": openapi.Schema(
                    type=openapi.TYPE_ARRAY,
                    items=openapi.Schema(
                        type=openapi.TYPE_OBJECT,
                        properties={
                            "role": openapi.Schema(type=openapi.TYPE_STRING, enum=["user", "model"]),
                            "text": openapi.Schema(type=openapi.TYPE_STRING),
                        },
                    ),
                ),
            },
            required=["message"],
        )
    )
    def post(self, request, *args, **kwargs):
        user_message = request.data.get("message")
        if not isinstance(user_message, str) or not user_message.strip():
            return Response(
                {"error": "Message content is required."}, status=status.HTTP_400_BAD_REQUEST
            )
        if len(user_message) > MAX_CHAT_MESSAGE_LENGTH:
            return Response(
                {"error": f"Message is too long (max {MAX_CHAT_MESSAGE_LENGTH} characters)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        raw_history = request.data.get("history") or []
        if not isinstance(raw_history, list):
            raise ValidationError({"history": "History must be a list."})
        history = [
            {"role": item.get("role"), "text": str(item.get("text", ""))[:MAX_CHAT_MESSAGE_LENGTH]}
            for item in raw_history
            if isinstance(item, dict) and item.get("role") in ("user", "model")
        ]

        try:
            reply = get_gemini_response(user_message.strip(), history)
        except ChatbotNotConfigured:
            return Response(
                {"error": "The AI assistant is not configured on this server."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except ChatbotError:
            return Response(
                {"error": "The AI service is unavailable."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response({"response_message": reply}, status=status.HTTP_200_OK)
