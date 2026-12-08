import { create } from "zustand";
import Cookies from "js-cookie";

const useAuthStore = create((set, get) => ({
    access: Cookies.get("access_token") || null,
    refresh: Cookies.get("refresh_token") || null,

    // Decoded JWT payload of the logged-in user (null when logged out).
    allUserData: null,

    loading: false,

    user: () => ({
        user_id: get().allUserData?.user_id || null,
        username: get().allUserData?.username || null,
        full_name: get().allUserData?.full_name || null,
    }),

    setUser: (user, access_token = null, refresh_token = null) => {
        set({
            allUserData: user,
            access: access_token || Cookies.get("access_token") || null,
            refresh: refresh_token || Cookies.get("refresh_token") || null,
        });
    },

    setLoading: (loading) => set({ loading }),

    // Non-reactive helper for plain JS. In components use `selectIsLoggedIn`.
    isLoggedIn: () => get().allUserData !== null,
}));

/** Reactive selector: `const loggedIn = useAuthStore(selectIsLoggedIn)` */
export const selectIsLoggedIn = (state) => state.allUserData !== null;

// Dev-only store inspector, kept out of the production bundle.
if (import.meta.env.DEV) {
    import("simple-zustand-devtools").then(({ mountStoreDevtool }) =>
        mountStoreDevtool("Store", useAuthStore),
    );
}

export { useAuthStore };
