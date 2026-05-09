export const AI_BASE_URL = (
    import.meta.env.VITE_AI_URL ?? "http://localhost:8000"
).replace(/\/$/, "");

export const AI_ENDPOINTS = {
    chat: `${AI_BASE_URL}/chat`,
    chatStream: `${AI_BASE_URL}/chat/stream`,
    ingest: `${AI_BASE_URL}/ingest/text`,
    ingestQuestions: `${AI_BASE_URL}/ingest/questions`,
    ingestFromDb: `${AI_BASE_URL}/ingest/from-db`,
    search: `${AI_BASE_URL}/search`,
    health: `${AI_BASE_URL}/health`,
    stats: `${AI_BASE_URL}/stats`,
    dbSubjects: `${AI_BASE_URL}/db/subjects`,
} as const;

export const AI_SESSION_KEY = "mezon_ai_session_id";
