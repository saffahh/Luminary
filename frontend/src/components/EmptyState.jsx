function EmptyState({ icon = "bi-inbox", title, children }) {
    return (
        <div className="text-center text-muted py-5 px-3">
            <i className={`bi ${icon} display-4 d-block mb-3`} aria-hidden="true" />
            <h3 className="h5 text-body">{title}</h3>
            {children && <p className="mb-0">{children}</p>}
        </div>
    );
}

export default EmptyState;
