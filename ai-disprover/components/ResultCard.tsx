/**
 * components/ResultCard.tsx
 * Displays detection results, confidence scores, label breakdown,
 * and content previews. Shows placeholder when no result is available.
 */

import React from "react";
import type { DetectionResult } from "@/utils/api";
import { VERDICT_META, scoreToColor } from "@/utils/helpers";

interface ResultCardProps {
  result: DetectionResult | null;
  isLoading: boolean;
}

export default function ResultCard({ result, isLoading }: ResultCardProps) {
  /* ── Loading skeleton ── */
  if (isLoading) {
    return (
      <div className="rounded-lg border border-white/[0.07] bg-surface overflow-hidden animate-fade-in">
        <div className="px-4 py-3 border-b border-white/[0.06] flex items-center gap-2">
          <div className="skeleton w-24 h-4 rounded" />
          <div className="ml-auto skeleton w-16 h-4 rounded" />
        </div>
        <div className="p-4 flex flex-col gap-4">
          {/* Score gauge skeleton */}
          <div className="flex items-center gap-4">
            <div className="skeleton w-16 h-16 rounded-full" />
            <div className="flex-1 flex flex-col gap-2">
              <div className="skeleton w-3/4 h-4 rounded" />
              <div className="skeleton w-1/2 h-3 rounded" />
            </div>
          </div>
          {/* Bar skeletons */}
          {[80, 55, 40, 25].map((w, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className="skeleton w-20 h-3 rounded" />
              <div className="flex-1 h-2 rounded-full bg-white/[0.04]">
                <div className="skeleton h-2 rounded-full" style={{ width: `${w}%` }} />
              </div>
              <div className="skeleton w-8 h-3 rounded" />
            </div>
          ))}
        </div>
        <div className="px-4 py-2 border-t border-white/[0.06] flex justify-end">
          <div className="skeleton w-24 h-3 rounded" />
        </div>
      </div>
    );
  }

  /* ── Empty placeholder ── */
  if (!result) {
    return (
      <div className="rounded-lg border border-dashed border-white/[0.08] bg-surface/40
        flex flex-col items-center justify-center gap-3 py-10 px-6 text-center">
        <div className="w-12 h-12 rounded-full border border-white/[0.1] bg-white/[0.03]
          flex items-center justify-center text-xl">
          🔍
        </div>
        <div>
          <p className="font-display text-sm text-ink-300 font-medium">No Results Yet</p>
          <p className="font-sans text-xs text-ink-500 mt-1 max-w-[200px] mx-auto">
            Submit text, an image, or a video above to receive your AI-detection analysis.
          </p>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full
          bg-acid/[0.06] border border-acid/20">
          <span className="w-1.5 h-1.5 rounded-full bg-acid/60" />
          <span className="font-mono text-[10px] text-acid/70 uppercase tracking-widest">
            Ready to analyze
          </span>
        </div>
      </div>
    );
  }

  /* ── Result display ── */
  const scoreColor = scoreToColor(result.overallScore);
  const meta = VERDICT_META[result.verdict] ?? {
  label: "Unknown",
  color: "#9ca3af",
  bg: "#9ca3af15",
  emoji: "❔",
};


  return (
    <div className="rounded-lg border border-white/[0.08] bg-surface overflow-hidden animate-slide-up"
      style={{ borderColor: `${scoreColor}33` }}>

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]"
        style={{ background: `${scoreColor}0a` }}>
        <div className="flex items-center gap-2">
          <span className="text-sm">{meta.emoji}</span>
          <span className="font-display font-semibold text-sm" style={{ color: meta.color }}>
            {meta.label}
          </span>
        </div>
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-md border"
          style={{ background: meta.bg, borderColor: `${meta.color}40` }}>
          <span className="font-mono text-xs font-bold" style={{ color: meta.color }}>
            {result.overallScore}%
          </span>
          <span className="font-mono text-[9px] text-ink-500 uppercase">AI score</span>
        </div>
      </div>

      <div className="p-4 flex flex-col gap-4">
        {/* Score gauge row */}
        <div className="flex items-center gap-4">
          <CircleGauge score={result.overallScore} color={scoreColor} />
          <div className="flex-1">
            <p className="font-sans text-xs text-ink-300">
  <span className="font-medium text-ink-100">
    {result.overallScore}% probability
  </span>{" "}
  {result.verdict === "Human Generated"
    ? "this content was Human-generated."
    :result.verdict ==="AI Generated"
    ? "this content was AI-generated."
    :"this verdict is Uncertain."
  }
</p>

            <p className="font-mono text-[10px] text-ink-500 mt-1 uppercase tracking-wide">
              {result.type}  · {result.modelVersion}
            </p>
          </div>
        </div>
        {/* Warning message (graceful mode) */}
{result.warning && (
  <div className="px-3 py-2 rounded-md bg-yellow-900/30 border border-yellow-600/40">
    <p className="font-mono text-[10px] text-yellow-300 uppercase tracking-wide">
      ⚠️ {result.warning}
    </p>
  </div>
)}


        {/* Text snippet */}
        {result.textSnippet && (
          <div className="px-3 py-2 rounded-md bg-ink-700/40 border border-white/[0.05]">
            <p className="font-mono text-[10px] text-ink-400 italic leading-relaxed">
              "{result.textSnippet}"
            </p>
          </div>
        )}

        {/* Image/video preview chip */}
        {result.preview && result.type === "image" && (
          <div className="rounded-md overflow-hidden border border-white/[0.06] max-h-[120px] flex items-center justify-center bg-ink-800">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={result.preview} alt="Analyzed" className="max-h-[120px] w-auto object-contain" />
          </div>
        )}
        {result.preview && result.type === "video" && (
          <div className="rounded-md overflow-hidden border border-white/[0.06]">
            <video src={result.preview} className="w-full max-h-[100px] object-cover" muted />
          </div>
        )}

        {/* Confidence label breakdown */}
        <div className="flex flex-col gap-2.5">
          <p className="font-mono text-[10px] uppercase tracking-widest text-ink-500">
            Model Attribution
          </p>
          {result.labels.map((lbl) => (
            <ConfidenceBar key={lbl.label} label={lbl.label} score={lbl.confidence} color={lbl.color} />
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between px-4 py-2
        border-t border-white/[0.06] bg-white/[0.015]">
        <span className="font-mono text-[9px] text-ink-600 uppercase tracking-widest">
          {result.filename ?? result.type + " analysis"}
        </span>
        <span className="font-mono text-[9px] text-ink-600">
          {new Date(result.timestamp).toLocaleTimeString()}
        </span>
      </div>
    </div>
  );
}

/* ── Sub-components ── */

function CircleGauge({ score, color }: { score: number; color: string }) {
  const r = 22;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ - (score / 100) * circ;

  return (
    <div className="relative flex-shrink-0 w-14 h-14 flex items-center justify-center">
      <svg width="56" height="56" viewBox="0 0 56 56" className="-rotate-90">
        <circle cx="28" cy="28" r={r} fill="none" stroke="#ffffff0a" strokeWidth="4" />
        <circle
          cx="28" cy="28" r={r}
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          style={{ transition: "stroke-dashoffset 1s cubic-bezier(0.22,1,0.36,1)" }}
        />
      </svg>
      <span className="absolute font-mono font-bold text-xs" style={{ color }}>
        {score}
      </span>
    </div>
  );
}

function ConfidenceBar({ label, score, color }: { label: string; score: number; color?: string }) {
  const barColor = color ?? "#60a5fa";
  return (
    <div className="flex items-center gap-2.5">
      <span className="font-mono text-[10px] text-ink-400 w-[90px] truncate">{label}</span>
      <div className="flex-1 h-1.5 rounded-full bg-white/[0.05] overflow-hidden">
        <div
          className="h-full rounded-full progress-animated"
          style={{
            "--fill-width": `${score}%`,
            background: barColor,
            boxShadow: `0 0 6px ${barColor}88`,
          } as React.CSSProperties}
        />
      </div>
      <span className="font-mono text-[10px] w-8 text-right" style={{ color: barColor }}>
        {score}%
      </span>
    </div>
  );
}
