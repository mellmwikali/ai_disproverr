

import type { DetectionResult, DetectionLabel, ContentType } from "./api";

// ── Label colours ─────────────────────────────────────────────────────────────
const LABEL_COLOR: Record<string, string> = {
  "Human Generated": "#b8ff47",
  "AI Generated":    "#ff3b5c",
};
const FALLBACK_COLORS = ["#60a5fa", "#a78bfa", "#f472b6", "#ffb340"];

// ── Verdict mapping ───────────────────────────────────────────────────────────
function mapVerdict(
  prediction: string | undefined,
  aiScore: number
): DetectionResult["verdict"] {
  const p = (prediction ?? "").toLowerCase().trim();

  if (["ai_generated", "ai generated", "ai", "fake", "artificial"].includes(p)) {
    return "AI Generated";
  }
  if (["human", "human generated", "real", "authentic"].includes(p)) {
    return "Human Generated";
  }
  if (["uncertain", "unknown", "inconclusive"].includes(p)) {
    return "Uncertain";
  }

  // Score fallback
  if (aiScore >= 50) return "AI Generated";
  return "Human Generated";
}

// ── Probability normalisation ─────────────────────────────────────────────────

/** Backend key → display label */
const KEY_TO_LABEL: Record<string, string> = {
  human:        "Human Generated",
  ai_generated: "AI Generated",
  real:         "Human Generated",
  fake:         "AI Generated",
};

function normalizeProbs(probs: unknown, fallbackAiScore: number): DetectionLabel[] {
  // Object form: { human: 0.04, ai_generated: 0.96 }
  if (probs && typeof probs === "object" && !Array.isArray(probs)) {
    const entries = Object.entries(probs as Record<string, unknown>);
    const labels = entries.map(([key, val], i): DetectionLabel => {
      const raw   = typeof val === "number" ? val : parseFloat(String(val ?? 0));
      const conf  = isNaN(raw) ? 0 : Math.round(raw <= 1 ? raw * 100 : raw);
      const label = KEY_TO_LABEL[key.toLowerCase()] ?? key;
      return { label, confidence: conf, color: LABEL_COLOR[label] ?? FALLBACK_COLORS[i] };
    });
    return labels.sort((a, b) => b.confidence - a.confidence);
  }

  // Array form: [0.04, 0.96] → index 0 = Human, index 1 = AI
  if (Array.isArray(probs) && probs.length > 0) {
    const KEYS = ["Human Generated", "AI Generated"];
    const labels = (probs as unknown[]).map((val, i): DetectionLabel => {
      const raw  = typeof val === "number" ? val : parseFloat(String(val ?? 0));
      const conf = isNaN(raw) ? 0 : Math.round(raw <= 1 ? raw * 100 : raw);
      const label = KEYS[i] ?? `Class ${i}`;
      return { label, confidence: conf, color: LABEL_COLOR[label] ?? FALLBACK_COLORS[i] };
    });
    return labels.sort((a, b) => b.confidence - a.confidence);
  }

  // No probabilities — synthesise from score
  return [
    { label: "AI Generated",    confidence: fallbackAiScore,       color: "#ff3b5c" },
    { label: "Human Generated", confidence: 100 - fallbackAiScore, color: "#b8ff47" },
  ].sort((a, b) => b.confidence - a.confidence);
}

// ── AI score extraction ───────────────────────────────────────────────────────
function extractAiScore(labels: DetectionLabel[], rawConfidence: unknown): number {
  const aiLabel = labels.find((l) =>
    l.label.toLowerCase().includes("ai") || l.label.toLowerCase().includes("fake")
  );
  if (aiLabel !== undefined) return aiLabel.confidence;

  const raw = typeof rawConfidence === "number"
    ? rawConfidence
    : parseFloat(String(rawConfidence ?? 0));
  return isNaN(raw) ? 0 : Math.round(raw <= 1 ? raw * 100 : raw);
}

