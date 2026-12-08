/** Turns an axios / DRF error into one readable sentence. */
export function getErrorMessage(error, fallback = "Something went wrong. Please try again.") {
    if (!error) return fallback;
    if (error.code === "ECONNABORTED") return "The request timed out. Please try again.";
    if (!error.response) return "Cannot reach the server. Check your connection and try again.";

    const data = error.response.data;
    if (typeof data === "string") {
        // Django HTML error pages should never be shown to users.
        return data.trim().startsWith("<") ? fallback : data;
    }
    if (data && typeof data === "object") {
        if (typeof data.detail === "string") return data.detail;
        if (typeof data.error === "string") return data.error;
        if (typeof data.message === "string") return data.message;

        const parts = Object.entries(data).map(([field, value]) => {
            const text = Array.isArray(value) ? value.join(" ") : typeof value === "string" ? value : "";
            if (!text) return "";
            if (["non_field_errors", "detail"].includes(field)) return text;
            const label = field.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
            return `${label}: ${text}`;
        });
        const message = parts.filter(Boolean).join(" ");
        if (message) return message;
    }
    if (error.response.status === 401) return "Please log in to continue.";
    if (error.response.status === 403) return "You are not allowed to do that.";
    if (error.response.status === 404) return "We couldn't find what you were looking for.";
    return fallback;
}
