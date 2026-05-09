import { useCallback, useEffect, useRef, useState } from "react";
import {
    sendChat,
    streamChat,
    type ChatMessage,
    type SourceDocument,
    type ChatStreamChunk,
} from "@/features/ai/services/aiApi";
import { AI_SESSION_KEY } from "@/constants/aiConfig";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const SUGGESTED_QUESTIONS = [
    "Hãy giải thích về phương trình bậc 2",
    "Cách tính vận tốc trung bình?",
    "Định lý Pythagore hoạt động như thế nào?",
    "Các bước giải một bài toán Vật lý?",
    "Mẹo ôn thi hiệu quả cho kỳ thi trắc nghiệm?",
];

function formatTimestamp(): string {
    return new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
    });
}

function SourceTag({ source }: { source: SourceDocument }) {
    return (
        <details className="mt-1 rounded border border-zinc-200 bg-zinc-50 p-2 text-xs">
            <summary className="cursor-pointer font-medium text-zinc-500">
                Nguồn ({source.metadata?.subject || "Unknown"} | score: {source.score?.toFixed(3)})
            </summary>
            <p className="mt-1 text-zinc-600">{source.content}</p>
        </details>
    );
}

function MessageBubble({ msg }: { msg: ChatMessage }) {
    const isUser = msg.role === "user";

    return (
        <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
            <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    isUser
                        ? "rounded-br-md bg-zinc-950 text-white"
                        : "rounded-bl-md border border-zinc-200 bg-white text-zinc-800"
                }`}
            >
                {msg.content.split("\n").map((line, i) => (
                    <p key={i} className={i > 0 ? "mt-1" : ""}>
                        {line}
                    </p>
                ))}

                {!isUser && msg.sources && msg.sources.length > 0 && (
                    <div className="mt-3 border-t border-zinc-200 pt-2">
                        <p className="mb-1 text-xs font-semibold text-zinc-400">Nguồn tham khảo:</p>
                        {msg.sources.slice(0, 2).map((s, i) => (
                            <SourceTag key={i} source={s} />
                        ))}
                    </div>
                )}

                <span
                    className={`mt-1 block text-xs ${isUser ? "text-zinc-400" : "text-zinc-400"}`}
                >
                    {msg.timestamp}
                </span>
            </div>
        </div>
    );
}

export function AiChatPage() {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [sessionId, setSessionId] = useState<string | null>(() =>
        localStorage.getItem(AI_SESSION_KEY)
    );
    const [error, setError] = useState<string | null>(null);
    const [showSources, setShowSources] = useState(false);
    const bottomRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    const handleSubmit = useCallback(
        async (e?: React.FormEvent, presetMessage?: string) => {
            e?.preventDefault();
            const message = presetMessage || input.trim();
            if (!message || isLoading) return;

            setError(null);
            setInput("");

            const userMsg: ChatMessage = {
                role: "user",
                content: message,
                timestamp: formatTimestamp(),
            };
            setMessages(prev => [...prev, userMsg]);
            setIsLoading(true);

            try {
                let fullResponse = "";
                let sources: SourceDocument[] = [];

                for await (const chunk of streamChat(message, sessionId)) {
                    if (chunk.error) {
                        setError(chunk.error);
                        break;
                    }

                    if (chunk.token) {
                        fullResponse += chunk.token;
                        setMessages(prev => {
                            const last = prev[prev.length - 1];
                            if (last?.role === "user") {
                                return [
                                    ...prev,
                                    {
                                        role: "assistant",
                                        content: fullResponse,
                                        timestamp: formatTimestamp(),
                                        sources: [],
                                    },
                                ];
                            }
                            return prev.map((m, i) =>
                                i === prev.length - 1
                                    ? { ...m, content: fullResponse }
                                    : m
                            );
                        });
                    }

                    if (chunk.done && chunk.session_id) {
                        setSessionId(chunk.session_id);
                    }
                }

                const response = await sendChat(message, sessionId);
                if (response.session_id) {
                    setSessionId(response.session_id);
                }
                sources = response.sources;

                setMessages(prev =>
                    prev.map((m, i) =>
                        i === prev.length - 1 && m.role === "assistant"
                            ? { ...m, sources }
                            : m
                    )
                );
            } catch (err) {
                setError(err instanceof Error ? err.message : "Đã xảy ra lỗi không xác định");
                setMessages(prev => prev.slice(0, -1));
            } finally {
                setIsLoading(false);
                inputRef.current?.focus();
            }
        },
        [input, isLoading, sessionId]
    );

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSubmit();
        }
    };

    const clearChat = () => {
        setMessages([]);
        setSessionId(null);
        localStorage.removeItem(AI_SESSION_KEY);
    };

    return (
        <div className="flex h-[calc(100vh-8rem)] flex-col">
            {/* Header */}
            <div className="mb-4 flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-semibold text-zinc-950">AI Trợ lý thi trắc nghiệm</h1>
                    <p className="text-sm text-zinc-500">
                        Hỏi đáp kiến thức, giải bài tập, mẹo ôn thi
                        {sessionId && (
                            <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-xs text-emerald-700">
                                Session: {sessionId.slice(0, 8)}
                            </span>
                        )}
                    </p>
                </div>
                <div className="flex gap-2">
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowSources(s => !s)}
                    >
                        {showSources ? "Ẩn nguồn" : "Hiện nguồn"}
                    </Button>
                    <Button variant="outline" size="sm" onClick={clearChat}>
                        Xóa chat
                    </Button>
                </div>
            </div>

            {/* Chat Area */}
            <Card className="flex flex-1 flex-col overflow-hidden">
                {/* Messages */}
                <div className="flex-1 space-y-3 overflow-y-auto p-5">
                    {messages.length === 0 && (
                        <div className="flex h-full flex-col items-center justify-center text-center">
                            <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-zinc-100">
                                <svg className="h-8 w-8 text-zinc-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                                        d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" />
                                </svg>
                            </div>
                            <h3 className="mb-2 text-lg font-medium text-zinc-700">
                                Chào bạn! Mình là AI trợ lý thi trắc nghiệm
                            </h3>
                            <p className="mb-6 max-w-sm text-sm text-zinc-500">
                                Mình có thể giúp bạn giải đáp thắc mắc về kiến thức, bài tập và mẹo ôn thi.
                            </p>
                            <div className="flex flex-wrap justify-center gap-2">
                                {SUGGESTED_QUESTIONS.map(q => (
                                    <button
                                        key={q}
                                        onClick={() => handleSubmit(undefined, q)}
                                        className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-600 transition-colors hover:border-zinc-400 hover:bg-zinc-50"
                                    >
                                        {q}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {messages.map((msg, i) => (
                        <div key={i} className="space-y-2">
                            <MessageBubble msg={msg} />
                            {!showSources &&
                                msg.role === "assistant" &&
                                msg.sources &&
                                msg.sources.length > 0 && (
                                    <button
                                        onClick={() => setShowSources(true)}
                                        className="ml-12 text-xs text-zinc-400 underline hover:text-zinc-600"
                                    >
                                        Hiện {msg.sources.length} nguồn tham khảo
                                    </button>
                                )}
                        </div>
                    ))}

                    {isLoading && (
                        <div className="flex justify-start">
                            <div className="rounded-2xl rounded-bl-md border border-zinc-200 bg-white px-4 py-3">
                                <div className="flex items-center gap-1">
                                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400" style={{ animationDelay: "0ms" }} />
                                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400" style={{ animationDelay: "150ms" }} />
                                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400" style={{ animationDelay: "300ms" }} />
                                </div>
                            </div>
                        </div>
                    )}

                    {error && (
                        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                            Lỗi: {error}
                        </div>
                    )}

                    <div ref={bottomRef} />
                </div>

                {/* Input Area */}
                <div className="border-t border-zinc-200 p-4">
                    <form onSubmit={handleSubmit} className="flex gap-2">
                        <textarea
                            ref={inputRef}
                            value={input}
                            onChange={e => setInput(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="Nhập câu hỏi của bạn... (Enter để gửi, Shift+Enter để xuống dòng)"
                            className="flex-1 resize-none rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm outline-none transition-colors focus:border-zinc-400 focus-visible:ring-2 focus-visible:ring-zinc-200"
                            rows={1}
                            style={{ minHeight: "44px", maxHeight: "120px" }}
                            disabled={isLoading}
                        />
                        <Button
                            type="submit"
                            disabled={isLoading || !input.trim()}
                            className="self-end"
                        >
                            <svg className="h-4 w-4 rotate-90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                    d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                            </svg>
                        </Button>
                    </form>
                    <p className="mt-1.5 text-center text-xs text-zinc-400">
                        AI có thể mắc lỗi. Hãy kiểm chứng thông tin quan trọng.
                    </p>
                </div>
            </Card>
        </div>
    );
}
