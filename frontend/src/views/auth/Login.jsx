import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";

import { selectIsLoggedIn, useAuthStore } from "../../store/auth";
import { login } from "../../utils/auth";

function Login() {
    const [form, setForm] = useState({ email: "", password: "" });
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const isLoggedIn = useAuthStore(selectIsLoggedIn);
    const location = useLocation();

    // Send people back to the page that asked them to log in.
    const from = location.state?.from;
    const redirectTo = from ? `${from.pathname}${from.search || ""}` : "/";

    // Already logged in (or just logged in successfully): leave the form.
    if (isLoggedIn) return <Navigate to={redirectTo} replace />;

    const handleChange = (event) => setForm({ ...form, [event.target.name]: event.target.value });

    const handleLogin = async (event) => {
        event.preventDefault();
        setIsLoading(true);
        setError("");
        const { error: loginError } = await login(form.email.trim(), form.password);
        if (loginError) {
            setError(loginError);
            setForm((f) => ({ ...f, password: "" }));
            setIsLoading(false);
        }
    };

    return (
        <section className="auth-wrap">
            <div className="card auth-card">
                <div className="card-body">
                    <h1 className="h2 fw-bold mb-1">Sign in</h1>
                    <p className="text-muted mb-4">
                        Don’t have an account? <Link to="/register/">Sign up</Link>
                    </p>

                    {error && (
                        <div className="alert alert-danger" role="alert">
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleLogin}>
                        <div className="mb-3">
                            <label htmlFor="email" className="form-label">Email address</label>
                            <input
                                type="email"
                                id="email"
                                name="email"
                                className="form-control"
                                placeholder="johndoe@gmail.com"
                                value={form.email}
                                onChange={handleChange}
                                autoComplete="email"
                                inputMode="email"
                                required
                            />
                        </div>
                        <div className="mb-3">
                            <div className="d-flex justify-content-between">
                                <label htmlFor="password" className="form-label">Password</label>
                                <Link to="/forgot-password/" className="small">Forgot password?</Link>
                            </div>
                            <div className="input-group">
                                <input
                                    type={showPassword ? "text" : "password"}
                                    id="password"
                                    name="password"
                                    className="form-control"
                                    placeholder="Your password"
                                    value={form.password}
                                    onChange={handleChange}
                                    autoComplete="current-password"
                                    required
                                />
                                <button
                                    type="button"
                                    className="btn btn-outline-secondary"
                                    onClick={() => setShowPassword((v) => !v)}
                                    aria-label={showPassword ? "Hide password" : "Show password"}
                                >
                                    <i className={`bi ${showPassword ? "bi-eye-slash" : "bi-eye"}`} aria-hidden="true" />
                                </button>
                            </div>
                        </div>
                        <div className="d-grid mt-4">
                            <button className="btn btn-primary" type="submit" disabled={isLoading}>
                                {isLoading ? (
                                    <>Processing… <i className="fas fa-spinner fa-spin" aria-hidden="true" /></>
                                ) : (
                                    <>Sign in <i className="fas fa-sign-in-alt" aria-hidden="true" /></>
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </section>
    );
}

export default Login;
