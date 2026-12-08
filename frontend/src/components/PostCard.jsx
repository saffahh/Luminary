import { Link } from "react-router-dom";

import { formatDate, truncate } from "../utils/format";
import SafeImage from "./SafeImage";

/** A post in a grid. Like / bookmark buttons are shown when handlers are passed. */
function PostCard({ post, onLike, onBookmark }) {
    const url = `/post/${post.slug}/`;
    const author = post.user?.full_name || post.profile?.full_name;

    return (
        <article className="card post-card h-100">
            <Link to={url} className="post-card__media" tabIndex={-1} aria-hidden="true">
                <SafeImage src={post.image} alt="" className="post-card__img" />
            </Link>
            <div className="card-body d-flex flex-column">
                {post.category?.title && (
                    <Link to={`/category/${post.category.slug}/`} className="badge bg-danger-subtle text-danger-emphasis text-decoration-none align-self-start mb-2">
                        {post.category.title}
                    </Link>
                )}
                <h3 className="h5 card-title fw-bold">
                    <Link to={url} className="text-reset text-decoration-none line-clamp-2" title={post.title}>
                        {truncate(post.title, 80)}
                    </Link>
                </h3>

                <ul className="list-unstyled small text-muted mb-3">
                    {author && (
                        <li className="text-truncate">
                            <i className="fas fa-user me-2" aria-hidden="true" />
                            {author}
                        </li>
                    )}
                    <li className="mt-1">
                        <i className="fas fa-calendar me-2" aria-hidden="true" />
                        {formatDate(post.date)}
                    </li>
                    <li className="mt-1">
                        <i className="fas fa-eye me-2" aria-hidden="true" />
                        {post.view} {post.view === 1 ? "View" : "Views"}
                    </li>
                </ul>

                <div className="mt-auto d-flex align-items-center gap-1">
                    {onLike && (
                        <button
                            type="button"
                            className={`icon-btn ${post.is_liked_by_user ? "is-active text-primary" : "text-secondary"}`}
                            onClick={() => onLike(post.id)}
                            aria-pressed={!!post.is_liked_by_user}
                            aria-label={post.is_liked_by_user ? "Unlike this post" : "Like this post"}
                        >
                            <i className={`${post.is_liked_by_user ? "fas" : "far"} fa-thumbs-up`} aria-hidden="true" />
                        </button>
                    )}
                    <span className="small text-muted me-2" aria-label={`${post.like_count} likes`}>
                        {post.like_count}
                    </span>
                    {onBookmark && (
                        <button
                            type="button"
                            className="icon-btn text-secondary"
                            onClick={() => onBookmark(post.id)}
                            aria-label="Bookmark this post"
                        >
                            <i className="far fa-bookmark" aria-hidden="true" />
                        </button>
                    )}
                </div>
            </div>
        </article>
    );
}

export default PostCard;
