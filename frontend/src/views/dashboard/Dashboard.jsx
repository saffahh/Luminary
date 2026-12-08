import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import Avatar from "../../components/Avatar";
import EmptyState from "../../components/EmptyState";
import Loader from "../../components/Loader";
import SafeImage from "../../components/SafeImage";
import Toast from "../../plugin/Toast";
import useUserData from "../../plugin/useUserData";
import apiInstance from "../../utils/axios";
import { getErrorMessage } from "../../utils/errors";
import { formatDate, timeAgo, truncate } from "../../utils/format";

const statCards = [
    { key: "views", label: "Total views", icon: "bi-eye-fill", tone: "success" },
    { key: "posts", label: "Posts", icon: "bi-file-earmark-text-fill", tone: "primary" },
    { key: "likes", label: "Likes", icon: "bi-suit-heart-fill", tone: "danger" },
    { key: "bookmarks", label: "Bookmarks", icon: "bi-bookmark-fill", tone: "info" },
];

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

function Panel({ title, icon, footerTo, footerLabel, children }) {
    return (
        <div className="col-md-6 col-xl-4">
            <div className="dash-card card h-100">
                <div className="card-header bg-transparent d-flex justify-content-between align-items-center p-3">
                    <h2 className="h5 mb-0">{title}</h2>
                    <i className={icon} aria-hidden="true" />
                </div>
                <div className="card-body p-3">{children}</div>
                <div className="card-footer bg-transparent text-center p-3">
                    <Link to={footerTo} className="fw-bold text-decoration-none">{footerLabel}</Link>
                </div>
            </div>
        </div>
    );
}

function Dashboard() {
    const userId = useUserData()?.user_id;
    const [data, setData] = useState({ stats: {}, posts: [], comments: [], noti: [] });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const fetchDashboardData = useCallback(async () => {
        try {
            const [stats, posts, comments, noti] = await Promise.all([
                apiInstance.get(`author/dashboard/stats/${userId}/`),
                apiInstance.get(`author/dashboard/post-list/${userId}/`),
                apiInstance.get(`author/dashboard/comment-list/${userId}/`),
                apiInstance.get(`author/dashboard/noti-list/${userId}/`),
            ]);
            setData({ stats: stats.data[0] || {}, posts: posts.data, comments: comments.data, noti: noti.data });
            setError("");
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, [userId]);

    useEffect(() => {
        fetchDashboardData();
    }, [fetchDashboardData]);

    const markSeen = async (notiId) => {
        try {
            await apiInstance.post("author/dashboard/noti-mark-seen/", { noti_id: notiId });
            setData((d) => ({ ...d, noti: d.noti.filter((n) => n.id !== notiId) }));
            Toast("success", "Notification marked as seen");
        } catch (err) {
            Toast("error", getErrorMessage(err));
        }
    };

    if (loading) return <Loader />;
    if (error) {
        return (
            <div className="container py-4">
                <div className="alert alert-danger" role="alert">{error}</div>
            </div>
        );
    }

    const { stats, posts, comments, noti } = data;

    return (
        <section className="container py-4">
            <h1 className="page-title mb-3">Dashboard</h1>

            <div className="row g-3 g-md-4 mb-4">
                {statCards.map((card) => (
                    <div className="col-6 col-lg-3" key={card.key}>
                        <div className="stat-card card card-body">
                            <div className="d-flex align-items-center gap-3">
                                <span className={`stat-icon bg-${card.tone} bg-opacity-10 text-${card.tone}`}>
                                    <i className={`bi ${card.icon}`} aria-hidden="true" />
                                </span>
                                <div style={{ minWidth: 0 }}>
                                    <div className="h3 mb-0">{stats[card.key] ?? 0}</div>
                                    <div className="small text-muted text-truncate">{card.label}</div>
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            <div className="row g-3 g-md-4">
                <Panel title={`All posts (${stats.posts ?? posts.length})`} icon="bi bi-grid-fill text-danger" footerTo="/posts/" footerLabel="View all posts">
                    {posts.length === 0 ? (
                        <EmptyState icon="bi-journal-text" title="No posts yet" />
                    ) : (
                        posts.slice(0, 4).map((p) => (
                            <div key={p.id} className="d-flex gap-3 pb-3 mb-3 border-bottom">
                                <SafeImage src={p.image} alt="" className="dash-list-thumb" />
                                <div style={{ minWidth: 0 }}>
                                    <Link to={`/post/${p.slug}/`} className="h6 text-decoration-none text-dark d-block text-truncate">{p.title}</Link>
                                    <p className="small text-muted mb-0"><i className="fas fa-calendar me-1" aria-hidden="true" />{formatDate(p.date)}</p>
                                    <p className="small text-muted mb-0"><i className="fas fa-eye me-1" aria-hidden="true" />{p.view} Views · <i className="fas fa-thumbs-up me-1" aria-hidden="true" />{p.like_count}</p>
                                </div>
                            </div>
                        ))
                    )}
                </Panel>

                <Panel title={`Comments (${comments.length})`} icon="bi bi-chat-left-quote-fill text-success" footerTo="/comments/" footerLabel="View all comments">
                    {comments.length === 0 ? (
                        <EmptyState icon="bi-chat-left" title="No comments yet" />
                    ) : (
                        comments.slice(0, 4).map((c) => (
                            <div key={c.id} className="d-flex gap-3 pb-3 mb-3 border-bottom">
                                <Avatar name={c.name} size={48} />
                                <div style={{ minWidth: 0 }}>
                                    <p className="mb-1 fw-semibold line-clamp-2">{c.comment}</p>
                                    <p className="small text-muted mb-0">by {c.name} · {formatDate(c.date)}</p>
                                </div>
                            </div>
                        ))
                    )}
                </Panel>

                <Panel title="Notifications" icon="fas fa-bell text-warning" footerTo="/notifications/" footerLabel="View all notifications">
                    {noti.length === 0 ? (
                        <EmptyState icon="bi-bell-slash" title="You’re all caught up" />
                    ) : (
                        noti.slice(0, 4).map((n) => (
                            <div key={n.id} className="d-flex gap-3 pb-3 mb-3 border-bottom">
                                <i className={`${notiIcon[n.type]} fs-5 mt-1`} aria-hidden="true" />
                                <div className="flex-grow-1" style={{ minWidth: 0 }}>
                                    <h3 className="h6 mb-0">{n.type}</h3>
                                    <p className="mb-1 small" style={{ overflowWrap: "anywhere" }}>
                                        {notiText[n.type]} <strong>{truncate(n.post?.title, 30)}</strong>
                                    </p>
                                    <span className="small text-muted">{timeAgo(n.date)}</span>
                                </div>
                                <button type="button" className="icon-btn text-secondary" onClick={() => markSeen(n.id)} aria-label="Mark as seen" title="Mark as seen">
                                    <i className="fas fa-check-circle" aria-hidden="true" />
                                </button>
                            </div>
                        ))
                    )}
                </Panel>
            </div>
        </section>
    );
}

export default Dashboard;
