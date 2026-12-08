const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "05 Dec, 2026" */
export function formatDate(value) {
    const date = new Date(value);
    if (!value || Number.isNaN(date.getTime())) return "";
    return `${String(date.getDate()).padStart(2, "0")} ${MONTHS[date.getMonth()]}, ${date.getFullYear()}`;
}

/** "5 min ago", "3 hours ago", "2 days ago", then falls back to a date. */
export function timeAgo(value) {
    const date = new Date(value);
    if (!value || Number.isNaN(date.getTime())) return "";
    const seconds = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
    if (seconds < 60) return "just now";
    const units = [
        [60, "min"],
        [3600, "hour"],
        [86400, "day"],
    ];
    for (let i = units.length - 1; i >= 0; i--) {
        const [size, label] = units[i];
        if (seconds >= size) {
            const n = Math.floor(seconds / size);
            if (label === "day" && n >= 30) return formatDate(value);
            return `${n} ${label}${n > 1 ? "s" : ""} ago`;
        }
    }
    return formatDate(value);
}

/** Truncates only when needed (the old code always appended "..."). */
export function truncate(text, max = 60) {
    const value = text ?? "";
    return value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;
}

export function initials(name) {
    return (name || "?")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join("") || "?";
}
