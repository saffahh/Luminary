import { useAuthStore } from "../store/auth";

/**
 * Returns the decoded JWT payload of the logged-in user ({ user_id, username,
 * full_name, email, ... }) or undefined when logged out. It is reactive, so
 * components update when the user logs in or out.
 */
function useUserData() {
    return useAuthStore((state) => state.allUserData) ?? undefined;
}

export default useUserData;
