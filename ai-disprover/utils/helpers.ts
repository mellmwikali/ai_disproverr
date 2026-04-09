
/**
 * utils/helpers.ts
 * Shared helper utilities for the AI Disprover UI.
 */

import type { DetectionResult } from "./api";

/** Convert a File to a base64 data URL string */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload  = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/** Human-readable file size */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024)        return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Verdict display map — matches the three-tier verdict in DetectionResult */
export const VERDICT_META: Record<
  DetectionResult["verdict"],
  { label: string; color: string; bg: string; emoji: string }
> = {
  "AI Generated":    { label: "AI Generated",    color: "#ff3b5c", bg: "#ff3b5c18", emoji: "🤖" },
  "Human Generated": { label: "Human Generated", color: "#34d399", bg: "#34d39918", emoji: "✅" },
  "Uncertain":       { label: "Uncertain",       color: "#60a5fa", bg: "#60a5fa18", emoji: "❓" },
};

/** Score → colour (AI probability: high = red, low = green) */
export function scoreToColor(score: number): string {
  if (score >= 75) return "#ff3b5c";   // red   — likely AI
  if (score >= 50) return "#ffb340";   // amber — probably AI
  if (score >= 35) return "#60a5fa";   // blue  — uncertain
  return "#34d399";                    // green — likely human
}

/** Clamp a number between min and max */
export const clamp = (val: number, min: number, max: number) =>
  Math.min(max, Math.max(min, val));

/** Accepted MIME types — must match backend allowed lists */
export const ACCEPTED_TYPES = {
  image: ["image/jpeg", "image/png", "image/webp", "image/gif"],
  // Must match backend allowed_video_mimes in views.py
  video: ["video/mp4", "video/webm", "video/quicktime", "video/x-msvideo"],
  textDoc: [
  "text/plain",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
],
};