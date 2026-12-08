# Luminary — what was fixed and improved

Verified with: 68 backend tests, ESLint (0 problems; was 35 errors + 8 warnings), production build, and automated
browser tests on phone / tablet / desktop (every route, plus full user flows).

## 1. Security & data-leak fixes (backend)
| Problem | Fix |
|---|---|
| `/post/lists/` and post detail **publicly exposed every author's and liker's password hash, OTP, e-mail, `is_superuser`** (serializers used `fields="__all__"` + `depth`) | Rewrote serializers with explicit, safe fields. Users are exposed only as `id / username / full_name`. |
| Commenters' e-mails were public on every post | Public comments no longer include e-mail (the author still sees it in the dashboard). |
| Anyone (even logged out) could **edit any user's profile** | Profile is public to read, editable only by its owner. |
| Dashboard endpoints (stats, posts, comments, notifications) were open to anyone who guessed a `user_id` | Require login **and** `user_id` must be your own (401/403 otherwise). |
| Like / bookmark / create / edit / delete trusted a `user_id` sent by the browser | Always use the authenticated user; edit/delete/reply/mark-seen check ownership. |
| Draft & disabled posts were public | Public lists/search/detail show **Active** posts only; authors can still open their own drafts. |
| Uploads accepted any file type (e.g. HTML) | Images are validated (real image, ≤ 5 MB). |
| Author-written HTML rendered unsanitised (XSS) | Sanitised with DOMPurify on the front end. |
| No rate limits | Throttling on login/register, comments, password reset and the chatbot. |
| `CORS_ALLOW_ALL_ORIGINS=True` always; swagger docs always public | CORS/DEBUG/hosts are env-driven; API docs only when `DEBUG=True`. |
| Original tutorial author's e-mail/Youtube link left in swagger/footer | Removed. |

