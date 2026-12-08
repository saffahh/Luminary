import { Link } from "react-router-dom";

// TODO: replace with your real social profiles.
const socials = [
    { href: "https://facebook.com", icon: "fa-facebook-square", label: "Facebook" },
    { href: "https://twitter.com", icon: "fa-twitter-square", label: "Twitter" },
    { href: "https://youtube.com", icon: "fa-youtube-square", label: "YouTube" },
];

function Footer() {
    return (
        <footer className="site-footer bg-dark text-white">
            <div className="container py-4 d-flex flex-column flex-md-row align-items-center justify-content-between gap-3 text-center text-md-start">
                <div>
                    © {new Date().getFullYear()}{" "}
                    <Link to="/" className="text-reset fw-semibold">
                        Luminary
                    </Link>{" "}
                    | All rights reserved
                </div>
                <ul className="nav justify-content-center">
                    {socials.map((social) => (
                        <li className="nav-item" key={social.label}>
                            <a
                                className="nav-link text-white px-2 fs-4"
                                href={social.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={social.label}
                            >
                                <i className={`fab ${social.icon}`} aria-hidden="true" />
                            </a>
                        </li>
                    ))}
                </ul>
            </div>
        </footer>
    );
}

export default Footer;
