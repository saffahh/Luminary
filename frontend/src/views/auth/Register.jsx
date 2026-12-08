import { useState } from "react";
import { Link, Navigate } from "react-router-dom";

import { selectIsLoggedIn, useAuthStore } from "../../store/auth";
import { register } from "../../utils/auth";

function Register() {
    const [form, setForm] = useState({ full_name: "", email: "", password: "", password2: "" });
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const isLoggedIn = useAuthStore(selectIsLoggedIn);

    if (isLoggedIn) return <Navigate to="/" replace />;

    const handleChange = (event) => setForm({ ...form, [event.target.name]: event.target.value });

    const handleRegister = async (event) => {
        event.preventDefault();
        setError("");
        if (form.password !== form.password2) {
            setError("The two passwords don't match.");
            return;
        }
        setIsLoading(true);
        const { error: registerError } = await register(
            form.full_name.trim(),
            form.email.trim(),
            form.password,
            form.password2,
        );
        if (registerError) {
            setError(registerError);
            setForm((f) => ({ ...f, password: "", password2: "" }));
            setIsLoading(false);
        }
    };

    return (
        <section className="auth-wrap">
            <div className="card auth-card">
                <div className="card-body">
                    <h1 className="h2 fw-bold mb-1">Sign up</h1>
                    <p className="text-muted mb-4">
                        Already have an account? <Link to="/login/">Sign in</Link>
                    </p>

                    {error && (
                        <div className="alert alert-danger" role="alert">
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleRegister}>
                        <div className="mb-3">
                            <label htmlFor="full_name" className="form-label">Full name</label>
                            <input type="text" id="full_name" name="full_name" className="form-control" placeholder="John Doe" value={form.full_name} onChange={handleChange} autoComplete="name" maxLength={100} required />
                        </div>
                        <div className="mb-3">
                            <label htmlFor="email" className="form-label">Email address</label>
                            <input type="email" id="email" name="email" className="form-control" placeholder="johndoe@gmail.com" value={form.email} onChange={handleChange} autoComplete="email" inputMode="email" required />
                        </div>
                        <div className="mb-3">
                            <label htmlFor="password" className="form-label">Password</label>
                            <input type="password" id="password" name="password" className="form-control" value={form.password} onChange={handleChange} autoComplete="new-password" minLength={8} required />
                            <div className="form-text">At least 8 characters; avoid common or all-numeric passwords.</div>
                        </div>
                        <div className="mb-3">
                            <label htmlFor="password2" className="form-label">Confirm password</label>
                            <input type="password" id="password2" name="password2" className="form-control" value={form.password2} onChange={handleChange} autoComplete="new-password" required />
                        </div>
                        <div className="d-grid mt-4">
                            <button className="btn btn-primary" type="submit" disabled={isLoading}>
                                {isLoading ? (
                                    <>Processing… <i className="fas fa-spinner fa-spin" aria-hidden="true" /></>
                                ) : (
                                    <>Sign up <i className="fas fa-user-plus" aria-hidden="true" /></>
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </section>
    );
}

export default Register;
