import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import Toast from "../plugin/Toast";
import { PLACEHOLDER_IMAGE, mediaUrl } from "../utils/media";

const MAX_IMAGE_MB = 5;

/**
 * The create / edit article form (shared by AddPost and EditPost).
 * `onSubmit` receives a FormData ready to be sent as multipart.
 */
function PostForm({ initial, categories, onSubmit, submitting, submitLabel, requireImage }) {
    const [form, setForm] = useState({
        title: initial?.title ?? "",
        description: initial?.description ?? "",
        tags: initial?.tags ?? "",
        category: initial?.category?.id ? String(initial.category.id) : "",
        status: initial?.status ?? "Active",
    });
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState("");

    // Release the temporary preview URL when it changes / on unmount.
    useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

    const handleChange = (event) => setForm({ ...form, [event.target.name]: event.target.value });

    const handleFile = (event) => {
        const selected = event.target.files?.[0];
        if (!selected) return;
        if (!selected.type.startsWith("image/")) {
            Toast("error", "Please choose an image file");
            event.target.value = "";
            return;
        }
        if (selected.size > MAX_IMAGE_MB * 1024 * 1024) {
            Toast("error", `Image must be smaller than ${MAX_IMAGE_MB} MB`);
            event.target.value = "";
            return;
        }
        setFile(selected);
        setPreview(URL.createObjectURL(selected));
    };

    const handleSubmit = (event) => {
        event.preventDefault();
        if (!form.title.trim() || !form.description.trim() || !form.category) {
            Toast("error", "Title, category and description are required");
            return;
        }
        if (requireImage && !file) {
            Toast("error", "Please choose a thumbnail image");
            return;
        }
        const data = new FormData();
        data.append("title", form.title.trim());
        data.append("description", form.description);
        data.append("tags", form.tags);
        data.append("category", form.category);
        data.append("status", form.status);
        if (file) data.append("image", file);
        onSubmit(data);
    };

    const shownImage = preview || (initial?.image ? mediaUrl(initial.image) : PLACEHOLDER_IMAGE);

    return (
        <form onSubmit={handleSubmit} className="dash-card card mb-4">
            <div className="card-header bg-transparent border-bottom px-3 px-md-4 py-3">
                <h2 className="h4 mb-0">Basic information</h2>
            </div>
            <div className="card-body px-3 px-md-4">
                <img src={shownImage} alt="Thumbnail preview" className="form-preview mb-3" />

                <div className="mb-3">
                    <label htmlFor="thumbnail" className="form-label">Thumbnail</label>
                    <input id="thumbnail" className="form-control" type="file" accept="image/*" onChange={handleFile} />
                    <div className="form-text">PNG or JPG, up to {MAX_IMAGE_MB} MB.</div>
                </div>

                <div className="mb-3">
                    <label htmlFor="title" className="form-label">Title</label>
                    <input id="title" name="title" className="form-control" type="text" value={form.title} onChange={handleChange} maxLength={100} required />
                    <div className="form-text">{form.title.length}/100 characters.</div>
                </div>

                <div className="mb-3">
                    <label htmlFor="category" className="form-label">Category</label>
                    <select id="category" name="category" className="form-select" value={form.category} onChange={handleChange} required>
                        <option value="">Select a category…</option>
                        {categories.map((c) => (
                            <option key={c.id} value={c.id}>{c.title}</option>
                        ))}
                    </select>
                    <div className="form-text">Help people find your post by choosing the right category.</div>
                </div>

                <div className="mb-3">
                    <label htmlFor="description" className="form-label">Post content</label>
                    <textarea id="description" name="description" className="form-control" rows={10} value={form.description} onChange={handleChange} required />
                    <div className="form-text">Plain text or simple HTML (scripts are removed for safety).</div>
                </div>

                <div className="mb-3">
                    <label htmlFor="tags" className="form-label">Tags</label>
                    <input id="tags" name="tags" className="form-control" type="text" placeholder="health, medicine, fitness" value={form.tags} onChange={handleChange} maxLength={100} />
                    <div className="form-text">Separate tags with commas.</div>
                </div>

                <div className="mb-2">
                    <label htmlFor="status" className="form-label">Status</label>
                    <select id="status" name="status" className="form-select" value={form.status} onChange={handleChange}>
                        <option value="Active">Active (published)</option>
                        <option value="Draft">Draft (only you can see it)</option>
                        <option value="Disabled">Disabled</option>
                    </select>
                </div>
            </div>
            <div className="card-footer bg-transparent d-grid d-sm-flex gap-2 justify-content-sm-end px-3 px-md-4 py-3">
                <Link to="/posts/" className="btn btn-outline-secondary">Cancel</Link>
                <button className="btn btn-success" type="submit" disabled={submitting}>
                    {submitting ? <>Saving… <i className="fas fa-spinner fa-spin" aria-hidden="true" /></> : <>{submitLabel} <i className="fas fa-check-circle" aria-hidden="true" /></>}
                </button>
            </div>
        </form>
    );
}

export default PostForm;
