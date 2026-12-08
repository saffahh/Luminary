import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Swal from "sweetalert2";

import EmptyState from "../../components/EmptyState";
import Loader from "../../components/Loader";
import PostForm from "../../components/PostForm";
import Toast from "../../plugin/Toast";
import useUserData from "../../plugin/useUserData";
import apiInstance from "../../utils/axios";
import { getErrorMessage } from "../../utils/errors";

function EditPost() {
    const { id } = useParams();
    const userId = useUserData()?.user_id;
    const navigate = useNavigate();

    const [post, setPost] = useState(null);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        let active = true;
        Promise.all([
            apiInstance.get(`author/dashboard/post-detail/${userId}/${id}/`),
            apiInstance.get("post/category/list/"),
        ])
            .then(([postRes, catRes]) => {
                if (!active) return;
                setPost(postRes.data);
                setCategories(catRes.data);
            })
            .catch((err) => {
                if (!active) return;
                if ([403, 404].includes(err.response?.status)) setNotFound(true);
                else Toast("error", getErrorMessage(err));
            })
            .finally(() => active && setLoading(false));
        return () => {
            active = false;
        };
    }, [id, userId]);

    const handleSubmit = async (formData) => {
        setSubmitting(true);
        try {
            await apiInstance.patch(`author/dashboard/post-detail/${userId}/${id}/`, formData);
            await Swal.fire({ icon: "success", title: "Post updated successfully.", timer: 1600, showConfirmButton: false });
            navigate("/posts/");
        } catch (err) {
            Toast("error", getErrorMessage(err, "Could not update the post."));
            setSubmitting(false);
        }
    };

    if (loading) return <Loader />;
    if (notFound || !post) {
        return (
            <EmptyState icon="bi-file-earmark-x" title="Post not found">
                <Link to="/posts/">Back to your posts</Link>
            </EmptyState>
        );
    }

    return (
        <section className="container py-4">
            <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-2 mb-3">
                <div>
                    <h1 className="page-title mb-1">Update blog post</h1>
                    <p className="text-muted mb-0">Edit your article below.</p>
                </div>
                <Link to="/posts/" className="btn btn-outline-secondary">
                    <i className="fas fa-arrow-left" aria-hidden="true" /> Back to posts
                </Link>
            </div>
            <PostForm initial={post} categories={categories} onSubmit={handleSubmit} submitting={submitting} submitLabel="Update post" />
        </section>
    );
}

export default EditPost;
