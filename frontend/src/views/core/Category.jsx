import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import CategoryTiles from "../../components/CategoryTiles";
import EmptyState from "../../components/EmptyState";
import Loader from "../../components/Loader";
import Pagination from "../../components/Pagination";
import PostCard from "../../components/PostCard";
import usePostInteractions from "../../hooks/usePostInteractions";
import apiInstance from "../../utils/axios";
import { getErrorMessage } from "../../utils/errors";

const ITEMS_PER_PAGE = 8;

function CategoryPosts({ slug, categories }) {
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notFound, setNotFound] = useState(false);
    const [page, setPage] = useState(1);
    const { likePost, bookmarkPost } = usePostInteractions(setPosts);

    useEffect(() => {
        let active = true;
        apiInstance
            .get(`post/category/posts/${encodeURIComponent(slug)}/`)
            .then((res) => active && setPosts(res.data))
            .catch((err) => {
                if (!active) return;
                if (err.response?.status === 404) setNotFound(true);
                else setError(getErrorMessage(err));
            })
            .finally(() => active && setLoading(false));
        return () => {
            active = false;
        };
    }, [slug]);

    const current = categories.find((c) => c.slug.toLowerCase() === slug.toLowerCase());
    const title = current?.title || posts[0]?.category?.title || slug;
    const totalPages = Math.ceil(posts.length / ITEMS_PER_PAGE);
    const pageItems = posts.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

    if (loading) return <Loader label="Loading articles…" />;
    if (notFound) {
        return (
            <EmptyState icon="bi-folder-x" title="Category not found">
                <Link to="/category/">Browse all categories</Link>
            </EmptyState>
        );
    }
    if (error) return <div className="alert alert-danger" role="alert">{error}</div>;

    return (
        <>
            <h1 className="page-title mb-3">
                <i className="bi bi-grid-fill me-2" aria-hidden="true" />
                {title} <small className="text-muted fs-6">({posts.length} {posts.length === 1 ? "Article" : "Articles"})</small>
            </h1>
            {posts.length === 0 ? (
                <EmptyState icon="bi-journal-x" title="No articles in this category yet" />
            ) : (
                <>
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
        </>
    );
}

function Category() {
    const { slug } = useParams();
    const [categories, setCategories] = useState([]);

    useEffect(() => {
        let active = true;
        apiInstance
            .get("post/category/list/")
            .then((res) => active && setCategories(res.data))
            .catch(() => {});
        return () => {
            active = false;
        };
    }, []);

    return (
        <div className="container py-4">
            {slug ? (
                // keyed by slug so pagination/loading state resets for every category
                <CategoryPosts key={slug} slug={slug} categories={categories} />
            ) : (
                <h1 className="page-title mb-3">Categories</h1>
            )}

            {categories.length > 0 && (
                <section className="section-gap">
                    {slug && <h2 className="h4 mb-3">All categories</h2>}
                    <CategoryTiles categories={categories} activeSlug={slug} />
                </section>
            )}
        </div>
    );
}

export default Category;
