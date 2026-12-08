import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Swal from "sweetalert2";

import EmptyState from "../../components/EmptyState";
import Loader from "../../components/Loader";
import SafeImage from "../../components/SafeImage";
import Toast from "../../plugin/Toast";
import useUserData from "../../plugin/useUserData";
import apiInstance from "../../utils/axios";
import { getErrorMessage } from "../../utils/errors";
import { formatDate } from "../../utils/format";

const statusClass = { Active: "success", Draft: "warning", Disabled: "secondary" };

function Posts() {
    const userId = useUserData()?.user_id;
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [query, setQuery] = useState("");
    const [sort, setSort] = useState("Newest");

    useEffect(() => {
        let active = true;
        apiInstance
            .get(`author/dashboard/post-list/${userId}/`)
            .then((res) => active && setPosts(res.data))
            .catch((err) => active && setError(getErrorMessage(err)))
            .finally(() => active && setLoading(false));
        return () => {
            active = false;
        };
    }, [userId]);

    // Search/sort/filter are derived from the full list, so clearing the box restores everything
    // (previously each keystroke filtered the already-filtered list).
    const visible = useMemo(() => {
        const q = query.trim().toLowerCase();
        let list = posts.filter((p) => !q || p.title.toLowerCase().includes(q));
        if (["Active", "Draft", "Disabled"].includes(sort)) {
            list = list.filter((p) => p.status === sort);
        } else {
            const direction = sort === "Oldest" ? 1 : -1;
            list = [...list].sort((a, b) => direction * (new Date(a.date) - new Date(b.date)));
        }
        return list;
    }, [posts, query, sort]);

    const handleDelete = async (post) => {
        const result = await Swal.fire({
            title: "Delete this post?",
            text: `“${post.title}” will be permanently deleted.`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#d33",
            confirmButtonText: "Yes, delete it",
        });
        if (!result.isConfirmed) return;
        try {
            await apiInstance.delete(`author/dashboard/post-detail/${userId}/${post.id}/`);
            setPosts((current) => current.filter((p) => p.id !== post.id));
            Toast("success", "Post deleted");
        } catch (err) {
            Toast("error", getErrorMessage(err, "Failed to delete the post."));
        }
    };

    return (
        <section className="container py-4">
            <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-2 mb-3">
                <h1 className="page-title mb-0">
                    All blog posts <span className="badge bg-primary bg-opacity-10 text-primary align-middle">{posts.length}</span>
                </h1>
                <Link to="/add-post/" className="btn btn-primary">
                    <i className="fas fa-plus" aria-hidden="true" /> Add new
                </Link>
            </div>

            <div className="row g-2 mb-3">
                <div className="col-12 col-md-8">
                    <label htmlFor="post-search" className="visually-hidden">Search your posts</label>
                    <div className="input-group">
                        <span className="input-group-text bg-white"><i className="fas fa-search" aria-hidden="true" /></span>
                        <input id="post-search" type="search" className="form-control" placeholder="Search your articles" value={query} onChange={(e) => setQuery(e.target.value)} />
                    </div>
                </div>
                <div className="col-12 col-md-4">
                    <label htmlFor="post-sort" className="visually-hidden">Sort or filter</label>
                    <select id="post-sort" className="form-select" value={sort} onChange={(e) => setSort(e.target.value)}>
                        <option value="Newest">Newest first</option>
                        <option value="Oldest">Oldest first</option>
                        <option value="Active">Only Active</option>
                        <option value="Draft">Only Draft</option>
                        <option value="Disabled">Only Disabled</option>
                    </select>
                </div>
            </div>

            {loading ? (
                <Loader />
            ) : error ? (
                <div className="alert alert-danger" role="alert">{error}</div>
            ) : visible.length === 0 ? (
                <EmptyState icon="bi-journal-text" title={posts.length ? "No posts match your search" : "You haven’t written anything yet"}>
                    {!posts.length && <Link to="/add-post/">Write your first post</Link>}
                </EmptyState>
            ) : (
                <div className="dash-card card">
                    <div className="table-responsive">
                        <table className="table table-stack align-middle mb-0">
                            <thead className="table-dark">
                                <tr>
                                    <th scope="col">Image</th>
                                    <th scope="col">Article name</th>
                                    <th scope="col">Views</th>
                                    <th scope="col">Published</th>
                                    <th scope="col">Category</th>
                                    <th scope="col">Status</th>
                                    <th scope="col">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {visible.map((p) => (
                                    <tr key={p.id}>
                                        <td className="cell-full">
                                            <Link to={`/post/${p.slug}/`}>
                                                <SafeImage src={p.image} alt="" className="thumb-100" />
                                            </Link>
                                        </td>
                                        <td data-label="Article">
                                            <Link to={`/post/${p.slug}/`} className="text-dark text-decoration-none fw-semibold">{p.title}</Link>
                                        </td>
                                        <td data-label="Views">{p.view}</td>
                                        <td data-label="Published">{formatDate(p.date)}</td>
                                        <td data-label="Category">{p.category?.title || "—"}</td>
                                        <td data-label="Status">
                                            <span className={`badge bg-${statusClass[p.status] || "secondary"}`}>{p.status}</span>
                                        </td>
                                        <td data-label="Action">
                                            <div className="d-flex gap-2">
                                                <Link to={`/edit-post/${p.id}/`} className="btn btn-primary btn-sm" title="Edit" aria-label={`Edit ${p.title}`}>
                                                    <i className="bi bi-pencil-square" aria-hidden="true" />
                                                </Link>
                                                <button type="button" className="btn btn-danger btn-sm" title="Delete" aria-label={`Delete ${p.title}`} onClick={() => handleDelete(p)}>
                                                    <i className="bi bi-trash" aria-hidden="true" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </section>
    );
}

export default Posts;
