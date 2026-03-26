/**
 * utils/api.ts
 * API integration layer for AI Disprover frontend.
 * Handles text, image, and video detection requests with error handling and logging.
 * Also maintains local analytics (recent scans + total scans) without a backend.
 */

import { normalizeBackendResponse } from "./normalizers";

export type ContentType = "text" | "image" | "video";

export interface DetectionRequest {
  type: ContentType;
  content: string;
  filename?: string;
  modelParams?: ModelParams;
}

export interface ModelParams {
  sensitivity: number;
  enabledModels: string[];
  threshold: number;
}

export interface DetectionLabel {
  label: string;
  confidence: number;
  color?: string;
}

export interface DetectionResult {
  id: string;
  type: ContentType;
  verdict: "ai_generated" | "likely_ai" | "uncertain" | "likely_human" | "human";
  overallScore: number;
  labels: DetectionLabel[];
  processingTimeMs: number;
  modelVersion: string;
  timestamp: string;
  preview?: string;
  filename?: string;
  textSnippet?: string;
  warning?: string;
}

export interface AnalyticsData {
  accuracyByType: {
    type: ContentType;
    accuracy: number;
    totalScans: number;
  }[];
  recentScans: {
    timestamp: string;
    type: ContentType;
    verdict: string;
    score: number;
  }[];
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

const log = (level: "info" | "warn" | "error", msg: string, data?: unknown) => {
  const prefix = `[AiDisprover] [${level.toUpperCase()}]`;
  if (level === "error") console.error(prefix, msg, data ?? "");
  else if (level === "warn") console.warn(prefix, msg, data ?? "");
  else console.log(prefix, msg, data ?? "");
};

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

function generateMockResult(req: DetectionRequest): DetectionResult {
  const score = Math.floor(Math.random() * 100);
  const getVerdict = (s: number): DetectionResult["verdict"] => {
    if (s >= 85) return "ai_generated";
    if (s >= 65) return "likely_ai";
    if (s >= 40) return "uncertain";
    if (s >= 20) return "likely_human";
    return "human";
  };

  return {
    id: crypto.randomUUID(),
    type: req.type,
    verdict: getVerdict(score),
    overallScore: score,
    labels: [
      { label: "Mock", confidence: score, color: "#60a5fa" },
      { label: "Human", confidence: 100 - score, color: "#b8ff47" },
    ],
    processingTimeMs: Math.floor(Math.random() * 1800) + 400,
    modelVersion: "mock-v1",
    timestamp: new Date().toISOString(),
    preview: req.type !== "text" ? req.content : undefined,
    filename: req.filename,
    textSnippet:
      req.type === "text" ? req.content.slice(0, 120) + (req.content.length > 120 ? "…" : "") : undefined,
  };
}

// ── Helper: convert base64/dataURL to Blob ──
function dataURLToBlob(dataURL: string, mime: string): Blob {
  const byteString = atob(dataURL.split(",")[1]);
  const ab = new ArrayBuffer(byteString.length);
  const ia = new Uint8Array(ab);
  for (let i = 0; i < byteString.length; i++) {
    ia[i] = byteString.charCodeAt(i);
  }
  return new Blob([ab], { type: mime });
}

// ── Helper: build request body depending on type ──
function buildRequestBody(req: DetectionRequest): FormData {
  const formData = new FormData();

  if (req.type === "text") {
    const blob = new Blob([req.content], { type: "text/plain" });
    formData.append("file", blob, req.filename ?? "input.txt");
  } else if (req.type === "image") {
    const blob = dataURLToBlob(req.content, "image/png");
    formData.append("file", blob, req.filename ?? "input.png");
  } else if (req.type === "video") {
    // FIX: treat captured frame as PNG, not MP4
    // const blob = dataURLToBlob(req.content, "image/png");
    // formData.append("file", blob, req.filename ?? "frame.png");

    // Replaced this line
    // Parser video dataURL -> video Blob with correct MIME
    const mime = req.content.match(/data:([^;]+)/)?.[1] || "video/mp4"; // Extract from dataURL
    const blob = dataURLToBlob(req.content, mime);
    formData.append("file", blob, req.filename ?? "input.mp4")
  }

  return formData;
}

// ── Local analytics helpers ──
function saveScanToHistory(result: DetectionResult) {
  const history = JSON.parse(localStorage.getItem("recentScans") ?? "[]");
  history.unshift({
    timestamp: result.timestamp,
    type: result.type,
    verdict: result.verdict,
    score: result.overallScore,
  });
  localStorage.setItem("recentScans", JSON.stringify(history.slice(0, 50)));

  const stats = JSON.parse(localStorage.getItem("scanStats") ?? "{}");
  const prev = stats[result.type] ?? { totalScans: 0, accuracy: getBenchmarkAccuracy(result.type) };
  stats[result.type] = {
    totalScans: prev.totalScans + 1,
    accuracy: prev.accuracy,
  };
  localStorage.setItem("scanStats", JSON.stringify(stats));
}

function getBenchmarkAccuracy(type: ContentType): number {
  if (type === "text") return 99.82;
  if (type === "image") return 92.83;
  if (type === "video") return 92.16;
  return 90.0;
}

/**
 * Detect whether content was AI-generated.
 */
export async function detectContent(req: DetectionRequest): Promise<DetectionResult> {
  log("info", `Sending ${req.type} detection request`, { filename: req.filename });

  try {
    const endpoint =
      req.type === "text"
        ? `${API_BASE}/api_text/detect-text/`
        : req.type === "image"
        ? `${API_BASE}/api_image/classify-image/`
        : `${API_BASE}/api_video/classify-video/`;

    const body = buildRequestBody(req);
    const res = await fetch(endpoint, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(120_000), // Increased the timeout time to 120 seconds
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "unknown error");
      throw new Error(`API ${res.status}: ${errText}`);
    }

    const raw = await res.json();
    const result = normalizeBackendResponse(raw, req.type);
    if (raw.warning) {
      result.warning = raw.warning;
    }
    log("info", "Detection complete", { verdict: result.verdict, score: result.overallScore });

    saveScanToHistory(result);
    return result;
  } catch (err) {
    log("warn", "API unavailable — using mock result", err);
    await delay(1200 + Math.random() * 800);
    const mock = generateMockResult(req);
    saveScanToHistory(mock);
    return mock;
  }
}

/**
 * Fetch analytics data for the analytics panel.
 */
export async function fetchAnalytics(): Promise<AnalyticsData> {
  await delay(300);
  const stats = JSON.parse(localStorage.getItem("scanStats") ?? "{}");
  const recentScans = JSON.parse(localStorage.getItem("recentScans") ?? "[]");

  const types: ContentType[] = ["text", "image", "video"];

  const accuracyByType: AnalyticsData["accuracyByType"] = types.map((t) => {
    const typeStats = stats[t] ?? { accuracy: 0, totalScans: 0 };
    return {
      type: t,
      accuracy: typeStats.accuracy ?? getBenchmarkAccuracy(t),
      totalScans: typeStats.totalScans ?? 0,
    };
  });

  return { accuracyByType, recentScans };
}

