/* =============================================================================
   AI Chat API Service - Calls FastAPI AI Service directly from Frontend
   (No backend proxy needed)
============================================================================= */

import { AI_ENDPOINTS, AI_SESSION_KEY } from "@/constants/aiConfig";

export interface ChatMessage {
    role: "user" | "assistant" | "system";
    content: string;
    timestamp?: string;
    sources?: SourceDocument[];
}

export interface SourceDocument {
    content: string;
    metadata: Record<string, unknown>;
    score?: number;
}

export interface ChatResponse {
    answer: string;
    sources: SourceDocument[];
    session_id: string;
}

export interface ChatStreamChunk {
    token?: string;
    done?: boolean;
    session_id?: string;
    error?: string;
}

export interface IngestResult {
    ingested: number;
    failed: number;
    ids: string[];
    message: string;
}

export interface HealthStatus {
    status: string;
    vectorstore_doc_count: number;
    db_connected: boolean;
    llm_provider: string;
    llm_model: string;
}

// --- Helper ---

function getSessionId(): string | null {
    return localStorage.getItem(AI_SESSION_KEY);
}

function setSessionId(id: string): void {
    localStorage.setItem(AI_SESSION_KEY, id);
}

// --- Chat API ---

export async function sendChat(
    message: string,
    sessionId?: string | null,
    subjectId?: number | null,
    topK = 5
): Promise<ChatResponse> {
    const currentSession = getSessionId();

    const res = await fetch(AI_ENDPOINTS.chat, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            message,
            session_id: sessionId || currentSession,
            subject_id: subjectId,
            top_k: topK,
        }),
    });

    if (!res.ok) {
        throw new Error(`Chat failed: ${res.status} ${res.statusText}`);
    }

    const data: ChatResponse = await res.json();

    if (data.session_id) {
        setSessionId(data.session_id);
    }

    return data;
}

export async function* streamChat(
    message: string,
    sessionId?: string | null,
    subjectId?: number | null,
    topK = 5
): AsyncGenerator<ChatStreamChunk, void, unknown> {
    const currentSession = getSessionId();

    const res = await fetch(AI_ENDPOINTS.chatStream, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            message,
            session_id: sessionId || currentSession,
            subject_id: subjectId,
            top_k: topK,
        }),
    });

    if (!res.ok) {
        throw new Error(`Stream failed: ${res.status}`);
    }

    if (!res.body) {
        throw new Error("Response body is null");
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();

    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const text = decoder.decode(value, { stream: true });
            const lines = text.split("\n");

            for (const line of lines) {
                if (line.startsWith("data: ")) {
                    try {
                        const chunk: ChatStreamChunk = JSON.parse(line.slice(6));
                        if (chunk.session_id) {
                            setSessionId(chunk.session_id);
                        }
                        yield chunk;
                        if (chunk.done) return;
                    } catch {
                        // skip malformed JSON
                    }
                }
            }
        }
    } finally {
        reader.releaseLock();
    }
}

// --- Ingestion API ---

export async function ingestText(
    content: string,
    title?: string,
    subject?: string,
    topic?: string,
    difficulty?: number,
    metadata?: Record<string, unknown>
): Promise<IngestResult> {
    const res = await fetch(AI_ENDPOINTS.ingest, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            content,
            title,
            subject,
            topic,
            difficulty,
            metadata: metadata || {},
        }),
    });

    if (!res.ok) {
        throw new Error(`Ingest failed: ${res.status}`);
    }

    return res.json();
}

export async function ingestQuestions(
    questions: Array<{
        question: string;
        answers: Array<{ description: string; valid: boolean }>;
        subject?: string;
        topic?: string;
        difficulty?: number;
        explanation?: string;
    }>
): Promise<IngestResult> {
    const res = await fetch(AI_ENDPOINTS.ingestQuestions, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questions }),
    });

    if (!res.ok) {
        throw new Error(`Ingest questions failed: ${res.status}`);
    }

    return res.json();
}

export async function ingestFromDatabase(
    subjectIds?: string,
    limit = 1000
): Promise<IngestResult> {
    const params = new URLSearchParams({ limit: String(limit) });
    if (subjectIds) params.set("subject_ids", subjectIds);

    const res = await fetch(`${AI_ENDPOINTS.ingestFromDb}?${params}`, {
        method: "POST",
    });

    if (!res.ok) {
        throw new Error(`Ingest from DB failed: ${res.status}`);
    }

    return res.json();
}

// --- Health & Status ---

export async function getHealth(): Promise<HealthStatus> {
    const res = await fetch(AI_ENDPOINTS.health);
    if (!res.ok) {
        throw new Error(`Health check failed: ${res.status}`);
    }
    return res.json();
}

export async function getDbSubjects(): Promise<Array<{ id: number; name: string }>> {
    const res = await fetch(AI_ENDPOINTS.dbSubjects);
    if (!res.ok) {
        throw new Error(`Get subjects failed: ${res.status}`);
    }
    return res.json();
}
