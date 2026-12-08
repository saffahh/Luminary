import { useState } from "react";

import { initials } from "../utils/format";
import { mediaUrl } from "../utils/media";

/** Round avatar: the user's photo, or their initials when there is none. */
function Avatar({ src, name, size = 48, className = "" }) {
    const [failed, setFailed] = useState(false);
    const resolved = src && !failed ? mediaUrl(src, "") : "";
    const style = { width: size, height: size, fontSize: Math.round(size * 0.38) };

    return resolved ? (
        <img
            src={resolved}
            alt={name ? `${name}'s avatar` : "avatar"}
            className={`lm-avatar ${className}`}
            style={style}
            loading="lazy"
            onError={() => setFailed(true)}
        />
    ) : (
        <span className={`lm-avatar lm-avatar--initials ${className}`} style={style} aria-hidden="true">
            {initials(name)}
        </span>
    );
}

export default Avatar;
