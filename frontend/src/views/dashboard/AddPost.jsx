import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Swal from "sweetalert2";

import Loader from "../../components/Loader";
import PostForm from "../../components/PostForm";
import Toast from "../../plugin/Toast";
import apiInstance from "../../utils/axios";
import { getErrorMessage } from "../../utils/errors";

function AddPost() {
    const [categories, setCategories] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        let active = true;
        apiInstance
            .get("post/category/list/")
            .then((res) => active && setCategories(res.data))
            .catch((err) => {
                if (!active) return;
                Toast("error", getErrorMessage(err));
                setCategories([]);
            });
        return () => {
            active = false;
        };
    }, []);

    const handleSubmit = async (formData) => {
        setSubmitting(true);
        try {
            await apiInstance.post("author/dashboard/post-create/", formData);
            await Swal.fire({ icon: "success", title: "Post created successfully.", timer: 1600, showConfirmButton: false });
            navigate("/posts/");
        } catch (err) {
            Toast("error", getErrorMessage(err, "Could not create the post."));
            setSubmitting(false);
        }
    };

    return (
        <section className="container py-4">
            <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-2 mb-3">
                <div>
                    <h1 className="page-title mb-1">Create blog post</h1>
                    <p className="text-muted mb-0">Use the form below to write your article.</p>
                </div>
                <Link to="/posts/" className="btn btn-outline-secondary">
                    <i className="fas fa-arrow-left" aria-hidden="true" /> Back to posts
                </Link>
            </div>
            {categories === null ? (
                <Loader />
            ) : (
                <PostForm categories={categories} onSubmit={handleSubmit} submitting={submitting} submitLabel="Create post" requireImage />
            )}
        </section>
    );
}

export default AddPost;
