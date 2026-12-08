import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";

import { selectIsLoggedIn, useAuthStore } from "../../store/auth";

/** A dropdown driven by React state (works inside the collapsed mobile menu too). */
function NavDropdown({ label, children, onNavigate }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        if (!open) return undefined;
        const close = (event) => {
            if (event.type === "keydown" ? event.key === "Escape" : !ref.current?.contains(event.target)) {
                setOpen(false);
            }
        };
        document.addEventListener("mousedown", close);
        document.addEventListener("touchstart", close);
        document.addEventListener("keydown", close);
        return () => {
            document.removeEventListener("mousedown", close);
            document.removeEventListener("touchstart", close);
            document.removeEventListener("keydown", close);
        };
    }, [open]);

    return (
        <li className="nav-item dropdown" ref={ref}>
            <button
                type="button"
                className={`nav-link dropdown-toggle btn btn-link text-start ${open ? "show" : ""}`}
                aria-expanded={open}
                aria-haspopup="true"
                onClick={() => setOpen((value) => !value)}
            >
                {label}
            </button>
            <ul className={`dropdown-menu ${open ? "show" : ""}`}>
                {children.map((item) => (
                    <li key={item.to}>
                        <Link
                            className="dropdown-item"
                            to={item.to}
                            onClick={() => {
                                setOpen(false);
                                onNavigate();
                            }}
                        >
                            <i className={`${item.icon} me-2`} aria-hidden="true" />
                            {item.label}
                        </Link>
                    </li>
                ))}
            </ul>
        </li>
    );
}

const pagesMenu = [
    { to: "/about/", icon: "bi bi-person-lines-fill", label: "About" },
    { to: "/contact/", icon: "bi bi-telephone-fill", label: "Contact" },
];

const dashboardMenu = [
    { to: "/dashboard/", icon: "bi bi-speedometer2", label: "Dashboard" },
    { to: "/posts/", icon: "bi bi-grid-fill", label: "Posts" },
    { to: "/add-post/", icon: "fas fa-plus-circle", label: "Add Post" },
    { to: "/comments/", icon: "bi bi-chat-left-quote-fill", label: "Comments" },
    { to: "/notifications/", icon: "fas fa-bell", label: "Notifications" },
    { to: "/chat-bot/", icon: "fas fa-message", label: "ChatBot" },
    { to: "/profile/", icon: "fas fa-user-gear", label: "Profile" },
];

function Header() {
    const isLoggedIn = useAuthStore(selectIsLoggedIn);
    const navigate = useNavigate();
    const [menuOpen, setMenuOpen] = useState(false);
    const [query, setQuery] = useState("");

    const closeMenu = () => setMenuOpen(false);

    const handleSearch = (event) => {
        event.preventDefault();
        const text = query.trim();
        navigate(text ? `/search/?q=${encodeURIComponent(text)}` : "/search/");
        closeMenu();
    };

    return (
        <header className="site-header bg-dark">
            <nav className="navbar navbar-expand-lg navbar-dark">
                <div className="container">
                    <Link className="navbar-brand fs-3 fw-bold text-white" to="/" onClick={closeMenu}>
                        <i className="bi bi-lightbulb-fill text-warning me-2" aria-hidden="true" />
                        Luminary
                    </Link>

                    <button
                        className="navbar-toggler"
                        type="button"
                        aria-controls="navbarCollapse"
                        aria-expanded={menuOpen}
                        aria-label="Toggle navigation"
                        onClick={() => setMenuOpen((value) => !value)}
                    >
                        <span className="navbar-toggler-icon" />
                    </button>

                    <div className={`collapse navbar-collapse ${menuOpen ? "show" : ""}`} id="navbarCollapse">
                        <form className="header-search my-3 my-lg-0 mx-lg-3 flex-grow-1" role="search" onSubmit={handleSearch}>
                            <div className="position-relative">
                                <input
                                    className="form-control pe-5"
                                    type="search"
                                    placeholder="Search articles"
                                    aria-label="Search articles"
                                    value={query}
                                    onChange={(event) => setQuery(event.target.value)}
                                />
                                <button
                                    className="btn border-0 px-3 position-absolute top-0 end-0 h-100"
                                    type="submit"
                                    aria-label="Search"
                                >
                                    <i className="bi bi-search" aria-hidden="true" />
                                </button>
                            </div>
                        </form>

                        <ul className="navbar-nav ms-auto align-items-lg-center">
                            <li className="nav-item">
                                <NavLink className="nav-link" to="/" end onClick={closeMenu}>
                                    Home
                                </NavLink>
                            </li>
                            <li className="nav-item">
                                <NavLink className="nav-link" to="/category/" onClick={closeMenu}>
                                    Category
                                </NavLink>
                            </li>
                            <NavDropdown label="Pages" onNavigate={closeMenu}>
                                {pagesMenu}
                            </NavDropdown>
                            {isLoggedIn && (
                                <NavDropdown label="Dashboard" onNavigate={closeMenu}>
                                    {dashboardMenu}
                                </NavDropdown>
                            )}
                            <li className="nav-item d-flex flex-wrap gap-2 mt-2 mt-lg-0 ms-lg-2">
                                {isLoggedIn ? (
                                    <>
                                        <Link to="/dashboard/" className="btn btn-secondary" onClick={closeMenu}>
                                            Dashboard <i className="bi bi-grid-fill" aria-hidden="true" />
                                        </Link>
                                        <Link to="/logout/" className="btn btn-danger" onClick={closeMenu}>
                                            Logout <i className="fas fa-sign-out-alt" aria-hidden="true" />
                                        </Link>
                                    </>
                                ) : (
                                    <>
                                        <Link to="/register/" className="btn btn-outline-light" onClick={closeMenu}>
                                            Register <i className="fas fa-user-plus" aria-hidden="true" />
                                        </Link>
                                        <Link to="/login/" className="btn btn-success" onClick={closeMenu}>
                                            Login <i className="fas fa-sign-in-alt" aria-hidden="true" />
                                        </Link>
                                    </>
                                )}
                            </li>
                        </ul>
                    </div>
                </div>
            </nav>
        </header>
    );
}

export default Header;
