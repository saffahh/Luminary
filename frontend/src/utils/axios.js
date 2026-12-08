import axios from "axios";
import { API_BASE_URL } from "./constants";
import { getRefreshToken, getValidAccessToken } from "./auth";

/**
 * The single API client for the whole app.
 *  - attaches the JWT (when logged in) to every request, refreshing it first if it expired
 *  - retries once after a 401 using a freshly refreshed token
 * Public endpoints work the same; the token just lets the server personalise
 * the answer (e.g. "is this post liked by me?").
 */
const apiInstance = axios.create({
    baseURL: API_BASE_URL,
    timeout: 30000,
    headers: { Accept: "application/json" },
});

apiInstance.interceptors.request.use(async (config) => {
    const token = await getValidAccessToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

apiInstance.interceptors.response.use(
    (response) => response,
    async (error) => {
        const original = error.config;
        if (error.response?.status === 401 && original && !original._retried && original.headers?.Authorization) {
            original._retried = true;
            const token = await getRefreshToken();
            if (token) {
                original.headers.Authorization = `Bearer ${token}`;
                return apiInstance(original);
            }
        }
        return Promise.reject(error);
    },
);

export default apiInstance;
