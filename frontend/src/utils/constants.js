// By default requests go through the Vite dev proxy ("/api" and "/media"), so the
// app works from desktop *and* from a phone on your network. In production set
// VITE_API_BASE_URL / VITE_SERVER_URL (see .env.example).
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api/v1/";
export const SERVER_URL = (import.meta.env.VITE_SERVER_URL || "").replace(/\/$/, "");
