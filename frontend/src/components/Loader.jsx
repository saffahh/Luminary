function Loader({ label = "Loading…", fullPage = false }) {
    return (
        <div className={`lm-loader ${fullPage ? "lm-loader--page" : ""}`} role="status" aria-live="polite">
            <div className="spinner-border text-primary" aria-hidden="true" />
            <span className="mt-2 text-muted small">{label}</span>
        </div>
    );
}

export default Loader;
