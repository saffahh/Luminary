import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import EmptyState from "../../components/EmptyState";
import Loader from "../../components/Loader";
import Pagination from "../../components/Pagination";
import PostCard from "../../components/PostCard";
import usePostInteractions from "../../hooks/usePostInteractions";
import apiInstance from "../../utils/axios";
import { getErrorMessage } from "../../utils/errors";

const ITEMS_PER_PAGE = 8;

function Search() {
    const [searchParams, setSearchParams] = useSearchParams();
    const query = searchParams.get("q") || "";

    const [text, setText] = useState(query);
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [page, setPage] = useState(1);
    const { likePost, bookmarkPost } = usePostInteractions(setPosts);

    // Keep the box in sync when the header search changes the URL.
    useEffect(() => {
        setText(query);
    }, [query]);

    // Search-as-you-type, debounced, reflected in the URL (so results are shareable).
    useEffect(() => {
        const trimmed = text.trim();
        if (trimmed === query) return undefined;
        const timer = setTimeout(() => {
            setSearchParams(trimmed ? { q: trimmed } : {}, { replace: true });
        }, 400);
        return () => clearTimeout(timer);
    }, [text, query, setSearchParams]);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError("");
        apiInstance
            .get("post/lists/", { params: query ? { q: query } : {} })
            .then((res) => {
                if (!active) return;
                setPosts(res.data);
                setPage(1);
            })
            .catch((err) => active && setError(getErrorMessage(err)))
            .finally(() => active && setLoading(false));
        return () => {
            active = false;
        };
    }, [query]);

    const totalPages = Math.ceil(posts.length / ITEMS_PER_PAGE);
    const pageItems = posts.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

    return (
        <div className="container py-4">
            <h1 className="page-title mb-3">
                <i className="fas fa-search me-2" aria-hidden="true" />
                {query ? "Search results" : "Search all articles"}
            </h1>

            <form
                className="mb-4"
                role="search"
                onSubmit={(event) => {
                    event.preventDefault();
                    setSearchParams(text.trim() ? { q: text.trim() } : {});
                }}
            >
                <label htmlFor="search-input" className="visually-hidden">
                    Search articles
                </label>
                <div className="input-group input-group-lg">
                    <input
                        id="search-input"
                        type="search"
                        className="form-control"
                        placeholder="Search by title, tag, category or author"
                        value={text}
                        onChange={(event) => setText(event.target.value)}
                        autoFocus={!query}
                    />
                    <button className="btn btn-primary" type="submit" aria-label="Search">
                        <i className="bi bi-search" aria-hidden="true" />
                    </button>
                </div>
            </form>

            {loading ? (
                <Loader label="Searching…" />
            ) : error ? (
                <div className="alert alert-danger" role="alert">{error}</div>
            ) : posts.length === 0 ? (
                <EmptyState icon="bi-search" title="No articles found">
                    {query ? `Nothing matched “${query}”. Try a different word.` : "There are no articles yet."}
                </EmptyState>
            ) : (
                <>
                    <p className="text-muted" aria-live="polite">
                        {posts.length} {posts.length === 1 ? "article" : "articles"}
                        {query && <> for “{query}”</>}
                    </p>
                    <div className="row g-4">
                        {pageItems.map((post) => (
                            <div className="col-12 col-sm-6 col-lg-3" key={post.id}>
                                <PostCard post={post} onLike={likePost} onBookmark={bookmarkPost} />
                            </div>
                        ))}
                    </div>
                    <Pagination page={page} totalPages={totalPages} onChange={setPage} />
                </>
            )}
        </div>
    );
}

export default Search;
