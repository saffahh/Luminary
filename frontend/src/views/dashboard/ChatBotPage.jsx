import { useEffect, useRef, useState } from "react";

import apiInstance from "../../utils/axios";
import { getErrorMessage } from "../../utils/errors";

const WELCOME = {
    sender: "bot",
    text: "Hello! I am Luminary, your AI assistant. How can I help you find information on the site?",
};

function ChatBotPage() {
    const [messages, setMessages] = useState([WELCOME]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const windowRef = useRef(null);

    useEffect(() => {
        const el = windowRef.current;
        if (el) el.scrollTop = el.scrollHeight;
    }, [messages, loading]);

    const handleSend = async () => {
        const text = input.trim();
        if (!text || loading) return;

        // History = everything before this message, minus the canned welcome and error bubbles.
        const history = messages
            .filter((m) => m !== WELCOME && !m.error)
            .map((m) => ({ role: m.sender === "user" ? "user" : "model", text: m.text }));

        setMessages((prev) => [...prev, { sender: "user", text }]);
        setInput("");
        setLoading(true);

        try {
            const { data } = await apiInstance.post("chatbot/start-chat/", { message: text, history });
            setMessages((prev) => [...prev, { sender: "bot", text: data.response_message }]);
        } catch (err) {
            setMessages((prev) => [...prev, { sender: "bot", error: true, text: getErrorMessage(err, "Sorry, I lost connection to the AI. Please try again.") }]);
        } finally {
            setLoading(false);
        }
    };

    const handleKeyDown = (event) => {
        // Enter sends, Shift+Enter inserts a new line.
        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            handleSend();
        }
    };

    return (
        <section className="container py-4">
            <div className="chat-shell">
                <div className="d-flex align-items-center justify-content-between mb-3 gap-2">
                    <h1 className="page-title mb-0">
                        <i className="bi bi-robot me-2" aria-hidden="true" />
                        Luminary assistant
                    </h1>
                    <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setMessages([WELCOME])} disabled={loading || messages.length === 1}>
                        <i className="bi bi-arrow-counterclockwise" aria-hidden="true" /> New chat
                    </button>
                </div>

                <div ref={windowRef} className="chat-window" role="log" aria-live="polite" aria-label="Conversation">
                    {messages.map((msg, index) => (
                        <div key={index} className={`chat-row ${msg.sender === "user" ? "chat-row--user" : ""}`}>
                            <div className={`chat-bubble ${msg.sender === "user" ? "chat-bubble--user" : msg.error ? "chat-bubble--error" : "chat-bubble--bot"}`}>
                                {msg.text}
                            </div>
                        </div>
                    ))}
                    {loading && (
                        <div className="chat-row">
                            <div className="chat-bubble chat-bubble--bot text-muted">
                                <i className="fas fa-spinner fa-spin me-2" aria-hidden="true" /> Luminary is typing…
                            </div>
                        </div>
                    )}
                </div>

                <div className="chat-input-bar mt-3">
                    <div className="input-group">
                        <label htmlFor="chat-input" className="visually-hidden">Your message</label>
                        <textarea
                            id="chat-input"
                            className="form-control"
                            rows={1}
                            maxLength={2000}
                            placeholder="Type your message…"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={handleKeyDown}
                            disabled={loading}
                            style={{ resize: "none" }}
                        />
                        <button className="btn btn-success" onClick={handleSend} disabled={loading || !input.trim()} aria-label="Send message">
                            {loading ? <i className="fas fa-spinner fa-spin" aria-hidden="true" /> : <i className="fas fa-paper-plane" aria-hidden="true" />}
                            <span className="d-none d-sm-inline"> Send</span>
                        </button>
                    </div>
                </div>
            </div>
        </section>
    );
}

export default ChatBotPage;