## 2. Backend bugs fixed
- **Chatbot was broken**: `types.Part.from_text(str)` → the SDK needs `text=` (the old "FIX" comment was the bug). Client is now created lazily (a missing API key used to crash the whole server at import), history is validated/capped, blocked/empty replies and API errors are handled, clear 503 messages.
- **Dashboard stats were wrong**: "likes" summed *user IDs*; "bookmarks" counted the whole site; views could be `null`. Now correct.
- **Registration crashed (HTTP 500)** when two e-mails shared a prefix (`john@a.com`, `john@b.com`) → unique usernames; duplicate e-mail gives a clean 400; password validated against the user; case-insensitive e-mail login.
- **Conversations / messages**: routes were defined but never included (404), and `MessageViewSet` raised `NameError`. Fixed, and made participant-only (no editing other people's messages).
- **Password reset didn't exist** on the backend though the pages called it. Implemented (`user/password-reset/`, `user/password-change/`) — one-time OTP + expiring token, no e-mail enumeration.
- Missing posts/categories/comments returned **500** instead of 404 (bare `.get()`); fixed everywhere.
- View counter: atomic (`F()`), no longer bumped by the author or by posting a comment.
- Category `post_count` counted drafts; now Active only. `Profile.country` was never saved/returned; now is. Profile `"null"` strings written by the old front end are shown as empty.
- Slug generation could collide (2 random chars) → unique 6-char suffix with check. `MEDIA_URL` was `media/` → `/media/`; added `STATIC_ROOT`.
- N+1 queries removed (select/prefetch/annotate). Debug `print`s removed. Duplicate URL removed. IDs in URLs are `<int:…>`.
- Admin: custom `UserAdmin` (passwords now hashed correctly), working search/list options, Jazzmin warnings fixed.
- **`requirements.txt`** was UTF-16 (pip can't read it), listed a bogus `django-rest-framework==0.1.0` and ~10 unused packages, and was missing `python-decouple`, `google-genai`, `drf-nested-routers`. Rewritten.
- Added `.env.example`, `.gitignore`, default avatar image (existing profiles pointed to a file that didn't exist), JWT access lifetime 30 min / refresh 7 days (matches the cookie), `POST user/token/blacklist/` used on logout.

## 3. Front-end bugs fixed
- **The JWT was never sent** — the authenticated client was dead code (it even imported a non-existent file). Now a single API client attaches the token, refreshes it when expired (one shared refresh, so parallel requests don't invalidate each other's rotated token), and retries once on 401.
- **Hard-coded `http://127.0.0.1:8000`** (API, media, chatbot) cannot work from a phone. Everything goes through relative URLs + the Vite proxy; media URLs are normalised.
- `Secure` cookies are dropped on `http://` LAN addresses (login silently failed on phones) → only `Secure` on https.
- **Search page was a static mock** with hard-coded cards and a component named `Category`. Now real: header search + live search, shareable `?q=` URLs, backed by a new `?q=` API.
- Login: a required "Remember me" checkbox blocked login if unticked; network errors crashed the handler. Register: errors shown with `alert(JSON)`; labels/ids wrong. Forgot-password link was commented out; now works end-to-end.
- Dashboard routes weren't protected (only chat) → proper `ProtectedRoute` with return-to-page after login.
- Broken links (`/detail/:slug` instead of `/post/:slug`), `<Link>` without `to` (crash on Delete), dead "Delete/Save/Add" buttons — now wired (Delete asks for confirmation).
- Edit post sent `undefined` category / NaN category; description newlines lost; dashboard "5 min ago" was hard-coded; reply box text was shared across all comments; post-list search compounded filters (clearing didn't restore).
- Sorting mutated state in place (re-ordered the Trending list); titles always got `...`; fake pagination in "Popular"; header didn't update on login; double view-count in dev (StrictMode); comment posting re-fetched the post and inflated views.
- Social links on a post used the wrong object (`post.facebook`); like state was never loaded; chatbot used a stale token and an unrelated page layout.
- Hot-linked third-party images on About (one was an expiring Google thumbnail), Google-hosted default avatars, missing `adv-3.png`, nonexistent CSS classes (`py-8`, `h-350`…) → replaced.
- Removed dead/duplicate code: `utils/api.js`, `useAxios.js`, `Moment.js` (+ `moment` dependency), `PrivateRoute`, stray root `package.json`/lockfiles, duplicate `yarn.lock`, empty `App.css`/`ChatInboxPage.jsx`, Vite/React sample assets.
- ESLint: 35 errors + 8 warnings → 0.

## 4. Mobile responsiveness & UX
- `index.css` was empty and Bootstrap was loaded from a CDN at a different version than the installed one. Now Bootstrap, Bootstrap Icons and Font Awesome are bundled (works offline) and a real responsive stylesheet exists.
- New header: working mobile menu (React-driven, closes on navigation), dropdowns that work in the collapsed menu, search in the menu, sticky; visible toggler.
- Responsive grids (1 / 2 / 4 columns), category tiles (2-up on phones), compact pagination, article typography (`clamp()`), images that never overflow, long words/URLs wrap.
- Dashboard: swipeable tab bar on every dashboard page; tables become stacked cards on phones; 44 px touch targets; 16 px form inputs (no iOS zoom); `dvh` heights for the chat; safe-area padding.
- Shared Layout (header/footer once, scroll-to-top), 404 page, loading / empty / error states everywhere, inline form errors, show/hide password, `Enter` to send in chat, accessible labels/`aria` attributes, `prefers-reduced-motion`.
- Performance: dashboard split into lazy chunks, vendor chunk, lazy-loaded images; removed `moment`. Page title per article.
- Shared `PostForm` for add/edit (was two diverging copies).

## 5. Things for you to do / know
- **Rotate the Gemini API key and `SECRET_KEY` in `backend/.env`** — they were inside the zip you shared. Keep `.env` out of git (`.gitignore` added).
- Run `pip install -r requirements.txt` and `npm install` again (dependencies changed).
- Placeholder content to replace: About page text/team, Contact details & map, footer social links.
- The user-to-user chat API now works, but there is no inbox UI in the front end (the file was empty, so it was removed).
- No database migration was needed; your `db.sqlite3` is unchanged and compatible.
- Tokens still live in JS-readable cookies (fine for this setup; `httpOnly` cookies would need backend changes).
