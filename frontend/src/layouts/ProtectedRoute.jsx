import { Navigate, Outlet, useLocation } from "react-router-dom";

import { selectIsLoggedIn, useAuthStore } from "../store/auth";

/** Only renders its child routes for logged-in users; others go to /login/. */
function ProtectedRoute() {
    const isLoggedIn = useAuthStore(selectIsLoggedIn);
    const location = useLocation();

    return isLoggedIn ? <Outlet /> : <Navigate to="/login/" replace state={{ from: location }} />;
}

export default ProtectedRoute;