// ── Text snippet guard ────────────────────────────────────────────────────────
function safeTextSnippet(content: string | undefined): string | undefined {
  if (!content) return undefined;
  const t = content.trim();
  if (!t) return undefined;
  if (
    t.startsWith("blob:") || t.startsWith("data:") ||
    /^[a-zA-Z]:\\/.test(t) ||
    (/^\/[^ ]{0,259}$/.test(t) && !t.includes("\n"))
  ) return undefined;
  return t.slice(0, 140) + (t.length > 140 ? "…" : "");
}

// ── Per-type normalizers ──────────────────────────────────────────────────────

function normalizeVideoResponse(
  raw: Record<string, unknown>,
  callerFilename?: string
): DetectionResult {
  const labels  = normalizeProbs(raw.probabilities, 0);
  const aiScore = extractAiScore(labels, raw.confidence);
  const verdict = mapVerdict(raw.prediction as string | undefined, aiScore);

  const overallScore = labels[0]?.confidence ?? aiScore;

  return {
    id:           crypto.randomUUID(),
    type:         "video",
    verdict,
    overallScore,
    labels,
    modelVersion: String(raw.model_version ?? "backend-v1"),
    timestamp:    new Date().toISOString(),
    filename:     callerFilename ?? String(raw.filename ?? "video"),
    textSnippet:  undefined,
    preview:      undefined,
    warning:      typeof raw.warning === "string" ? raw.warning : undefined,
  };
}

function normalizeImageResponse(
  raw: Record<string, unknown>,
  callerFilename?: string
): DetectionResult {
  const labels  = normalizeProbs(raw.probabilities, 0);
  const aiScore = extractAiScore(labels, raw.confidence);
  const verdict = mapVerdict(
    (raw.prediction ?? raw.predicted_label) as string | undefined,
    aiScore
  );

  const overallScore = labels[0]?.confidence ?? aiScore; // ✅ winning label

  return {
    id:           crypto.randomUUID(),
    type:         "image",
    verdict,
    overallScore, // ✅ fixed
    labels,
    modelVersion: String(raw.model_version ?? "backend-v1"),
    timestamp:    new Date().toISOString(),
    filename:     callerFilename ?? String(raw.filename ?? "image"),
    textSnippet:  undefined,
    preview:      undefined,
    warning:      typeof raw.warning === "string" ? raw.warning : undefined,
  };
}

function normalizeTextResponse(
  raw: Record<string, unknown>,
  originalContent = "",
  callerFilename?: string
): DetectionResult {
  const labels  = normalizeProbs(raw.probabilities, 0);
  const aiScore = extractAiScore(labels, raw.confidence);
  const verdict = mapVerdict(
    (raw.prediction ?? raw.predicted_label) as string | undefined,
    aiScore
  );

  const overallScore = labels[0]?.confidence ?? aiScore;

  return {
    id:           crypto.randomUUID(),
    type:         "text",
    verdict,
    overallScore,
    labels,
    modelVersion: String(raw.model_version ?? "backend-v1"),
    timestamp:    new Date().toISOString(),
    filename:     callerFilename,
    textSnippet:  safeTextSnippet(
      (raw.preview as string | undefined) ?? originalContent
    ),
    preview:      undefined,
    warning:      typeof raw.warning === "string" ? raw.warning : undefined,
  };
}

// ── Unified entry point ───────────────────────────────────────────────────────
export function normalizeBackendResponse(
  raw: Record<string, unknown>,
  type: ContentType,
  content = "",
  filename?: string
): DetectionResult {
  switch (type) {
    case "video":   return normalizeVideoResponse(raw, filename);
    case "image":   return normalizeImageResponse(raw, filename);
    case "text":
    case "textDoc": return normalizeTextResponse(raw, content, filename);
    default:
      throw new Error(`Unknown content type: ${type}`);
  }
}