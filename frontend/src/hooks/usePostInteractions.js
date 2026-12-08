import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import Toast from "../plugin/Toast";
import { selectIsLoggedIn, useAuthStore } from "../store/auth";
import apiInstance from "../utils/axios";
import { getErrorMessage } from "../utils/errors";

/**
 * Like / bookmark handlers for lists of posts. `setPosts` is the state setter of
 * the list; the post is updated in place from the server's answer (no refetch).
 */
export default function usePostInteractions(setPosts) {
    const isLoggedIn = useAuthStore(selectIsLoggedIn);
    const navigate = useNavigate();
    const location = useLocation();

    const requireLogin = useCallback(() => {
        Toast("info", "Please log in to continue");
        navigate("/login/", { state: { from: location } });
    }, [navigate, location]);

    const likePost = useCallback(
        async (postId) => {
            if (!isLoggedIn) return requireLogin();
            try {
                const { data } = await apiInstance.post("post/like-post/", { post_id: postId });
                setPosts((posts) =>
                    posts.map((p) =>
                        p.id === postId
                            ? { ...p, like_count: data.likes_count, is_liked_by_user: data.is_liked }
                            : p,
                    ),
                );
                Toast("success", data.message);
            } catch (error) {
                Toast("error", getErrorMessage(error));
            }
        },
        [isLoggedIn, requireLogin, setPosts],
    );

    const bookmarkPost = useCallback(
        async (postId) => {
            if (!isLoggedIn) return requireLogin();
            try {
                const { data } = await apiInstance.post("post/bookmark-post/", { post_id: postId });
                Toast("success", data.message);
            } catch (error) {
                Toast("error", getErrorMessage(error));
            }
        },
        [isLoggedIn, requireLogin],
    );

    return { likePost, bookmarkPost };
}
