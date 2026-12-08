import io
import re
import shutil
import tempfile
from unittest import mock

from django.core import mail
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase, override_settings
from django.urls import reverse
from PIL import Image
from rest_framework.test import APIClient, APITestCase

from api import models as m

PASSWORD = "Sup3r-Secret-pass"
TEMP_MEDIA = tempfile.mkdtemp(prefix="luminary-test-media-")


def make_image(name="photo.png", size=(20, 20), fmt="PNG"):
    buffer = io.BytesIO()
    Image.new("RGB", size, (200, 30, 30)).save(buffer, fmt)
    content_type = "image/png" if fmt == "PNG" else "image/jpeg"
    return SimpleUploadedFile(name, buffer.getvalue(), content_type=content_type)


@override_settings(MEDIA_ROOT=TEMP_MEDIA)
class BaseAPITest(APITestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(TEMP_MEDIA, ignore_errors=True)

    def setUp(self):
        cache.clear()  # reset throttling counters between tests
        self.author = m.User.objects.create_user(
            email="author@example.com", username="author", password=PASSWORD, full_name="Author One"
        )
        self.reader = m.User.objects.create_user(
            email="reader@example.com", username="reader", password=PASSWORD, full_name="Reader Two"
        )
        self.category = m.Category.objects.create(title="Tech")
        self.post = m.Post.objects.create(
            user=self.author,
            title="Hello world",
            description="First post body",
            tags="django,react",
            category=self.category,
            status="Active",
        )
        self.draft = m.Post.objects.create(
            user=self.author, title="Secret draft", description="x", tags="t",
            category=self.category, status="Draft",
        )

    def login(self, user):
        self.client.force_authenticate(user)


# ---------------------------------------------------------------------------
# Registration & authentication
# ---------------------------------------------------------------------------
class AuthTests(BaseAPITest):
    def register(self, email, name="New User", password=PASSWORD, password2=None):
        return self.client.post(
            "/api/v1/user/register/",
            {"full_name": name, "email": email, "password": password, "password2": password2 or password},
            format="json",
        )

    def test_register_creates_user_and_profile(self):
        r = self.register("new@example.com")
        self.assertEqual(r.status_code, 201, r.content)
        user = m.User.objects.get(email="new@example.com")
        self.assertEqual(user.username, "new")
        self.assertTrue(m.Profile.objects.filter(user=user).exists())
        self.assertTrue(user.check_password(PASSWORD))

    def test_register_same_email_prefix_does_not_crash(self):
        """Regression: john@a.com + john@b.com used to raise IntegrityError (HTTP 500)."""
        self.assertEqual(self.register("john@a.com").status_code, 201)
        r = self.register("john@b.com")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(
            sorted(m.User.objects.filter(email__startswith="john@").values_list("username", flat=True)),
            ["john", "john2"],
        )

    def test_register_duplicate_email_case_insensitive(self):
        r = self.register("AUTHOR@example.com")
        self.assertEqual(r.status_code, 400)
        self.assertIn("email", r.json())

    def test_register_password_mismatch_and_weak(self):
        self.assertEqual(self.register("a1@example.com", password2="different-pass").status_code, 400)
        self.assertEqual(self.register("a2@example.com", password="12345678", password2="12345678").status_code, 400)

    def test_login_is_case_insensitive_and_token_has_claims(self):
        r = self.client.post(
            "/api/v1/user/token/", {"email": "Author@Example.com", "password": PASSWORD}, format="json"
        )
        self.assertEqual(r.status_code, 200, r.content)
        self.assertIn("access", r.json())
        from rest_framework_simplejwt.tokens import AccessToken

        token = AccessToken(r.json()["access"])
        self.assertEqual(int(token["user_id"]), self.author.id)
        self.assertEqual(token["username"], "author")
        self.assertNotIn("vendor_id", token.payload)

    def test_login_wrong_password(self):
        r = self.client.post("/api/v1/user/token/", {"email": "author@example.com", "password": "nope"}, format="json")
        self.assertEqual(r.status_code, 401)

    def test_refresh_and_blacklist(self):
        login = self.client.post(
            "/api/v1/user/token/", {"email": "author@example.com", "password": PASSWORD}, format="json"
        ).json()
        r = self.client.post("/api/v1/user/token/refresh/", {"refresh": login["refresh"]}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertIn("refresh", r.json())  # rotated
        r = self.client.post("/api/v1/user/token/blacklist/", {"refresh": r.json()["refresh"]}, format="json")
        self.assertEqual(r.status_code, 200)


class PasswordResetTests(BaseAPITest):
    def _request_reset(self, email="author@example.com"):
        return self.client.post("/api/v1/user/password-reset/", {"email": email}, format="json")

    def _link_params(self):
        body = mail.outbox[-1].body
        return dict(re.findall(r"[?&](otp|uidb64|reset_token)=([^&\s]+)", body))

    def test_full_reset_flow(self):
        self.assertEqual(self._request_reset().status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        params = self._link_params()
        self.assertEqual(set(params), {"otp", "uidb64", "reset_token"})
        r = self.client.post("/api/v1/user/password-change/", {**params, "password": "Brand-new-pass-77"}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        self.author.refresh_from_db()
        self.assertTrue(self.author.check_password("Brand-new-pass-77"))
        self.assertIsNone(self.author.otp)
        # the same link cannot be reused
        r = self.client.post("/api/v1/user/password-change/", {**params, "password": "Another-pass-88"}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_unknown_email_does_not_reveal_anything(self):
        r = self._request_reset("ghost@example.com")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(len(mail.outbox), 0)

    def test_wrong_otp_or_token_rejected(self):
        self._request_reset()
        params = self._link_params()
        bad_otp = {**params, "otp": "000000" if params["otp"] != "000000" else "111111", "password": "Brand-new-pass-77"}
        self.assertEqual(self.client.post("/api/v1/user/password-change/", bad_otp, format="json").status_code, 400)
        bad_token = {**params, "reset_token": "x-y", "password": "Brand-new-pass-77"}
        self.assertEqual(self.client.post("/api/v1/user/password-change/", bad_token, format="json").status_code, 400)

    def test_weak_new_password_rejected(self):
        self._request_reset()
        r = self.client.post("/api/v1/user/password-change/", {**self._link_params(), "password": "123"}, format="json")
        self.assertEqual(r.status_code, 400)


# ---------------------------------------------------------------------------
# Public posts
# ---------------------------------------------------------------------------
class PublicPostTests(BaseAPITest):
    def test_list_never_leaks_sensitive_user_data(self):
        """Regression: the list used to expose password hashes, OTPs and e-mails of
        every author and every liker."""
        self.post.likes.add(self.reader)
        r = self.client.get("/api/v1/post/lists/")
        self.assertEqual(r.status_code, 200)
        body = r.content.decode()
        for secret in ("password", "otp", "is_superuser", "is_staff", "email", "author@example.com", "reader@example.com"):
            self.assertNotIn(secret, body, f"{secret!r} leaked")
        item = r.json()[0]
        self.assertEqual(set(item["user"]), {"id", "full_name", "username"})
        self.assertEqual(item["likes"], [self.reader.id])  # ids only

    def test_list_only_shows_active_posts_newest_first(self):
        newer = m.Post.objects.create(user=self.author, title="Newer", tags="x", category=self.category)
        m.Post.objects.create(user=self.author, title="Disabled one", tags="x", status="Disabled")
        slugs = [p["slug"] for p in self.client.get("/api/v1/post/lists/").json()]
        self.assertEqual(slugs, [newer.slug, self.post.slug])

    def test_search(self):
        r = self.client.get("/api/v1/post/lists/", {"q": "django"})
        self.assertEqual([p["id"] for p in r.json()], [self.post.id])
        self.assertEqual(self.client.get("/api/v1/post/lists/", {"q": "zzz-nothing"}).json(), [])
        # drafts never show up in search
        self.assertEqual(self.client.get("/api/v1/post/lists/", {"q": "Secret draft"}).json(), [])

    def test_detail_counts_views_and_hides_private_data(self):
        r = self.client.get(f"/api/v1/post/detail/{self.post.slug}/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["view"], 1)
        self.client.get(f"/api/v1/post/detail/{self.post.slug}/")
        self.post.refresh_from_db()
        self.assertEqual(self.post.view, 2)
        for secret in ("password", "otp", "reader@example.com"):
            self.assertNotIn(secret, r.content.decode())

    def test_detail_missing_post_is_404_not_500(self):
        self.assertEqual(self.client.get("/api/v1/post/detail/does-not-exist/").status_code, 404)

    def test_author_views_do_not_inflate_counter_and_can_see_draft(self):
        self.login(self.author)
        self.assertEqual(self.client.get(f"/api/v1/post/detail/{self.draft.slug}/").status_code, 200)
        self.client.get(f"/api/v1/post/detail/{self.post.slug}/")
        self.post.refresh_from_db()
        self.assertEqual(self.post.view, 0)

    def test_draft_is_hidden_from_everyone_else(self):
        self.assertEqual(self.client.get(f"/api/v1/post/detail/{self.draft.slug}/").status_code, 404)
        self.login(self.reader)
        self.assertEqual(self.client.get(f"/api/v1/post/detail/{self.draft.slug}/").status_code, 404)

    def test_detail_flags_for_logged_in_user(self):
        self.post.likes.add(self.reader)
        m.Bookmark.objects.create(user=self.reader, post=self.post)
        self.login(self.reader)
        data = self.client.get(f"/api/v1/post/detail/{self.post.slug}/").json()
        self.assertTrue(data["is_liked_by_user"])
        self.assertTrue(data["is_bookmarked_by_user"])
        self.client.force_authenticate(None)
        data = self.client.get(f"/api/v1/post/detail/{self.post.slug}/").json()
        self.assertFalse(data["is_liked_by_user"])

    def test_categories_count_only_active_posts(self):
        data = self.client.get("/api/v1/post/category/list/").json()
        self.assertEqual(data[0]["post_count"], 1)  # the draft is not counted

    def test_category_posts_and_missing_category(self):
        r = self.client.get("/api/v1/post/category/posts/tech/")  # case-insensitive slug
        self.assertEqual(r.status_code, 200)
        self.assertEqual(len(r.json()), 1)
        self.assertEqual(self.client.get("/api/v1/post/category/posts/nope/").status_code, 404)


# ---------------------------------------------------------------------------
# Interactions
# ---------------------------------------------------------------------------
class InteractionTests(BaseAPITest):
    def test_like_requires_authentication(self):
        r = self.client.post("/api/v1/post/like-post/", {"post_id": self.post.id}, format="json")
        self.assertEqual(r.status_code, 401)

    def test_like_toggle_uses_session_user_not_body(self):
        self.login(self.reader)
        # A spoofed user_id in the body must be ignored.
        r = self.client.post("/api/v1/post/like-post/", {"post_id": self.post.id, "user_id": self.author.id}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.json()["likes_count"], 1)
        self.assertEqual(list(self.post.likes.values_list("id", flat=True)), [self.reader.id])
        r = self.client.post("/api/v1/post/like-post/", {"post_id": self.post.id}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertFalse(r.json()["is_liked"])

    def test_like_creates_notification_but_not_for_own_post(self):
        self.login(self.reader)
        self.client.post("/api/v1/post/like-post/", {"post_id": self.post.id}, format="json")
        self.assertEqual(m.Notification.objects.filter(user=self.author, type="Like").count(), 1)
        self.login(self.author)
        self.client.post("/api/v1/post/like-post/", {"post_id": self.post.id}, format="json")
        self.assertEqual(m.Notification.objects.filter(user=self.author).count(), 1)

    def test_like_validation_and_404(self):
        self.login(self.reader)
        self.assertEqual(self.client.post("/api/v1/post/like-post/", {}, format="json").status_code, 400)
        self.assertEqual(self.client.post("/api/v1/post/like-post/", {"post_id": 99999}, format="json").status_code, 404)
        # cannot like someone else's draft
        self.assertEqual(self.client.post("/api/v1/post/like-post/", {"post_id": self.draft.id}, format="json").status_code, 404)

    def test_bookmark_toggle(self):
        self.login(self.reader)
        r = self.client.post("/api/v1/post/bookmark-post/", {"post_id": self.post.id}, format="json")
        self.assertEqual((r.status_code, r.json()["is_bookmarked"]), (201, True))
        r = self.client.post("/api/v1/post/bookmark-post/", {"post_id": self.post.id}, format="json")
        self.assertEqual((r.status_code, r.json()["is_bookmarked"]), (200, False))
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post("/api/v1/post/bookmark-post/", {"post_id": self.post.id}, format="json").status_code, 401)

    def test_comment_anonymous_ok_and_validated(self):
        payload = {"post_id": self.post.id, "name": "Visitor", "email": "v@example.com", "comment": "Nice!"}
        r = self.client.post("/api/v1/post/comment-post/", payload, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.json()["comment"]["name"], "Visitor")
        self.assertNotIn("email", r.json()["comment"])
        self.assertEqual(m.Notification.objects.filter(user=self.author, type="Comment").count(), 1)
        for bad in ({**payload, "email": "not-an-email"}, {**payload, "comment": ""}, {**payload, "post_id": 99999}, {**payload, "post_id": self.draft.id}):
            self.assertEqual(self.client.post("/api/v1/post/comment-post/", bad, format="json").status_code, 400)
        detail = self.client.get(f"/api/v1/post/detail/{self.post.slug}/").json()
        self.assertEqual(len(detail["comments"]), 1)
        self.assertNotIn("v@example.com", str(detail))

    def test_comment_rate_limit(self):
        payload = {"post_id": self.post.id, "name": "Spam", "email": "s@example.com", "comment": "x"}
        codes = [self.client.post("/api/v1/post/comment-post/", payload, format="json").status_code for _ in range(12)]
        self.assertEqual(codes.count(201), 10)
        self.assertIn(429, codes)


# ---------------------------------------------------------------------------
# Dashboard
# ---------------------------------------------------------------------------
class DashboardTests(BaseAPITest):
    def test_all_dashboard_endpoints_require_login(self):
        a = self.author.id
        for url in (
            f"/api/v1/author/dashboard/stats/{a}/",
            f"/api/v1/author/dashboard/post-list/{a}/",
            f"/api/v1/author/dashboard/comment-list/{a}/",
            f"/api/v1/author/dashboard/noti-list/{a}/",
        ):
            self.assertEqual(self.client.get(url).status_code, 401, url)

    def test_cannot_read_another_users_dashboard(self):
        self.login(self.reader)
        a = self.author.id
        for url in (
            f"/api/v1/author/dashboard/stats/{a}/",
            f"/api/v1/author/dashboard/post-list/{a}/",
            f"/api/v1/author/dashboard/comment-list/{a}/",
            f"/api/v1/author/dashboard/noti-list/{a}/",
        ):
            self.assertEqual(self.client.get(url).status_code, 403, url)

    def test_stats_are_correct(self):
        """Regression: likes used to be Sum(user ids) and bookmarks counted the whole site."""
        m.Post.objects.filter(pk=self.post.pk).update(view=10)
        m.Post.objects.filter(pk=self.draft.pk).update(view=5)
        self.post.likes.add(self.reader)  # reader has id 2 -> old code reported "2" likes
        m.Bookmark.objects.create(user=self.reader, post=self.post)
        other = m.Post.objects.create(user=self.reader, title="Not mine", tags="t")
        m.Bookmark.objects.create(user=self.author, post=other)  # should not count for author
        self.login(self.author)
        stats = self.client.get(f"/api/v1/author/dashboard/stats/{self.author.id}/").json()
        self.assertEqual(stats, [{"views": 15, "posts": 2, "likes": 1, "bookmarks": 1}])

    def test_stats_for_user_without_posts(self):
        self.login(self.reader)
        stats = self.client.get(f"/api/v1/author/dashboard/stats/{self.reader.id}/").json()
        self.assertEqual(stats, [{"views": 0, "posts": 0, "likes": 0, "bookmarks": 0}])

    def test_post_list_includes_drafts_for_owner(self):
        self.login(self.author)
        r = self.client.get(f"/api/v1/author/dashboard/post-list/{self.author.id}/")
        self.assertEqual({p["status"] for p in r.json()}, {"Active", "Draft"})

    def test_comments_list_and_reply_ownership(self):
        c = m.Comment.objects.create(post=self.post, name="V", email="v@example.com", comment="hi")
        self.login(self.author)
        data = self.client.get(f"/api/v1/author/dashboard/comment-list/{self.author.id}/").json()
        self.assertEqual(data[0]["email"], "v@example.com")
        self.assertEqual(data[0]["post"]["slug"], self.post.slug)
        r = self.client.post("/api/v1/author/dashboard/reply-comment/", {"comment_id": c.id, "reply": "Thanks"}, format="json")
        self.assertEqual(r.status_code, 201)
        c.refresh_from_db()
        self.assertEqual(c.reply, "Thanks")
        # someone else cannot reply on the author's post
        self.login(self.reader)
        r = self.client.post("/api/v1/author/dashboard/reply-comment/", {"comment_id": c.id, "reply": "Hacked"}, format="json")
        self.assertEqual(r.status_code, 404)
        self.login(self.author)
        self.assertEqual(self.client.post("/api/v1/author/dashboard/reply-comment/", {"comment_id": c.id, "reply": ""}, format="json").status_code, 400)

    def test_notifications_and_mark_seen_ownership(self):
        n = m.Notification.objects.create(user=self.author, post=self.post, type="Like")
        self.login(self.author)
        data = self.client.get(f"/api/v1/author/dashboard/noti-list/{self.author.id}/").json()
        self.assertEqual(data[0]["post"]["title"], "Hello world")
        self.assertNotIn("password", str(data))
        self.login(self.reader)
        self.assertEqual(self.client.post("/api/v1/author/dashboard/noti-mark-seen/", {"noti_id": n.id}, format="json").status_code, 404)
        self.login(self.author)
        self.assertEqual(self.client.post("/api/v1/author/dashboard/noti-mark-seen/", {"noti_id": n.id}, format="json").status_code, 200)
        self.assertEqual(self.client.get(f"/api/v1/author/dashboard/noti-list/{self.author.id}/").json(), [])
        self.assertEqual(self.client.post("/api/v1/author/dashboard/noti-mark-seen/", {"noti_id": 9999}, format="json").status_code, 404)


class PostCrudTests(BaseAPITest):
    create_url = "/api/v1/author/dashboard/post-create/"

    def form(self, **overrides):
        data = {
            "title": "Fresh post",
            "description": "Body",
            "tags": "a, b",
            "category": self.category.id,
            "post_status": "Active",
            "image": make_image(),
        }
        data.update(overrides)
        return {k: v for k, v in data.items() if v is not None}

    def test_create_requires_login(self):
        self.assertEqual(self.client.post(self.create_url, self.form(), format="multipart").status_code, 401)

    def test_create_uses_session_user_and_legacy_post_status(self):
        self.login(self.author)
        r = self.client.post(self.create_url, {**self.form(), "user_id": self.reader.id, "post_status": "Draft"}, format="multipart")
        self.assertEqual(r.status_code, 201, r.content)
        post = m.Post.objects.get(pk=r.json()["id"])
        self.assertEqual((post.user, post.status), (self.author, "Draft"))
        self.assertTrue(post.slug.startswith("fresh-post-"))
        self.assertTrue(post.image.name.startswith("image/"))
        self.assertEqual(post.profile, self.author.profile)

    def test_create_validation(self):
        self.login(self.author)
        cases = [
            self.form(title=""),
            self.form(title="x" * 101),
            self.form(category="not-a-number"),
            self.form(category=9999),
            self.form(post_status="Published"),
            self.form(image=SimpleUploadedFile("evil.html", b"<script>alert(1)</script>", content_type="text/html")),
        ]
        for payload in cases:
            r = self.client.post(self.create_url, payload, format="multipart")
            self.assertEqual(r.status_code, 400, payload)
        self.assertEqual(m.Post.objects.count(), 2)  # nothing was created

    def test_create_without_image_is_allowed_by_the_api(self):
        self.login(self.author)
        r = self.client.post(self.create_url, self.form(image=None), format="multipart")
        self.assertEqual(r.status_code, 201)

    def test_edit_flow(self):
        self.login(self.author)
        url = f"/api/v1/author/dashboard/post-detail/{self.author.id}/{self.post.id}/"
        got = self.client.get(url).json()
        self.assertEqual(got["category"]["id"], self.category.id)
        self.assertEqual(got["description"], "First post body")
        r = self.client.patch(url, {"title": "Renamed", "category": self.category.id, "post_status": "Draft", "image": "undefined"}, format="multipart")
        self.assertEqual(r.status_code, 200, r.content)
        self.post.refresh_from_db()
        self.assertEqual((self.post.title, self.post.status), ("Renamed", "Draft"))
        self.assertEqual(self.post.description, "First post body")  # untouched fields kept
        r = self.client.patch(url, {"image": make_image("new.png")}, format="multipart")
        self.assertEqual(r.status_code, 200)
        self.post.refresh_from_db()
        self.assertIn("new", self.post.image.name)

    def test_edit_and_delete_are_owner_only(self):
        url = f"/api/v1/author/dashboard/post-detail/{self.author.id}/{self.post.id}/"
        self.login(self.reader)
        self.assertEqual(self.client.patch(url, {"title": "x"}, format="multipart").status_code, 403)
        self.assertEqual(self.client.delete(url).status_code, 403)
        # reader pretending to be themselves but pointing at someone else's post id
        own_url = f"/api/v1/author/dashboard/post-detail/{self.reader.id}/{self.post.id}/"
        self.assertEqual(self.client.delete(own_url).status_code, 404)
        self.assertTrue(m.Post.objects.filter(pk=self.post.pk).exists())
        self.login(self.author)
        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertFalse(m.Post.objects.filter(pk=self.post.pk).exists())

    def test_slugs_are_unique_for_identical_titles(self):
        slugs = {m.Post.objects.create(user=self.author, title="Same title", tags="t").slug for _ in range(30)}
        self.assertEqual(len(slugs), 30)


# ---------------------------------------------------------------------------
# Profiles
# ---------------------------------------------------------------------------
class ProfileTests(BaseAPITest):
    def url(self, user):
        return f"/api/v1/user/profile/{user.id}/"

    def test_public_read_is_safe(self):
        r = self.client.get(self.url(self.author))
        self.assertEqual(r.status_code, 200)
        data = r.json()
        self.assertEqual(data["full_name"], "Author One")
        self.assertIn("country", data)
        self.assertEqual(set(data["user"]), {"id", "full_name", "username"})
        self.assertNotIn("author@example.com", r.content.decode())

    def test_anonymous_cannot_edit_profile(self):
        """Regression: anyone could PATCH any profile."""
        r = self.client.patch(self.url(self.author), {"full_name": "HACKED"}, format="json")
        self.assertEqual(r.status_code, 401)
        self.assertEqual(m.Profile.objects.get(user=self.author).full_name, "Author One")

    def test_other_user_cannot_edit_profile(self):
        self.login(self.reader)
        self.assertEqual(self.client.patch(self.url(self.author), {"full_name": "HACKED"}, format="json").status_code, 403)

    def test_owner_can_edit_including_country_and_image(self):
        self.login(self.author)
        r = self.client.patch(
            self.url(self.author),
            {"full_name": "New Name", "country": "India", "bio": "hi", "image": make_image("me.png")},
            format="multipart",
        )
        self.assertEqual(r.status_code, 200, r.content)
        profile = m.Profile.objects.get(user=self.author)
        self.assertEqual((profile.full_name, profile.country), ("New Name", "India"))
        self.assertIn("me", profile.image.name)

    def test_legacy_null_strings_are_treated_as_empty(self):
        """The old front-end saved the text "null" for empty profile fields."""
        m.Profile.objects.filter(user=self.author).update(about="null", facebook="null", country="undefined", bio="Hi")
        data = self.client.get(self.url(self.author)).json()
        self.assertEqual((data["about"], data["facebook"], data["country"], data["bio"]), ("", "", "", "Hi"))
        post = self.client.get(f"/api/v1/post/detail/{self.post.slug}/").json()
        self.assertEqual(post["profile"]["about"], "")
        self.login(self.author)
        self.client.patch(self.url(self.author), {"twitter": "null", "about": "real text"}, format="multipart")
        profile = m.Profile.objects.get(user=self.author)
        self.assertEqual((profile.twitter, profile.about), ("", "real text"))

    def test_profile_image_must_be_an_image(self):
        self.login(self.author)
        bad = SimpleUploadedFile("x.png", b"not really an image", content_type="image/png")
        self.assertEqual(self.client.patch(self.url(self.author), {"image": bad}, format="multipart").status_code, 400)

    def test_unknown_user_is_404(self):
        self.assertEqual(self.client.get("/api/v1/user/profile/99999/").status_code, 404)


# ---------------------------------------------------------------------------
# Conversations & chatbot
# ---------------------------------------------------------------------------
class ConversationTests(BaseAPITest):
    def test_routes_exist_and_flow_works(self):
        """Regression: these routes were defined but never included in urlpatterns (404)."""
        self.assertEqual(self.client.get("/api/v1/conversations/").status_code, 401)
        self.login(self.author)
        r = self.client.post("/api/v1/conversations/", {"user_id": self.reader.id}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        conv_id = r.json()["id"]
        self.assertEqual(r.json()["other_user_id"], self.reader.id)
        # second call returns the existing conversation
        self.assertEqual(self.client.post("/api/v1/conversations/", {"user_id": self.reader.id}, format="json").status_code, 200)

        # messages: used to crash with NameError (`serializers` not imported)
        url = f"/api/v1/conversations/{conv_id}/messages/"
        r = self.client.post(url, {"content": "Hello!"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.json()["sender_id"], self.author.id)
        self.assertEqual(len(self.client.get(url).json()), 1)

        self.login(self.reader)
        self.assertEqual(self.client.post(f"{url}mark_read/").status_code, 200)
        self.assertTrue(m.Message.objects.get().is_read)

    def test_conversation_validation_and_privacy(self):
        self.login(self.author)
        self.assertEqual(self.client.post("/api/v1/conversations/", {}, format="json").status_code, 400)
        self.assertEqual(self.client.post("/api/v1/conversations/", {"user_id": self.author.id}, format="json").status_code, 400)
        self.assertEqual(self.client.post("/api/v1/conversations/", {"user_id": 9999}, format="json").status_code, 404)
        stranger = m.User.objects.create_user(email="s@example.com", username="s", password=PASSWORD)
        conv = m.Conversation.objects.create()
        conv.participants.add(self.reader, stranger)
        self.assertEqual(self.client.get(f"/api/v1/conversations/{conv.id}/messages/").status_code, 404)
        self.assertEqual(self.client.post(f"/api/v1/conversations/{conv.id}/messages/", {"content": "x"}, format="json").status_code, 404)
        self.assertEqual(self.client.get("/api/v1/conversations/").json(), [])


class ChatbotTests(BaseAPITest):
    url = "/api/v1/chatbot/start-chat/"

    def test_requires_login(self):
        self.assertEqual(self.client.post(self.url, {"message": "hi"}, format="json").status_code, 401)

    def test_validation(self):
        self.login(self.author)
        self.assertEqual(self.client.post(self.url, {}, format="json").status_code, 400)
        self.assertEqual(self.client.post(self.url, {"message": "   "}, format="json").status_code, 400)
        self.assertEqual(self.client.post(self.url, {"message": "x" * 2001}, format="json").status_code, 400)
        self.assertEqual(self.client.post(self.url, {"message": "hi", "history": "nope"}, format="json").status_code, 400)

    @mock.patch("api.views.get_gemini_response", return_value="Hello from Gemini")
    def test_success_and_history_is_sanitised(self, fake):
        self.login(self.author)
        history = [{"role": "user", "text": "a"}, {"role": "hacker", "text": "b"}, "junk", {"role": "model", "text": "c"}]
        r = self.client.post(self.url, {"message": " hi ", "history": history}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json(), {"response_message": "Hello from Gemini"})
        fake.assert_called_once_with("hi", [{"role": "user", "text": "a"}, {"role": "model", "text": "c"}])

    def test_not_configured_returns_503(self):
        self.login(self.author)
        with override_settings(GEMINI_API_KEY=""):
            import api.chatbot_core as core

            core._client = None
            r = self.client.post(self.url, {"message": "hi"}, format="json")
        self.assertEqual(r.status_code, 503)
        self.assertIn("not configured", r.json()["error"])

    @mock.patch("api.views.get_gemini_response", side_effect=__import__("api.chatbot_core", fromlist=["x"]).ChatbotError("boom"))
    def test_upstream_failure_returns_503(self, _fake):
        self.login(self.author)
        self.assertEqual(self.client.post(self.url, {"message": "hi"}, format="json").status_code, 503)


class ChatbotCoreTests(TestCase):
    """Exercises the real SDK types (only the network call is faked)."""

    def setUp(self):
        import api.chatbot_core as core

        self.core = core
        core._client = None

    def tearDown(self):
        self.core._client = None

    @override_settings(GEMINI_API_KEY="fake-key", GEMINI_MODEL="gemini-test")
    def test_builds_contents_with_keyword_text_and_returns_reply(self):
        """Regression: `Part.from_text(str)` raised 'takes 1 positional argument but 2 were given'."""
        fake_client = mock.Mock()
        fake_client.models.generate_content.return_value = mock.Mock(candidates=[], text="  Hi there  ")
        self.core._client = fake_client

        reply = self.core.get_gemini_response("new question", [{"role": "user", "text": "old"}, {"role": "model", "text": "answer"}])

        self.assertEqual(reply, "Hi there")
        kwargs = fake_client.models.generate_content.call_args.kwargs
        self.assertEqual(kwargs["model"], "gemini-test")
        roles = [c.role for c in kwargs["contents"]]
        texts = [c.parts[0].text for c in kwargs["contents"]]
        self.assertEqual(roles, ["user", "model", "user"])
        self.assertEqual(texts, ["old", "answer", "new question"])

    @override_settings(GEMINI_API_KEY="fake-key")
    def test_history_is_capped(self):
        fake_client = mock.Mock()
        fake_client.models.generate_content.return_value = mock.Mock(candidates=[], text="ok")
        self.core._client = fake_client
        history = [{"role": "user", "text": str(i)} for i in range(50)]
        self.core.get_gemini_response("q", history)
        contents = fake_client.models.generate_content.call_args.kwargs["contents"]
        self.assertEqual(len(contents), self.core.MAX_HISTORY_MESSAGES + 1)

    @override_settings(GEMINI_API_KEY="fake-key")
    def test_blocked_or_empty_response_is_handled(self):
        from google.genai import types

        fake_client = mock.Mock()
        blocked = mock.Mock(candidates=[mock.Mock(finish_reason=types.FinishReason.SAFETY)], text=None)
        fake_client.models.generate_content.return_value = blocked
        self.core._client = fake_client
        self.assertEqual(self.core.get_gemini_response("q"), self.core.SAFETY_MESSAGE)
        fake_client.models.generate_content.return_value = mock.Mock(candidates=[], text=None)
        self.assertEqual(self.core.get_gemini_response("q"), self.core.SAFETY_MESSAGE)

    @override_settings(GEMINI_API_KEY="fake-key")
    def test_api_errors_are_wrapped(self):
        fake_client = mock.Mock()
        fake_client.models.generate_content.side_effect = RuntimeError("network down")
        self.core._client = fake_client
        with self.assertRaises(self.core.ChatbotError):
            self.core.get_gemini_response("q")

    @override_settings(GEMINI_API_KEY="")
    def test_missing_key_does_not_crash_import_and_raises_cleanly(self):
        with self.assertRaises(self.core.ChatbotNotConfigured):
            self.core.get_gemini_response("q")


# ---------------------------------------------------------------------------
# Admin & project-level checks
# ---------------------------------------------------------------------------
class AdminSmokeTests(TestCase):
    def test_admin_pages_load(self):
        admin_user = m.User.objects.create_superuser(username="root", email="root@example.com", password=PASSWORD)
        cat = m.Category.objects.create(title="C")
        post = m.Post.objects.create(user=admin_user, title="P", tags="t", category=cat)
        client = Client()
        client.force_login(admin_user)
        urls = [
            "/admin/",
            "/admin/api/user/",
            "/admin/api/user/add/",
            f"/admin/api/user/{admin_user.id}/change/",
            "/admin/api/profile/",
            "/admin/api/profile/?q=root",
            "/admin/api/post/",
            f"/admin/api/post/{post.id}/change/",
            "/admin/api/category/",
            "/admin/api/comment/",
            "/admin/api/bookmark/",
            "/admin/api/notification/",
            "/admin/api/conversation/",
            "/admin/api/message/",
        ]
        for url in urls:
            self.assertEqual(client.get(url).status_code, 200, url)

    def test_admin_can_create_user_with_hashed_password(self):
        admin_user = m.User.objects.create_superuser(username="root", email="root@example.com", password=PASSWORD)
        client = Client()
        client.force_login(admin_user)
        r = client.post(
            "/admin/api/user/add/",
            {"email": "made@example.com", "username": "made", "full_name": "Made", "password1": PASSWORD, "password2": PASSWORD},
        )
        self.assertEqual(r.status_code, 302, r.content[:300])
        created = m.User.objects.get(email="made@example.com")
        self.assertTrue(created.check_password(PASSWORD))
        self.assertNotEqual(created.password, PASSWORD)


class ModelTests(TestCase):
    def test_profile_signal_creates_exactly_one_profile(self):
        user = m.User.objects.create_user(email="p@example.com", username="p", password=PASSWORD)
        user.save()
        user.save()
        self.assertEqual(m.Profile.objects.filter(user=user).count(), 1)
        self.assertEqual(user.profile.full_name, "p")

    def test_user_defaults_and_email_without_prefix_clash(self):
        user = m.User(email="Zed@Example.com", password="x")
        user.save()
        self.assertEqual(user.full_name, "Zed")
        self.assertEqual(user.username, "Zed")

    def test_profile_thumbnail_html_is_escaped(self):
        user = m.User.objects.create_user(email="t@example.com", username="t", password=PASSWORD)
        profile = user.profile
        profile.image = 'x" onerror="alert(1).png'
        self.assertNotIn('onerror="alert', str(profile.thumbnail()))

    def test_no_pending_model_changes(self):
        """Models and migrations must stay in sync."""
        from django.core.management import call_command

        call_command("makemigrations", "--check", "--dry-run", verbosity=0)

    def test_swagger_schema_generates(self):
        from drf_yasg import openapi
        from drf_yasg.generators import OpenAPISchemaGenerator

        schema = OpenAPISchemaGenerator(info=openapi.Info(title="t", default_version="v1")).get_schema(
            request=None, public=True
        )
        self.assertIn("/post/lists/", schema["paths"])
        self.assertIn("/conversations/", schema["paths"])
