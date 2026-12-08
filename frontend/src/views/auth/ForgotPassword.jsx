import { useState } from "react";
import { Link } from "react-router-dom";

import apiInstance from "../../utils/axios";
import { getErrorMessage } from "../../utils/errors";

function ForgotPassword() {
    const [email, setEmail] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [sent, setSent] = useState(false);
    const [error, setError] = useState("");

    const handleSubmit = async (event) => {
        event.preventDefault();
        setIsLoading(true);
        setError("");
        try {
            await apiInstance.post("user/password-reset/", { email: email.trim() });
            setSent(true);
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <section className="auth-wrap">
            <div className="card auth-card">
                <div className="card-body">
                    <h1 className="h2 fw-bold mb-1">Forgot password</h1>
                    <p className="text-muted mb-4">Let’s help you get back into your account.</p>

                    {sent ? (
                        <div className="alert alert-success" role="status">
                            <i className="bi bi-envelope-check-fill me-2" aria-hidden="true" />
                            If an account exists for <strong>{email}</strong>, we’ve sent a link to reset the password.
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit}>
                            {error && <div className="alert alert-danger" role="alert">{error}</div>}
                            <div className="mb-3">
                                <label htmlFor="email" className="form-label">Email address</label>
                                <input type="email" id="email" name="email" className="form-control" placeholder="johndoe@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" required />
                            </div>
                            <div className="d-grid">
                                <button className="btn btn-primary" type="submit" disabled={isLoading}>
                                    {isLoading ? (
                                        <>Processing… <i className="fas fa-spinner fa-spin" aria-hidden="true" /></>
                                    ) : (
                                        <>Reset password <i className="fas fa-arrow-right" aria-hidden="true" /></>
                                    )}
                                </button>
                            </div>
                        </form>
                    )}
                    <p className="text-center mt-4 mb-0">
                        <Link to="/login/">Back to sign in</Link>
                    </p>
                </div>
            </div>
        </section>
    );
}

export default ForgotPassword;
