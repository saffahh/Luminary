import { useEffect, useState } from "react";

import Loader from "../components/Loader";
import { setUser } from "../utils/auth";

/** Restores the session (cookies -> store) before the app renders. */
const MainWrapper = ({ children }) => {
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;
        setUser().finally(() => active && setLoading(false));
        return () => {
            active = false;
        };
    }, []);

    return loading ? <Loader fullPage label="Loading Luminary…" /> : children;
};

export default MainWrapper;
