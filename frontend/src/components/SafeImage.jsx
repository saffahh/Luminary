import { useState } from "react";

import { PLACEHOLDER_IMAGE, mediaUrl } from "../utils/media";

/** <img> that normalises API URLs, lazy-loads and falls back when the file is missing. */
function SafeImage({ src, alt = "", fallback = PLACEHOLDER_IMAGE, ...props }) {
    const [failed, setFailed] = useState(false);
    const resolved = failed ? fallback : mediaUrl(src, fallback);

    return (
        <img
            src={resolved}
            alt={alt}
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
            {...props}
        />
    );
}

export default SafeImage;
