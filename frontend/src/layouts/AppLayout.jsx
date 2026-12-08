import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";

import Footer from "../views/partials/Footer";
import Header from "../views/partials/Header";

/** Header + page + footer for every route; also resets scroll on navigation. */
function AppLayout() {
    const { pathname } = useLocation();

    useEffect(() => {
        window.scrollTo(0, 0);
    }, [pathname]);

    return (
        <>
            <Header />
            <main className="app-main">
                <Outlet />
            </main>
            <Footer />
        </>
    );
}

export default AppLayout;
