/** Compact pagination: Previous / windowed page numbers / Next. Wraps on small screens. */
function Pagination({ page, totalPages, onChange }) {
    if (totalPages <= 1) return null;

    const windowSize = 5;
    let start = Math.max(1, page - Math.floor(windowSize / 2));
    const end = Math.min(totalPages, start + windowSize - 1);
    start = Math.max(1, end - windowSize + 1);
    const numbers = Array.from({ length: end - start + 1 }, (_, i) => start + i);

    return (
        <nav aria-label="Pagination" className="mt-4">
            <ul className="pagination justify-content-center flex-wrap mb-0 gap-1">
                <li className={`page-item ${page === 1 ? "disabled" : ""}`}>
                    <button className="page-link rounded" onClick={() => onChange(page - 1)} disabled={page === 1}>
                        <i className="bi bi-arrow-left" aria-hidden="true" />
                        <span className="d-none d-sm-inline"> Previous</span>
                        <span className="visually-hidden d-sm-none">Previous</span>
                    </button>
                </li>
                {numbers.map((number) => (
                    <li key={number} className={`page-item ${number === page ? "active" : ""}`}>
                        <button
                            className="page-link rounded"
                            onClick={() => onChange(number)}
                            aria-current={number === page ? "page" : undefined}
                        >
                            {number}
                        </button>
                    </li>
                ))}
                <li className={`page-item ${page === totalPages ? "disabled" : ""}`}>
                    <button
                        className="page-link rounded"
                        onClick={() => onChange(page + 1)}
                        disabled={page === totalPages}
                    >
                        <span className="d-none d-sm-inline">Next </span>
                        <span className="visually-hidden d-sm-none">Next</span>
                        <i className="bi bi-arrow-right" aria-hidden="true" />
                    </button>
                </li>
            </ul>
        </nav>
    );
}

export default Pagination;
