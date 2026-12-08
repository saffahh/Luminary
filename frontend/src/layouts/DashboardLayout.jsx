import { NavLink, Outlet } from "react-router-dom";

const links = [
    { to: "/dashboard/", icon: "bi-speedometer2", label: "Overview" },
    { to: "/posts/", icon: "bi-grid-fill", label: "Posts" },
    { to: "/add-post/", icon: "bi-plus-circle-fill", label: "Add Post" },
    { to: "/comments/", icon: "bi-chat-left-quote-fill", label: "Comments" },
    { to: "/notifications/", icon: "bi-bell-fill", label: "Notifications" },
    { to: "/chat-bot/", icon: "bi-robot", label: "ChatBot" },
    { to: "/profile/", icon: "bi-person-gear", label: "Profile" },
];

/** Shared shell for the author area: a swipeable tab bar that works on phones. */
function DashboardLayout() {
    return (
        <>
            <nav className="dash-tabs-wrap" aria-label="Dashboard">
                <div className="container">
                    <ul className="dash-tabs">
                        {links.map((link) => (
                            <li key={link.to}>
                                <NavLink to={link.to} className="dash-tab">
                                    <i className={`bi ${link.icon}`} aria-hidden="true" /> {link.label}
                                </NavLink>
                            </li>
                        ))}
                    </ul>
                </div>
            </nav>
            <Outlet />
        </>
    );
}

export default DashboardLayout;
