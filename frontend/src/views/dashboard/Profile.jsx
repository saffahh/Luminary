import { useEffect, useState } from "react";

import Avatar from "../../components/Avatar";
import Loader from "../../components/Loader";
import Toast from "../../plugin/Toast";
import useUserData from "../../plugin/useUserData";
import apiInstance from "../../utils/axios";
import { getErrorMessage } from "../../utils/errors";

const MAX_IMAGE_MB = 5;
const textFields = ["full_name", "about", "bio", "country", "facebook", "twitter"];

function Profile() {
    const userId = useUserData()?.user_id;
    const [profile, setProfile] = useState(null);
    const [image, setImage] = useState(null);
    const [preview, setPreview] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        apiInstance
            .get(`user/profile/${userId}/`)
            .then((res) => active && setProfile(res.data))
            .catch((err) => active && setError(getErrorMessage(err)))
            .finally(() => active && setLoading(false));
        return () => {
            active = false;
        };
    }, [userId]);

    useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

    const handleChange = (event) => setProfile({ ...profile, [event.target.name]: event.target.value });

    const handleFile = (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith("image/") || file.size > MAX_IMAGE_MB * 1024 * 1024) {
            Toast("error", `Choose an image smaller than ${MAX_IMAGE_MB} MB`);
            event.target.value = "";
            return;
        }
        setImage(file);
        setPreview(URL.createObjectURL(file));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setSaving(true);
        const formData = new FormData();
        textFields.forEach((field) => formData.append(field, profile[field] ?? ""));
        if (image) formData.append("image", image);

        try {
            const { data } = await apiInstance.patch(`user/profile/${userId}/`, formData);
            setProfile(data);
            setImage(null);
            setPreview("");
            Toast("success", "Profile updated successfully");
        } catch (err) {
            Toast("error", getErrorMessage(err, "Could not update your profile."));
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <Loader />;
    if (error || !profile) {
        return (
            <div className="container py-4">
                <div className="alert alert-danger" role="alert">{error || "Profile not found."}</div>
            </div>
        );
    }

    return (
        <section className="container py-4" style={{ maxWidth: 820 }}>
            <h1 className="page-title mb-1">Profile details</h1>
            <p className="text-muted">You have full control to manage your own account settings.</p>

            <form className="dash-card card" onSubmit={handleSubmit}>
                <div className="card-body p-3 p-md-4">
                    <div className="d-flex flex-column flex-sm-row align-items-sm-center gap-3">
                        <Avatar src={preview || profile.image} name={profile.full_name} size={100} />
                        <div className="flex-grow-1">
                            <h2 className="h5 mb-0">Your avatar</h2>
                            <p className="small text-muted mb-2">PNG or JPG, up to {MAX_IMAGE_MB} MB.</p>
                            <input type="file" accept="image/*" aria-label="Choose avatar" className="form-control" onChange={handleFile} />
                        </div>
                    </div>

                    <hr className="my-4" />

                    <h2 className="h5">Personal details</h2>
                    <p className="text-muted small">Edit your personal information. This is shown on your articles.</p>

                    <div className="row g-3">
                        <div className="col-12">
                            <label htmlFor="full_name" className="form-label">Full name</label>
                            <input id="full_name" name="full_name" type="text" className="form-control" value={profile.full_name ?? ""} onChange={handleChange} maxLength={100} required />
                        </div>
                        <div className="col-12">
                            <label htmlFor="bio" className="form-label">Bio</label>
                            <input id="bio" name="bio" type="text" className="form-control" placeholder="A short line about you" value={profile.bio ?? ""} onChange={handleChange} />
                        </div>
                        <div className="col-12">
                            <label htmlFor="about" className="form-label">About me</label>
                            <textarea id="about" name="about" rows={5} className="form-control" value={profile.about ?? ""} onChange={handleChange} />
                        </div>
                        <div className="col-12">
                            <label htmlFor="country" className="form-label">Country</label>
                            <input id="country" name="country" type="text" className="form-control" value={profile.country ?? ""} onChange={handleChange} maxLength={100} autoComplete="country-name" />
                        </div>
                        <div className="col-md-6">
                            <label htmlFor="facebook" className="form-label">Facebook</label>
                            <input id="facebook" name="facebook" type="text" className="form-control" placeholder="facebook.com/yourname" value={profile.facebook ?? ""} onChange={handleChange} maxLength={100} />
                        </div>
                        <div className="col-md-6">
                            <label htmlFor="twitter" className="form-label">Twitter</label>
                            <input id="twitter" name="twitter" type="text" className="form-control" placeholder="twitter.com/yourname" value={profile.twitter ?? ""} onChange={handleChange} maxLength={100} />
                        </div>
                    </div>
                </div>
                <div className="card-footer bg-transparent p-3 p-md-4 d-grid d-sm-flex justify-content-sm-end">
                    <button className="btn btn-primary" type="submit" disabled={saving}>
                        {saving ? "Saving…" : <>Update profile <i className="fas fa-check-circle" aria-hidden="true" /></>}
                    </button>
                </div>
            </form>
        </section>
    );
}

export default Profile;
