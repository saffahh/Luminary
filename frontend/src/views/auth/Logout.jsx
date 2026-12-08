import { useEffect } from "react";
import { Link } from "react-router-dom";

import { useAuthStore } from "../../store/auth";
import { logout } from "../../utils/auth";

function Logout() {
    useEffect(() => {
        // Guarded so React StrictMode's double effect doesn't log out (and toast) twice.
        if (useAuthStore.getState().isLoggedIn()) logout();
    }, []);

    return (
        <section className="auth-wrap">
            <div className="card auth-card">
                <div className="card-body text-center">
                    <i className="bi bi-check-circle-fill text-success display-4" aria-hidden="true" />
                    <h1 className="h3 fw-bold mt-3">You have been logged out</h1>
                    <p className="text-muted">Thanks for visiting, come back anytime!</p>
                    <div className="d-grid gap-2 d-sm-flex mt-4">
                        <Link to="/login/" className="btn btn-primary flex-fill">
                            Login <i className="fas fa-sign-in-alt" aria-hidden="true" />
                        </Link>
                        <Link to="/register/" className="btn btn-outline-primary flex-fill">
                            Register <i className="fas fa-user-plus" aria-hidden="true" />
                        </Link>
                    </div>
                </div>
            </div>
        </section>
    );
}

export default Logout;
