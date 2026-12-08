import { Link } from "react-router-dom";

function NotFound() {
    return (
        <div className="container py-5 text-center">
            <p className="display-1 fw-bold text-primary mb-0">404</p>
            <h1 className="h3 mb-3">Page not found</h1>
            <p className="text-muted">The page you’re looking for doesn’t exist or has moved.</p>
            <Link to="/" className="btn btn-primary">
                <i className="bi bi-house-fill me-1" aria-hidden="true" /> Back to home
            </Link>
        </div>
    );
}

export default NotFound;
