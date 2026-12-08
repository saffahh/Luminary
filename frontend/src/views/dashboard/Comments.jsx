import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import Avatar from "../../components/Avatar";
import EmptyState from "../../components/EmptyState";
import Loader from "../../components/Loader";
import Toast from "../../plugin/Toast";
import useUserData from "../../plugin/useUserData";
import apiInstance from "../../utils/axios";
import { getErrorMessage } from "../../utils/errors";
import { formatDate } from "../../utils/format";

function Comments() {
    const userId = useUserData()?.user_id;
    const [comments, setComments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    // One draft + open/closed state per comment (a single shared draft leaked text between comments before).
    const [drafts, setDrafts] = useState({});
    const [openId, setOpenId] = useState(null);
    const [sendingId, setSendingId] = useState(null);

    useEffect(() => {
        let active = true;
        apiInstance
            .get(`author/dashboard/comment-list/${userId}/`)
            .then((res) => active && setComments(res.data))
            .catch((err) => active && setError(getErrorMessage(err)))
            .finally(() => active && setLoading(false));
        return () => {
            active = false;
        };
    }, [userId]);

    const toggle = (comment) => {
        setOpenId((current) => (current === comment.id ? null : comment.id));
        setDrafts((d) => (d[comment.id] === undefined ? { ...d, [comment.id]: comment.reply || "" } : d));
    };

    const sendReply = async (comment) => {
        const reply = (drafts[comment.id] || "").trim();
        if (!reply) {
            Toast("error", "Please write a response first");
            return;
        }
        setSendingId(comment.id);
        try {
            await apiInstance.post("author/dashboard/reply-comment/", { comment_id: comment.id, reply });
            setComments((list) => list.map((c) => (c.id === comment.id ? { ...c, reply } : c)));
            setOpenId(null);
            Toast("success", "Reply sent");
        } catch (err) {
            Toast("error", getErrorMessage(err));
        } finally {
            setSendingId(null);
        }
    };

    return (
        <section className="container py-4">
            <h1 className="page-title mb-1">Comments</h1>
            <p className="text-muted">Read and respond to comments on your articles.</p>

            {loading ? (
                <Loader />
            ) : error ? (
                <div className="alert alert-danger" role="alert">{error}</div>
            ) : comments.length === 0 ? (
                <EmptyState icon="bi-chat-left" title="No comments yet" />
            ) : (
                <ul className="list-unstyled">
                    {comments.map((c) => (
                        <li className="dash-card card p-3 p-md-4 mb-3" key={c.id}>
                            <div className="d-flex gap-3">
                                <Avatar name={c.name} size={56} />
                                <div style={{ minWidth: 0 }} className="flex-grow-1">
                                    <h2 className="h5 mb-0">{c.name}</h2>
                                    <div className="small text-muted">
                                        {formatDate(c.date)}
                                        {c.post && <> · on <Link to={`/post/${c.post.slug}/`}>{c.post.title}</Link></>}
                                    </div>
                                    <p className="mt-2 mb-2" style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
                                        <span className="fw-bold">Comment: </span>{c.comment}
                                    </p>
                                    <p className="mb-2" style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
                                        <span className="fw-bold">Response: </span>
                                        {c.reply || <span className="text-danger">No reply yet</span>}
                                    </p>
                                    <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => toggle(c)} aria-expanded={openId === c.id}>
                                        {c.reply ? "Edit response" : "Send response"}
                                    </button>

                                    {openId === c.id && (
                                        <div className="mt-3">
                                            <label htmlFor={`reply-${c.id}`} className="form-label">Write response</label>
                                            <textarea
                                                id={`reply-${c.id}`}
                                                className="form-control mb-2"
                                                rows={4}
                                                maxLength={2000}
                                                value={drafts[c.id] ?? ""}
                                                onChange={(e) => setDrafts((d) => ({ ...d, [c.id]: e.target.value }))}
                                            />
                                            <button type="button" className="btn btn-primary" disabled={sendingId === c.id} onClick={() => sendReply(c)}>
                                                {sendingId === c.id ? "Sending…" : <>Send response <i className="fas fa-paper-plane" aria-hidden="true" /></>}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

export default Comments;
