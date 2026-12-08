import { SERVER_URL } from "./constants";

export const PLACEHOLDER_IMAGE = "/placeholder.svg";
export const PLACEHOLDER_AVATAR = "/avatar.svg";

/**
 * Normalises image URLs coming from the API.
 * The backend returns absolute URLs built from the request host (e.g.
 * http://127.0.0.1:8000/media/...), which break on other devices. We keep only
 * the "/media/..." part and serve it from the same origin (dev proxy / reverse
 * proxy) or from VITE_SERVER_URL.
 */
export function mediaUrl(src, fallback = PLACEHOLDER_IMAGE) {
    if (!src || typeof src !== "string") return fallback;
    if (src.startsWith("data:") || src.startsWith("blob:")) return src;
    const index = src.indexOf("/media/");
    if (index !== -1 && (index === 0 || /^(https?:)?\/\//.test(src))) {
        return `${SERVER_URL}${src.slice(index)}`;
    }
    return src;
}
