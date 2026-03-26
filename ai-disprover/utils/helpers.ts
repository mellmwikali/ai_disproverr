/**
 * utils/helpers.ts
 * Shared helper utilities for the AI Disprover UI.
 */

import type { DetectionResult } from "./api";

/** Convert a File to a base64 data URL string */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/** Human-readable file size */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Verdict display map */
export const VERDICT_META: Record<
  DetectionResult["verdict"],
  { label: string; color: string; bg: string; emoji: string }
> = {
  ai_generated: {
    label: "AI Generated",
    color: "#ff3b5c",
    bg: "#ff3b5c18",
    emoji: "🤖",
  },
  likely_ai: {
    label: "Likely AI",
    color: "#ffb340",
    bg: "#ffb34018",
    emoji: "⚠️",
  },
  uncertain: {
    label: "Uncertain",
    color: "#60a5fa",
    bg: "#60a5fa18",
    emoji: "❓",
  },
  likely_human: {
    label: "Likely Human",
    color: "#b8ff47",
    bg: "#b8ff4718",
    emoji: "🙂",
  },
  human: {
    label: "Human",
    color: "#34d399",
    bg: "#34d39918",
    emoji: "👤", // swapped from ✅ to keep consistency
  },
};

/** Score gradient color */
export function scoreToColor(score: number): string {
  if (score >= 80) return "#ff3b5c";
  if (score >= 60) return "#ffb340";
  if (score >= 40) return "#60a5fa";
  if (score >= 20) return "#b8ff47";
  return "#34d399";
}

/** Clamp a number between min and max */
export const clamp = (val: number, min: number, max: number) =>
  Math.min(max, Math.max(min, val));

/** Accepted MIME types per content type */
export const ACCEPTED_TYPES = {
  image: ["image/jpeg", "image/png", "image/webp", "image/gif"],
  video: ["video/mp4", "video/webm", "video/quicktime", "video/x-matroska",],
};
