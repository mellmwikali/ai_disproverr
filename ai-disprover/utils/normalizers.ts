/**
 * utils/normalizers.ts
 * Normalize raw backend responses (text, image, video)
 * into a unified DetectionResult type for the UI.
 */

import type { DetectionResult, DetectionLabel, ContentType } from "./api";

// Canonical label names for display
const LABEL_NAMES = ["Human Generated", "AI Generated"];

/** Map backend verdict strings into canonical verdicts */
function mapVerdict(rawVerdict: string | undefined): DetectionResult["verdict"] {
  switch (rawVerdict?.toLowerCase()) {
    case "human":
    case "human generated":
      return "Human Generated";
    case "ai_generated":
    case "ai generated":
      return "AI Generated";
    default:
      return "Uncertain"; // safe fallback
  }
}


/** Safe helper for array probabilities */
function normalizeArrayProbs(probs: number[] | undefined): DetectionLabel[] {
  return Array.isArray(probs)
    ? probs.map((prob, idx) => ({
        label: LABEL_NAMES[idx] ?? `class-${idx}`,
        confidence: Math.round(prob * 100),
        color: "#60a5fa",
      }))
    : [];
}

/** Safe helper for object probabilities */
function normalizeObjectProbs(obj: Record<string, number> | undefined): DetectionLabel[] {
  return obj && typeof obj === "object"
    ? Object.entries(obj).map(([label, prob]) => ({
        label,
        confidence: Math.round(prob * 100),
        color: "#60a5fa",
      }))
    : [];
}

/** Normalize text endpoint response */
export function normalizeTextResponse(backendRes: any): DetectionResult {
  return {
    id: crypto.randomUUID(),
    verdict: mapVerdict(backendRes.predicted_label),
    overallScore: Math.round((backendRes.confidence ?? 0) * 100),
    labels: normalizeArrayProbs(backendRes.probabilities),
    type: "text",
    modelVersion: "backend-v1",
    textSnippet: backendRes.preview,
    preview: undefined,
    filename: backendRes.filename ?? "text input",
    timestamp: new Date().toISOString(),
    warning: backendRes.warning ?? undefined,
  };
}

/** Normalize text document endpoint response */
export function normalizeTextDocResponse(backendRes: any): DetectionResult {
  return {
    id: crypto.randomUUID(),
    verdict: mapVerdict(backendRes.predicted_label),
    overallScore: Math.round((backendRes.confidence ?? 0) * 100),
    labels: normalizeArrayProbs(backendRes.probabilities),
    type: "textDoc",
    modelVersion: "backend-v1",
    textSnippet: backendRes.preview,
    preview: undefined,
    filename: backendRes.filename ?? "uploaded document",
    timestamp: new Date().toISOString(),
    warning: backendRes.warning ?? undefined,
  };
}


/** Normalize image endpoint response */
export function normalizeImageResponse(backendRes: any): DetectionResult {
  return {
    id: crypto.randomUUID(),
    verdict: mapVerdict(backendRes.predicted_label),
    overallScore: Math.round((backendRes.confidence ?? 0) * 100),
    labels: normalizeArrayProbs(backendRes.probabilities),
    type: "image",
    modelVersion: "backend-v1",
    preview: undefined,
    filename: backendRes.filename ?? "uploaded image",
    timestamp: new Date().toISOString(),
    warning: backendRes.warning ?? undefined,
  };
}

/** Normalize video endpoint response */
export function normalizeVideoResponse(backendRes: any): DetectionResult {
  return {
    id: crypto.randomUUID(),
    verdict: mapVerdict(backendRes.predicted_label ?? backendRes.prediction),
    overallScore: Math.round((backendRes.confidence ?? 0) * 100),
    labels: Array.isArray(backendRes.probabilities)
      ? normalizeArrayProbs(backendRes.probabilities)
      : normalizeObjectProbs(backendRes.probabilities),
    type: "video",
    modelVersion: "backend-v1",
    // FIX: use frame.png if backend didn’t provide filename
    preview: backendRes.preview ?? undefined,
    filename: backendRes.filename ?? "uploaded video",
    timestamp: new Date().toISOString(),
    warning: backendRes.warning ?? undefined,
  };
}

/** Unified wrapper */
export function normalizeBackendResponse(
  backendRes: any,
  source: ContentType
): DetectionResult {
  switch (source) {
    case "text":
      return normalizeTextResponse(backendRes);
    case "textDoc":
      return normalizeTextResponse(backendRes);
    case "image":
      return normalizeImageResponse(backendRes);
    case "video":
      return normalizeVideoResponse(backendRes);
    default:
      throw new Error("Unknown source type");
  }
}
