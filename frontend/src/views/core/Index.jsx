import { useEffect, useMemo, useState } from "react";

import CategoryTiles from "../../components/CategoryTiles";
import EmptyState from "../../components/EmptyState";
import Loader from "../../components/Loader";
import Pagination from "../../components/Pagination";
import PostCard from "../../components/PostCard";
import usePostInteractions from "../../hooks/usePostInteractions";
import apiInstance from "../../utils/axios";
import { getErrorMessage } from "../../utils/errors";

const ITEMS_PER_PAGE = 8;
const POPULAR_COUNT = 4;

function Index() {
    const [posts, setPosts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [page, setPage] = useState(1);
    const { likePost, bookmarkPost } = usePostInteractions(setPosts);

    useEffect(() => {
        let active = true;
        Promise.all([apiInstance.get("post/lists/"), apiInstance.get("post/category/list/")])
            .then(([postsRes, categoriesRes]) => {
                if (!active) return;
                setPosts(postsRes.data);
                setCategories(categoriesRes.data);
            })
            .catch((err) => active && setError(getErrorMessage(err)))
            .finally(() => active && setLoading(false));
        return () => {
            active = false;
        };
    }, []);

    // Copy before sorting: sorting `posts` in place (as before) also re-ordered the Trending list.
    const popularPosts = useMemo(
        () => [...posts].sort((a, b) => b.view - a.view).slice(0, POPULAR_COUNT),
        [posts],
    );

    const totalPages = Math.ceil(posts.length / ITEMS_PER_PAGE);
    const pageItems = posts.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

    const changePage = (next) => {
        setPage(next);
        document.getElementById("trending")?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    if (loading) return <Loader label="Loading articles…" />;

    if (error) {
        return (
            <div className="container py-5">
                <div className="alert alert-danger" role="alert">
                    {error}
                </div>
            </div>
        );
    }

    return (
        <div className="container py-4">
            <section id="trending" aria-labelledby="trending-title">
                <h2 id="trending-title" className="page-title mb-3">
                    Trending Articles 🔥
                </h2>
                {posts.length === 0 ? (
                    <EmptyState icon="bi-journal-text" title="No articles yet">
                        Check back soon, or log in and publish the first one!
                    </EmptyState>
                ) : (
                    <>
                        <div className="row g-4">
                            {pageItems.map((post) => (
                                <div className="col-12 col-sm-6 col-lg-3" key={post.id}>
                                    <PostCard post={post} onLike={likePost} onBookmark={bookmarkPost} />
                                </div>
                            ))}
                        </div>
                        <Pagination page={page} totalPages={totalPages} onChange={changePage} />
                    </>
                )}
            </section>

            {categories.length > 0 && (
                <section className="section-gap" aria-labelledby="categories-title">
                    <h2 id="categories-title" className="page-title mb-3">
                        Categories
                    </h2>
                    <CategoryTiles categories={categories} />
                </section>
            )}

            {popularPosts.length > 0 && (
                <section className="section-gap" aria-labelledby="popular-title">
                    <h2 id="popular-title" className="page-title mb-3">
                        Popular Articles 🕒
                    </h2>
                    <div className="row g-4">
                        {popularPosts.map((post) => (
                            <div className="col-12 col-sm-6 col-lg-3" key={post.id}>
                                <PostCard post={post} onLike={likePost} onBookmark={bookmarkPost} />
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}

export default Index;
