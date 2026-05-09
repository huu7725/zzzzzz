import { useCallback, useState } from "react";
import {
    ingestFromDatabase,
    ingestQuestions,
    getDbSubjects,
    getHealth,
    type IngestResult,
    type HealthStatus,
} from "@/features/ai/services/aiApi";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";

interface Subject {
    id: number;
    name: string;
}

export function AiAdminPage() {
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<IngestResult | null>(null);
    const [health, setHealth] = useState<HealthStatus | null>(null);
    const [subjects, setSubjects] = useState<Subject[]>([]);
    const [selectedSubject, setSelectedSubject] = useState<string>("");
    const [ingestLimit, setIngestLimit] = useState(1000);
    const [error, setError] = useState<string | null>(null);

    const checkHealth = useCallback(async () => {
        try {
            const h = await getHealth();
            setHealth(h);
        } catch (e) {
            setError(e instanceof Error ? e.message : "Health check failed");
        }
    }, []);

    const loadSubjects = useCallback(async () => {
        try {
            const s = await getDbSubjects();
            setSubjects(s);
        } catch (e) {
            setError(e instanceof Error ? e.message : "Failed to load subjects");
        }
    }, []);

    const handleIngestFromDb = useCallback(async () => {
        setLoading(true);
        setError(null);
        setResult(null);
        try {
            const res = await ingestFromDatabase(
                selectedSubject || undefined,
                ingestLimit
            );
            setResult(res);
        } catch (e) {
            setError(e instanceof Error ? e.message : "Ingest failed");
        } finally {
            setLoading(false);
        }
    }, [selectedSubject, ingestLimit]);

    const handleIngestSample = useCallback(async () => {
        setLoading(true);
        setError(null);
        setResult(null);
        try {
            const sampleQuestions = [
                {
                    question: "Hàm số y = ax + b có đồ thị là gì?",
                    answers: [
                        { description: "Đường thẳng", valid: true },
                        { description: "Đường cong", valid: false },
                        { description: "Đường tròn", valid: false },
                        { description: "Parabol", valid: false },
                    ],
                    subject: "Toán",
                    topic: "Hàm số",
                    difficulty: 1,
                    explanation: "Hàm số bậc nhất y = ax + b (a ≠ 0) có đồ thị là một đường thẳng.",
                },
                {
                    question: "Định luật Newton thứ hai phát biểu:",
                    answers: [
                        { description: "F = m × a", valid: true },
                        { description: "F = m + a", valid: false },
                        { description: "F = m / a", valid: false },
                        { description: "F = m - a", valid: false },
                    ],
                    subject: "Vật lý",
                    topic: "Cơ học",
                    difficulty: 2,
                    explanation: "Định luật II Newton: F = m × a, trong đó F là lực tác dụng, m là khối lượng, a là gia tốc.",
                },
                {
                    question: "Công thức tính diện tích hình tròn là:",
                    answers: [
                        { description: "S = π × r²", valid: true },
                        { description: "S = 2 × π × r", valid: false },
                        { description: "S = π × d", valid: false },
                        { description: "S = π × r", valid: false },
                    ],
                    subject: "Toán",
                    topic: "Hình học",
                    difficulty: 1,
                    explanation: "Diện tích hình tròn bán kính r: S = π × r²",
                },
            ];
            const res = await ingestQuestions(sampleQuestions);
            setResult(res);
        } catch (e) {
            setError(e instanceof Error ? e.message : "Ingest sample failed");
        } finally {
            setLoading(false);
        }
    }, []);

    return (
        <div className="mx-auto max-w-4xl space-y-6 py-6">
            <div>
                <h1 className="text-2xl font-semibold text-zinc-950">AI Admin Panel</h1>
                <p className="text-sm text-zinc-500">
                    Quản lý hệ thống AI - Ingest câu hỏi vào Vector Store
                </p>
            </div>

            {/* Health Status */}
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle>Trạng thái hệ thống</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex items-center gap-3">
                        <Button variant="outline" size="sm" onClick={checkHealth}>
                            Kiểm tra trạng thái
                        </Button>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={loadSubjects}
                        >
                            Tải môn học từ DB
                        </Button>
                    </div>

                    {health && (
                        <div className="grid grid-cols-2 gap-3 rounded-lg bg-zinc-50 p-4 text-sm sm:grid-cols-4">
                            <div>
                                <p className="text-xs text-zinc-500">Status</p>
                                <p className={`font-medium ${health.status === "healthy" ? "text-emerald-600" : "text-amber-600"}`}>
                                    {health.status}
                                </p>
                            </div>
                            <div>
                                <p className="text-xs text-zinc-500">Vector Docs</p>
                                <p className="font-medium">{health.vectorstore_doc_count}</p>
                            </div>
                            <div>
                                <p className="text-xs text-zinc-500">LLM Provider</p>
                                <p className="font-medium">{health.llm_provider}</p>
                            </div>
                            <div>
                                <p className="text-xs text-zinc-500">Model</p>
                                <p className="font-medium">{health.llm_model}</p>
                            </div>
                        </div>
                    )}

                    {subjects.length > 0 && (
                        <div>
                            <p className="mb-2 text-xs font-medium text-zinc-500">
                                Môn học từ Database:
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {subjects.map(s => (
                                    <span
                                        key={s.id}
                                        className="rounded bg-zinc-100 px-2 py-0.5 text-xs text-zinc-700"
                                    >
                                        {s.id}: {s.name}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Ingest from Database */}
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle>Ingest từ Database</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <p className="text-sm text-zinc-600">
                        Đọc câu hỏi từ PostgreSQL và đẩy vào ChromaDB vector store.
                        Câu hỏi sẽ được chunk và embed để phục vụ RAG.
                    </p>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                        <div className="flex-1">
                            <label className="mb-1 block text-xs font-medium text-zinc-600">
                                Subject ID (để trống = tất cả)
                            </label>
                            <Input
                                type="text"
                                placeholder="1, 2, 3"
                                value={selectedSubject}
                                onChange={e => setSelectedSubject(e.target.value)}
                            />
                        </div>
                        <div className="w-full sm:w-32">
                            <label className="mb-1 block text-xs font-medium text-zinc-600">
                                Số lượng giới hạn
                            </label>
                            <Input
                                type="number"
                                value={ingestLimit}
                                onChange={e => setIngestLimit(Number(e.target.value))}
                                min={1}
                                max={10000}
                            />
                        </div>
                        <Button
                            onClick={handleIngestFromDb}
                            disabled={loading}
                        >
                            {loading ? "Đang ingest..." : "Ingest từ DB"}
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {/* Ingest Sample */}
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle>Ingest dữ liệu mẫu</CardTitle>
                </CardHeader>
                <CardContent>
                    <p className="mb-4 text-sm text-zinc-600">
                        Đẩy 3 câu hỏi mẫu (Toán, Vật lý) vào vector store để test hệ thống AI.
                    </p>
                    <Button
                        variant="outline"
                        onClick={handleIngestSample}
                        disabled={loading}
                    >
                        {loading ? "Đang ingest..." : "Ingest dữ liệu mẫu"}
                    </Button>
                </CardContent>
            </Card>

            {/* Result */}
            {result && (
                <Card className="border-emerald-200 bg-emerald-50">
                    <CardContent className="pt-6">
                        <p className="font-medium text-emerald-800">
                            Thành công! {result.message}
                        </p>
                        <p className="mt-1 text-sm text-emerald-700">
                            Đã ingest {result.ingested} chunks
                            {result.failed > 0 && `, {result.failed} thất bại`}
                        </p>
                    </CardContent>
                </Card>
            )}

            {/* Error */}
            {error && (
                <Card className="border-red-200 bg-red-50">
                    <CardContent className="pt-6">
                        <p className="font-medium text-red-800">Lỗi: {error}</p>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
