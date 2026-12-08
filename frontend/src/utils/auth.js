import axios from "axios";
import Cookies from "js-cookie";
import { jwtDecode } from "jwt-decode";
import Swal from "sweetalert2";

import { useAuthStore } from "../store/auth";
import { API_BASE_URL } from "./constants";
import { getErrorMessage } from "./errors";

// A bare client (no interceptors) so token calls can never recurse.
const authClient = axios.create({ baseURL: API_BASE_URL, timeout: 20000 });

const Toast = Swal.mixin({
    toast: true,
    position: "top",
    showConfirmButton: false,
    timer: 2000,
    timerProgressBar: true,
});

// `Secure` cookies are silently dropped on plain http:// (e.g. http://192.168.x.x
// when testing on a phone), which made login appear to do nothing.
const cookieOptions = (days) => ({
    expires: days,
    secure: window.location.protocol === "https:",
    sameSite: "Lax",
});

export const isAccessTokenExpired = (accessToken) => {
    try {
        // 10 s of leeway so a token never expires while the request is in flight.
        return jwtDecode(accessToken).exp < Date.now() / 1000 + 10;
    } catch {
        return true;
    }
};

export const setAuthUser = (access_token, refresh_token) => {
    Cookies.set("access_token", access_token, cookieOptions(1));
    Cookies.set("refresh_token", refresh_token, cookieOptions(7));

    const user = jwtDecode(access_token) ?? null;
    useAuthStore.getState().setUser(user, access_token, refresh_token);
    useAuthStore.getState().setLoading(false);
};

export const clearAuth = () => {
    Cookies.remove("access_token");
    Cookies.remove("refresh_token");
    useAuthStore.getState().setUser(null);
};

export const login = async (email, password) => {
    try {
        const { data } = await authClient.post("user/token/", { email, password });
        setAuthUser(data.access, data.refresh);
        Toast.fire({ icon: "success", title: "Signed in successfully" });
        return { data, error: null };
    } catch (error) {
        const message =
            error.response?.status === 401
                ? "Incorrect email or password."
                : getErrorMessage(error);
        return { data: null, error: message };
    }
};

export const register = async (full_name, email, password, password2) => {
    try {
        const { data } = await authClient.post("user/register/", {
            full_name,
            email,
            password,
            password2,
        });
        const loginResult = await login(email, password);
        if (loginResult.error) return { data: null, error: loginResult.error };
        Toast.fire({ icon: "success", title: "Signed up successfully" });
        return { data, error: null };
    } catch (error) {
        return { data: null, error: getErrorMessage(error) };
    }
};

export const logout = ({ silent = false } = {}) => {
    const refresh = Cookies.get("refresh_token");
    clearAuth();
    if (refresh) {
        // Best effort: invalidate the refresh token on the server.
        authClient.post("user/token/blacklist/", { refresh }).catch(() => {});
    }
    if (!silent) {
        Toast.fire({ icon: "success", title: "You have been logged out." });
    }
};

// ---------------------------------------------------------------------------
// Token refresh. Refresh tokens rotate (and are blacklisted after use), so if
// several requests find an expired access token at the same time only ONE
// refresh may happen; everyone else waits for the same promise.
// ---------------------------------------------------------------------------
let refreshPromise = null;

export const getRefreshToken = () => {
    if (refreshPromise) return refreshPromise;

    const refresh_token = Cookies.get("refresh_token");
    if (!refresh_token) return Promise.resolve(null);

    refreshPromise = authClient
        .post("user/token/refresh/", { refresh: refresh_token })
        .then(({ data }) => {
            const newRefresh = data.refresh || refresh_token;
            setAuthUser(data.access, newRefresh);
            return data.access;
        })
        .catch((error) => {
            // Only a rejected token means the session is over. A network error
            // must not log people out.
            if ([400, 401].includes(error.response?.status)) {
                logout({ silent: true });
            }
            return null;
        })
        .finally(() => {
            refreshPromise = null;
        });

    return refreshPromise;
};

/** Returns a valid access token (refreshing it if needed) or null. */
export const getValidAccessToken = async () => {
    const access = Cookies.get("access_token");
    if (access && !isAccessTokenExpired(access)) return access;
    if (!Cookies.get("refresh_token")) return null;
    return getRefreshToken();
};

/** Runs once on app start: restores the session from cookies. */
export const setUser = async () => {
    const access = Cookies.get("access_token");
    const refresh = Cookies.get("refresh_token");

    if (!access && !refresh) {
        useAuthStore.getState().setLoading(false);
        return;
    }

    if (access && refresh && !isAccessTokenExpired(access)) {
        setAuthUser(access, refresh);
        return;
    }

    await getRefreshToken();
    useAuthStore.getState().setLoading(false);
};
