import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import EmptyState from "../../components/EmptyState";
import Loader from "../../components/Loader";
import Toast from "../../plugin/Toast";
import useUserData from "../../plugin/useUserData";
import apiInstance from "../../utils/axios";
import { getErrorMessage } from "../../utils/errors";
import { formatDate } from "../../utils/format";

const notiText = {
    Like: "Someone liked your post",
    Comment: "You have a new comment on",
    Bookmark: "Someone bookmarked your post",
};
const notiIcon = {
    Like: "fas fa-thumbs-up text-primary",
    Comment: "bi bi-chat-left-quote-fill text-success",
    Bookmark: "fas fa-bookmark text-danger",
};

function Notifications() {
    const userId = useUserData()?.user_id;
    const [noti, setNoti] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        apiInstance
            .get(`author/dashboard/noti-list/${userId}/`)
            .then((res) => active && setNoti(res.data))
            .catch((err) => active && setError(getErrorMessage(err)))
            .finally(() => active && setLoading(false));
        return () => {
            active = false;
        };
    }, [userId]);

    const markSeen = async (notiId) => {
        try {
            await apiInstance.post("author/dashboard/noti-mark-seen/", { noti_id: notiId });
            setNoti((list) => list.filter((n) => n.id !== notiId));
            Toast("success", "Notification marked as seen");
        } catch (err) {
            Toast("error", getErrorMessage(err));
        }
    };

    return (
        <section className="container py-4">
            <h1 className="page-title mb-1">Notifications</h1>
            <p className="text-muted">Manage all your notifications from here.</p>

            {loading ? (
                <Loader />
            ) : error ? (
                <div className="alert alert-danger" role="alert">{error}</div>
            ) : noti.length === 0 ? (
                <EmptyState icon="bi-bell-slash" title="No notifications yet" />
            ) : (
                <ul className="list-unstyled">
                    {noti.map((n) => (
                        <li className="dash-card card p-3 mb-3" key={n.id}>
                            <div className="d-flex align-items-start gap-3">
                                <i className={`${notiIcon[n.type]} fs-4 mt-1`} aria-hidden="true" />
                                <div className="flex-grow-1" style={{ minWidth: 0 }}>
                                    <h2 className="h6 mb-1">{n.type}</h2>
                                    <p className="mb-1" style={{ overflowWrap: "anywhere" }}>
                                        {notiText[n.type]}{" "}
                                        {n.post ? <Link to={`/post/${n.post.slug}/`}><strong>{n.post.title}</strong></Link> : null}
                                    </p>
                                    <span className="small text-muted">{formatDate(n.date)}</span>
                                </div>
                                <button type="button" className="btn btn-outline-secondary btn-sm flex-shrink-0" onClick={() => markSeen(n.id)}>
                                    <span className="d-none d-sm-inline">Mark as seen </span>
                                    <i className="fas fa-check" aria-hidden="true" />
                                    <span className="visually-hidden d-sm-none">Mark as seen</span>
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

export default Notifications;
