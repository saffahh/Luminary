import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import Toast from "../../plugin/Toast";
import apiInstance from "../../utils/axios";
import { getErrorMessage } from "../../utils/errors";

function CreatePassword() {
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const navigate = useNavigate();

    const [searchParams] = useSearchParams();
    const otp = searchParams.get("otp");
    const uidb64 = searchParams.get("uidb64");
    const reset_token = searchParams.get("reset_token");
    const linkIsComplete = otp && uidb64 && reset_token;

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");
        if (password !== confirmPassword) {
            setError("The two passwords don't match.");
            return;
        }
        setIsLoading(true);
        try {
            await apiInstance.post("user/password-change/", { otp, uidb64, reset_token, password });
            Toast("success", "Password changed successfully");
            navigate("/login/", { replace: true });
        } catch (err) {
            setError(getErrorMessage(err));
            setIsLoading(false);
        }
    };

    return (
        <section className="auth-wrap">
            <div className="card auth-card">
                <div className="card-body">
                    <h1 className="h2 fw-bold mb-1">Create new password</h1>
                    <p className="text-muted mb-4">Choose a new password for your account.</p>

                    {!linkIsComplete ? (
                        <div className="alert alert-warning" role="alert">
                            This reset link is incomplete or invalid. <Link to="/forgot-password/">Request a new one</Link>.
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit}>
                            {error && <div className="alert alert-danger" role="alert">{error}</div>}
                            <div className="mb-3">
                                <label htmlFor="password" className="form-label">New password</label>
                                <input type="password" id="password" className="form-control" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} required />
                            </div>
                            <div className="mb-3">
                                <label htmlFor="confirm" className="form-label">Confirm new password</label>
                                <input type="password" id="confirm" className="form-control" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" required />
                            </div>
                            <div className="d-grid">
                                <button type="submit" className="btn btn-primary" disabled={isLoading}>
                                    {isLoading ? (
                                        <>Processing… <i className="fas fa-spinner fa-spin" aria-hidden="true" /></>
                                    ) : (
                                        <>Save new password <i className="fas fa-check-circle" aria-hidden="true" /></>
                                    )}
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </section>
    );
}

export default CreatePassword;
