from django.urls import include, path
from rest_framework.routers import SimpleRouter
from rest_framework_nested import routers
from rest_framework_simplejwt.views import TokenBlacklistView, TokenRefreshView

from api import views as api_views

# /conversations/ and /conversations/<pk>/
router = SimpleRouter()
router.register(r"conversations", api_views.ConversationViewSet, basename="conversation")

# /conversations/<pk>/messages/ and /conversations/<pk>/messages/mark_read/
conversations_router = routers.NestedSimpleRouter(router, r"conversations", lookup="conversation")
conversations_router.register(
    r"messages", api_views.MessageViewSet, basename="conversation-messages"
)

urlpatterns = [
    # Auth
    path("user/token/", api_views.MyTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("user/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("user/token/blacklist/", TokenBlacklistView.as_view(), name="token_blacklist"),
    path("user/register/", api_views.RegisterView.as_view(), name="auth_register"),
    path("user/password-reset/", api_views.PasswordResetRequestAPIView.as_view(), name="password_reset"),
    path("user/password-change/", api_views.PasswordChangeAPIView.as_view(), name="password_change"),
    path("user/profile/<int:user_id>/", api_views.ProfileView.as_view(), name="user_profile"),
    # Posts (public)
    path("post/category/list/", api_views.CategoryListAPIView.as_view()),
    path("post/category/posts/<str:category_slug>/", api_views.PostCategoryListAPIView.as_view()),
    path("post/lists/", api_views.PostListAPIView.as_view()),
    path("post/detail/<slug:slug>/", api_views.PostDetailAPIView.as_view()),
    path("post/like-post/", api_views.LikePostAPIView.as_view()),
    path("post/comment-post/", api_views.PostCommentAPIView.as_view()),
    path("post/bookmark-post/", api_views.BookmarkPostAPIView.as_view()),
    # Author dashboard (private)
    path("author/dashboard/stats/<int:user_id>/", api_views.DashboardStats.as_view()),
    path("author/dashboard/post-list/<int:user_id>/", api_views.DashboardPostLists.as_view()),
    path("author/dashboard/comment-list/<int:user_id>/", api_views.DashboardCommentLists.as_view()),
    path("author/dashboard/noti-list/<int:user_id>/", api_views.DashboardNotificationLists.as_view()),
    path("author/dashboard/noti-mark-seen/", api_views.DashboardMarkNotiSeenAPIView.as_view()),
    path("author/dashboard/reply-comment/", api_views.DashboardCommentReplyAPIView.as_view()),
    path("author/dashboard/post-create/", api_views.DashboardPostCreateAPIView.as_view()),
    path(
        "author/dashboard/post-detail/<int:user_id>/<int:post_id>/",
        api_views.DashboardPostEditAPIView.as_view(),
    ),
    # AI chatbot
    path("chatbot/start-chat/", api_views.ChatBotAPIView.as_view(), name="chatbot-start"),
    # Conversations & messages (previously defined but never routed)
    path("", include(router.urls)),
    path("", include(conversations_router.urls)),
]
