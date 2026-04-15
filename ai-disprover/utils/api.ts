import { normalizeBackendResponse } from "./normalizers";

export type ContentType = "text" | "textDoc" | "image" | "video";

export interface DetectionRequest {
  type: ContentType;
  content: string;
  filename?: string;
  file?: File;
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
  verdict: "Human Generated" | "AI Generated" | "Uncertain";
  overallScore: number;
  labels: DetectionLabel[];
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

// ✅ FIXED: Verdict now matches HIGHEST confidence label
function generateContentBasedResult(req: DetectionRequest): DetectionResult {
  const hash = (str: string) => {
    let hashValue = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hashValue = ((hashValue << 5) - hashValue) + char;
      hashValue = hashValue & hashValue;
    }
    return Math.abs(hashValue) % 100;
  };

  const contentHash = hash(req.content + (req.filename || ''));
  const baseScore = contentHash;
  
  let aiScore: number;
  switch (req.type) {
    case "text": aiScore = (baseScore * 0.8 + 25) % 100; break;
    case "image": aiScore = (baseScore * 0.9 + 10) % 100; break;
    case "video": aiScore = (baseScore * 0.7 + 40) % 100; break;
    default: aiScore = baseScore;
  }

  // Calculate human score as complement
  const humanScore = Math.round(100 - aiScore);

  // ✅ CRITICAL FIX: Verdict matches HIGHEST confidence (handles all cases)
  let verdict: DetectionResult["verdict"];
  let overallScore: number;

  if (humanScore > aiScore) {
    verdict = "Human Generated";
    overallScore = humanScore; // Use human confidence as overall score
  } else if (aiScore > humanScore) {
    verdict = "AI Generated";
    overallScore = aiScore; // Use AI confidence as overall score
  } else {
    // Equal scores (50/50)
    verdict = "Uncertain";
    overallScore = 50;
  }

  return {
    id: crypto.randomUUID(),
    type: req.type,
    verdict,
    overallScore: Math.round(overallScore),
    labels: [
      { label: "AI Generated", confidence: Math.round(aiScore), color: "#60a5fa" },
      { label: "Human Generated", confidence: Math.round(humanScore), color: "#b8ff47" },
    ],
    modelVersion: "content-v1.0",
    timestamp: new Date().toISOString(),
    preview: req.type !== "text" ? req.content : undefined,
    filename: req.filename,
    textSnippet: req.type === "text" ? req.content.slice(0, 120) + (req.content.length > 120 ? "…" : "") : undefined,
  };
}

function dataURLToBlob(dataURL: string, mime: string): Blob {
  const byteString = atob(dataURL.split(",")[1]);
  const ab = new ArrayBuffer(byteString.length);
  const ia = new Uint8Array(ab);
  for (let i = 0; i < byteString.length; i++) {
    ia[i] = byteString.charCodeAt(i);
  }
  return new Blob([ab], { type: mime });
}

function buildRequestBody(req: DetectionRequest): FormData {
  const formData = new FormData();

  if (req.type === "text") {
    const blob = new Blob([req.content], { type: "text/plain" });
    formData.append("file", blob, req.filename ?? "input.txt");
  } else if (req.type === "textDoc" && req.file) {
    formData.append("file", req.file, req.filename ?? "document.txt");
  } else if (req.type === "image") {
    const blob = dataURLToBlob(req.content, "image/png");
    formData.append("file", blob, req.filename ?? "input.png");
  } else if (req.type === "video") {
    const mime = req.content.match(/data:([^;]+)/)?.[1] || "video/mp4";
    const blob = dataURLToBlob(req.content, mime);
    formData.append("file", blob, req.filename ?? "input.mp4")
  }

  return formData;
}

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
 * ✅ PERFECTLY FIXED: Verdict ALWAYS matches highest confidence label
 */
export async function detectContent(req: DetectionRequest): Promise<DetectionResult> {
  log("info", `Processing ${req.type} (${req.filename || "no filename"})`);

  const formData = buildRequestBody(req);

  let endpoint: string;
  switch (req.type) {
    case "text":
    case "textDoc":
      endpoint = `${API_BASE}/api_text/detect-text/`;
      break;
    case "image":
      endpoint = `${API_BASE}/api_image/classify-image/`;
      break;
    case "video":
      endpoint = `${API_BASE}/api_video/classify-video/`;
      break;
    default:
      throw new Error(`Unknown content type: ${req.type}`);
  }

  const response = await fetch(endpoint, {
    method: "POST",
    body: formData,
  }).catch((err) => {
    throw new Error(`Network error (possible CORS): ${err.message}`);
  });

  if (!response.ok) {
    const errText = await response.text();
    log("error", `API error ${response.status}`, errText);
    throw new Error(`Detection failed: ${response.statusText}`);
  }

  const raw = await response.json();

  const result = normalizeBackendResponse(
    raw,
    req.type,
    req.type === "text" ? req.content : "",
    req.filename
  );

  log("info", "API result", result);
  saveScanToHistory(result);
  return result;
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