import { Link } from "react-router-dom";

import SafeImage from "./SafeImage";

/** Responsive grid of category tiles (2 columns on phones up to 5+ on desktop). */
function CategoryTiles({ categories, activeSlug }) {
    return (
        <div className="category-grid">
            {categories.map((c) => (
                <Link
                    key={c.id}
                    to={`/category/${c.slug}/`}
                    className={`category-tile ${activeSlug?.toLowerCase() === c.slug.toLowerCase() ? "is-active" : ""}`}
                >
                    <SafeImage src={c.image} alt="" className="category-tile__img" />
                    <span className="category-tile__title">{c.title}</span>
                    <small className="text-muted">
                        {c.post_count} {c.post_count === 1 ? "Article" : "Articles"}
                    </small>
                </Link>
            ))}
        </div>
    );
}

export default CategoryTiles;
