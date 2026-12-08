import DOMPurify from "dompurify";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import Avatar from "../../components/Avatar";
import EmptyState from "../../components/EmptyState";
import Loader from "../../components/Loader";
import SafeImage from "../../components/SafeImage";
import Toast from "../../plugin/Toast";
import { selectIsLoggedIn, useAuthStore } from "../../store/auth";
import apiInstance from "../../utils/axios";
import { getErrorMessage } from "../../utils/errors";
import { formatDate } from "../../utils/format";

// Links inside user-written content open safely in a new tab.
DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    if (node.tagName === "A") {
        node.setAttribute("target", "_blank");
        node.setAttribute("rel", "noopener noreferrer");
    }
});

const toUrl = (value) => (/^https?:\/\//i.test(value) ? value : `https://${value}`);

function Detail() {
    const { slug } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const isLoggedIn = useAuthStore(selectIsLoggedIn);

    const [post, setPost] = useState(null);
    const [loading, setLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);
    const [error, setError] = useState("");
    const [comment, setComment] = useState({ full_name: "", email: "", comment: "" });
    const [submitting, setSubmitting] = useState(false);
    const loadedSlug = useRef(null);

    // Loading a post increments its view counter on the server, so make sure it is
    // requested once per visit (React StrictMode runs effects twice in development).
    useEffect(() => {
        if (loadedSlug.current === slug) return;
        loadedSlug.current = slug;
        setLoading(true);
        setNotFound(false);
        setError("");
        apiInstance
            .get(`post/detail/${encodeURIComponent(slug)}/`)
            .then((res) => loadedSlug.current === slug && setPost(res.data))
            .catch((err) => {
                if (loadedSlug.current !== slug) return;
                if (err.response?.status === 404) setNotFound(true);
                else setError(getErrorMessage(err));
            })
            .finally(() => loadedSlug.current === slug && setLoading(false));
    }, [slug]);

    useEffect(() => {
        if (post?.title) document.title = `${post.title} · Luminary`;
        return () => {
            document.title = "Luminary";
        };
    }, [post?.title]);

    const safeHtml = useMemo(() => DOMPurify.sanitize(post?.description || ""), [post?.description]);
    const tags = useMemo(
        () => (post?.tags || "").split(",").map((t) => t.trim()).filter(Boolean),
        [post?.tags],
    );

    const requireLogin = () => {
        Toast("info", "Please log in to continue");
        navigate("/login/", { state: { from: location } });
    };

    const handleLike = async () => {
        if (!isLoggedIn) return requireLogin();
        try {
            const { data } = await apiInstance.post("post/like-post/", { post_id: post.id });
            setPost((p) => ({ ...p, like_count: data.likes_count, is_liked_by_user: data.is_liked }));
            Toast("success", data.message);
        } catch (err) {
            Toast("error", getErrorMessage(err));
        }
    };

    const handleBookmark = async () => {
        if (!isLoggedIn) return requireLogin();
        try {
            const { data } = await apiInstance.post("post/bookmark-post/", { post_id: post.id });
            setPost((p) => ({ ...p, is_bookmarked_by_user: data.is_bookmarked }));
            Toast("success", data.message);
        } catch (err) {
            Toast("error", getErrorMessage(err));
        }
    };

    const handleCommentChange = (event) =>
        setComment((c) => ({ ...c, [event.target.name]: event.target.value }));

    const handleCommentSubmit = async (event) => {
        event.preventDefault();
        setSubmitting(true);
        try {
            const { data } = await apiInstance.post("post/comment-post/", {
                post_id: post.id,
                name: comment.full_name,
                email: comment.email,
                comment: comment.comment,
            });
            // Add the new comment locally instead of re-fetching the post (which would bump the view count).
            setPost((p) => ({ ...p, comments: [data.comment, ...(p.comments || [])] }));
            setComment({ full_name: "", email: "", comment: "" });
            Toast("success", "Comment posted");
        } catch (err) {
            Toast("error", getErrorMessage(err, "Failed to post comment."));
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) return <Loader label="Loading article…" />;
    if (notFound) {
        return (
            <EmptyState icon="bi-file-earmark-x" title="Article not found">
                It may have been removed. <Link to="/">Back to home</Link>
            </EmptyState>
        );
    }
    if (error || !post) {
        return (
            <div className="container py-5">
                <div className="alert alert-danger" role="alert">{error || "Could not load this article."}</div>
            </div>
        );
    }

    const profile = post.profile || {};
    const authorName = profile.full_name || post.user?.full_name;
    const comments = post.comments || [];

    return (
        <article className="container py-4">
            <header className="mx-auto text-center mb-4" style={{ maxWidth: 820 }}>
                {post.category && (
                    <Link to={`/category/${post.category.slug}/`} className="badge bg-danger text-decoration-none mb-3">
                        {post.category.title}
                    </Link>
                )}
                <h1 className="article-title">{post.title}</h1>
            </header>

            {post.image && (
                <div className="mx-auto mb-4" style={{ maxWidth: 980 }}>
                    <SafeImage src={post.image} alt={post.title} className="article-hero" loading="eager" />
                </div>
            )}

            <div className="row g-4 justify-content-center">
                {/* Author + actions: appears first on phones, as a side column on desktop */}
                <aside className="col-lg-3 order-lg-1">
                    <div className="comment-box text-center text-lg-start">
                        <div className="d-flex flex-lg-column align-items-center align-items-lg-start gap-3">
                            <Avatar src={profile.image} name={authorName} size={72} />
                            <div className="text-start">
                                <div className="h5 fw-bold mb-0">{authorName}</div>
                                {profile.bio && <p className="text-muted small mb-0 mt-1">{profile.bio}</p>}
                            </div>
                        </div>
                        <hr />
                        <ul className="list-unstyled small mb-3 text-start">
                            <li className="mb-2"><i className="fas fa-calendar me-2" aria-hidden="true" />{formatDate(post.date)}</li>
                            <li className="mb-2"><i className="fas fa-eye me-2" aria-hidden="true" />{post.view} {post.view === 1 ? "View" : "Views"}</li>
                            <li><i className="fas fa-comment me-2" aria-hidden="true" />{comments.length} {comments.length === 1 ? "Comment" : "Comments"}</li>
                        </ul>
                        {tags.length > 0 && (
                            <ul className="list-inline mb-3 text-start">
                                {tags.map((tag) => (
                                    <li className="list-inline-item" key={tag}>
                                        <Link className="text-decoration-none small fw-semibold" to={`/search/?q=${encodeURIComponent(tag)}`}>
                                            #{tag}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                        <div className="d-flex gap-2 justify-content-start">
                            <button
                                type="button"
                                onClick={handleLike}
                                className={`btn ${post.is_liked_by_user ? "btn-primary" : "btn-outline-primary"}`}
                                aria-pressed={!!post.is_liked_by_user}
                            >
                                <i className={`${post.is_liked_by_user ? "fas" : "far"} fa-thumbs-up me-1`} aria-hidden="true" />
                                {post.like_count} {post.like_count === 1 ? "Like" : "Likes"}
                            </button>
                            <button
                                type="button"
                                onClick={handleBookmark}
                                className={`btn ${post.is_bookmarked_by_user ? "btn-danger" : "btn-outline-danger"}`}
                                aria-pressed={!!post.is_bookmarked_by_user}
                                aria-label={post.is_bookmarked_by_user ? "Remove bookmark" : "Bookmark this post"}
                            >
                                <i className={`${post.is_bookmarked_by_user ? "fas" : "far"} fa-bookmark`} aria-hidden="true" />
                            </button>
                        </div>
                    </div>
                </aside>

                <div className="col-lg-9 order-lg-2" style={{ minWidth: 0 }}>
                    {/* sanitised with DOMPurify, so author-written HTML cannot inject scripts */}
                    <div className="article-body" dangerouslySetInnerHTML={{ __html: safeHtml }} />

                    <hr className="my-4" />

                    <div className="d-flex gap-3 py-2">
                        <Avatar src={profile.image} name={authorName} size={80} />
                        <div style={{ minWidth: 0 }}>
                            <h2 className="h5 mb-0">{authorName}</h2>
                            {profile.bio && <small className="text-muted">{profile.bio}</small>}
                            {profile.about && <p className="my-2">{profile.about}</p>}
                            <ul className="nav">
                                {profile.facebook && (
                                    <li className="nav-item">
                                        <a className="nav-link ps-0 pe-2 fs-5" target="_blank" rel="noopener noreferrer" href={toUrl(profile.facebook)} aria-label="Facebook">
                                            <i className="fab fa-facebook-square" aria-hidden="true" />
                                        </a>
                                    </li>
                                )}
                                {profile.twitter && (
                                    <li className="nav-item">
                                        <a className="nav-link px-2 fs-5" target="_blank" rel="noopener noreferrer" href={toUrl(profile.twitter)} aria-label="Twitter">
                                            <i className="fab fa-twitter-square" aria-hidden="true" />
                                        </a>
                                    </li>
                                )}
                            </ul>
                        </div>
                    </div>

                    <section className="mt-4" aria-labelledby="comments-title">
                        <h2 id="comments-title" className="h4">
                            {comments.length} {comments.length === 1 ? "comment" : "comments"}
                        </h2>
                        {comments.map((c) => (
                            <div className="comment-box d-flex gap-3 my-3" key={c.id}>
                                <Avatar name={c.name} size={52} />
                                <div style={{ minWidth: 0 }}>
                                    <h3 className="h6 mb-0">{c.name}</h3>
                                    <small className="text-muted">{formatDate(c.date)}</small>
                                    <p className="mt-2 mb-1" style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{c.comment}</p>
                                    {c.reply && (
                                        <p className="mb-0 ps-3 border-start border-3 text-muted" style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
                                            <strong>Author reply:</strong> {c.reply}
                                        </p>
                                    )}
                                </div>
                            </div>
                        ))}
                    </section>

                    <section className="comment-box mt-4" aria-labelledby="reply-title">
                        <h2 id="reply-title" className="h4 fw-bold">Leave a reply</h2>
                        <small className="text-muted">Your email address will not be published. Required fields are marked *</small>
                        <form className="row g-3 mt-1" onSubmit={handleCommentSubmit}>
                            <div className="col-md-6">
                                <label htmlFor="c-name" className="form-label">Name *</label>
                                <input id="c-name" onChange={handleCommentChange} name="full_name" value={comment.full_name} type="text" className="form-control" maxLength={100} autoComplete="name" required />
                            </div>
                            <div className="col-md-6">
                                <label htmlFor="c-email" className="form-label">Email *</label>
                                <input id="c-email" onChange={handleCommentChange} name="email" value={comment.email} type="email" className="form-control" maxLength={100} autoComplete="email" required />
                            </div>
                            <div className="col-12">
                                <label htmlFor="c-text" className="form-label">Write comment *</label>
                                <textarea id="c-text" onChange={handleCommentChange} name="comment" value={comment.comment} className="form-control" rows={4} maxLength={2000} required />
                            </div>
                            <div className="col-12">
                                <button type="submit" className="btn btn-primary" disabled={submitting}>
                                    {submitting ? "Posting…" : <>Post comment <i className="fas fa-paper-plane" aria-hidden="true" /></>}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            </div>
        </article>
    );
}

export default Detail;
