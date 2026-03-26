/**
 * components/AdminPanel.tsx
 * Admin settings panel: toggle supported content types,
 * adjust model sensitivity and threshold parameters.
 */

import React, { useState } from "react";
import type { ContentType, ModelParams } from "@/utils/api";

interface AdminPanelProps {
  params: ModelParams;
  onChange: (params: ModelParams) => void;
  onClose: () => void;
}

const CONTENT_TYPES: { id: ContentType; label: string; desc: string }[] = [
  { id: "text",  label: "Text Detection",  desc: "LLM-generated prose, code, emails" },
  { id: "image", label: "Image Detection", desc: "AI art, deepfakes, synthetic images" },
  { id: "video", label: "Video Detection", desc: "AI video & deepfake footage" },
];

const MODELS = [
  { id: "neural-bert",    label: "NeuralBERT",     desc: "Language perplexity analysis" },
  { id: "vision-vit",    label: "VisionViT",      desc: "Visual artifact detection" },
  { id: "temporal-cnn",  label: "TemporalCNN",    desc: "Video frame consistency" },
  { id: "spectral",      label: "SpectralNet",    desc: "Frequency-domain analysis" },
  { id: "ensemble",      label: "Ensemble v2",    desc: "Combined multi-model vote" },
];

export default function AdminPanel({ params, onChange, onClose }: AdminPanelProps) {
  const [local, setLocal] = useState<ModelParams>({ ...params });
  const [saved, setSaved] = useState(false);

  const toggleModel = (id: string) => {
    const next = local.enabledModels.includes(id)
      ? local.enabledModels.filter((m) => m !== id)
      : [...local.enabledModels, id];
    setLocal({ ...local, enabledModels: next });
    setSaved(false);
  };

  const handleSave = () => {
    onChange(local);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="flex flex-col animate-slide-up">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.06]">
        <div className="flex items-center gap-2">
          <span className="text-acid font-mono text-xs">⚙</span>
          <h2 className="font-display text-sm font-semibold text-ink-100">Admin Settings</h2>
        </div>
        <button
          onClick={onClose}
          className="w-6 h-6 rounded-md border border-white/[0.08] text-ink-400
            hover:text-ink-100 hover:border-white/20 flex items-center justify-center
            font-mono text-xs transition-colors"
        >✕</button>
      </div>

      <div className="flex flex-col gap-5 p-5 overflow-y-auto" style={{ maxHeight: "calc(100vh - 180px)" }}>

        {/* ── Content Types ── */}
        <Section title="Supported Content Types" badge={`${CONTENT_TYPES.length} types`}>
          <div className="flex flex-col gap-2">
            {CONTENT_TYPES.map((ct) => {
              // Use sensitivity as a proxy for "enabled" per type in this demo
              const enabled = true; // all types always enabled — could extend to per-type toggle
              return (
                <ToggleRow
                  key={ct.id}
                  label={ct.label}
                  desc={ct.desc}
                  enabled={enabled}
                  onChange={() => {}}
                  locked
                />
              );
            })}
          </div>
          <p className="font-mono text-[10px] text-ink-600 mt-2">
            Content type toggles are managed server-side.
          </p>
        </Section>

        {/* ── Active Models ── */}
        <Section title="Active Detection Models" badge={`${local.enabledModels.length}/${MODELS.length}`}>
          <div className="flex flex-col gap-2">
            {MODELS.map((m) => (
              <ToggleRow
                key={m.id}
                label={m.label}
                desc={m.desc}
                enabled={local.enabledModels.includes(m.id)}
                onChange={() => toggleModel(m.id)}
              />
            ))}
          </div>
        </Section>

        {/* ── Sensitivity slider ── */}
        <Section title="Model Sensitivity" badge={`${Math.round(local.sensitivity * 100)}%`}>
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] text-ink-500">Conservative</span>
              <span className="font-mono text-[10px] text-ink-500">Aggressive</span>
            </div>
            <input
              type="range"
              min={0} max={1} step={0.05}
              value={local.sensitivity}
              onChange={(e) => {
                setLocal({ ...local, sensitivity: parseFloat(e.target.value) });
                setSaved(false);
              }}
              className="w-full accent-acid h-1 bg-white/[0.08] rounded-full cursor-pointer"
              style={{ accentColor: "#b8ff47" }}
            />
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] text-ink-600">Fewer false positives</span>
              <span className="font-mono text-xs text-acid font-bold">
                {Math.round(local.sensitivity * 100)}%
              </span>
            </div>
          </div>
        </Section>

        {/* ── Threshold ── */}
        <Section title="AI Verdict Threshold" badge={`≥ ${Math.round(local.threshold * 100)}%`}>
          <div className="flex flex-col gap-2">
            <p className="font-sans text-[11px] text-ink-500 leading-relaxed">
              Minimum confidence score required to classify content as AI-generated.
            </p>
            <input
              type="range"
              min={0.3} max={0.95} step={0.05}
              value={local.threshold}
              onChange={(e) => {
                setLocal({ ...local, threshold: parseFloat(e.target.value) });
                setSaved(false);
              }}
              className="w-full h-1 rounded-full cursor-pointer"
              style={{ accentColor: "#ff3b5c" }}
            />
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] text-ink-600">More detections</span>
              <span className="font-mono text-xs font-bold" style={{ color: "#ff3b5c" }}>
                {Math.round(local.threshold * 100)}%
              </span>
            </div>
          </div>
        </Section>

        {/* ── API Info ── */}
        <Section title="API Configuration">
          <div className="flex flex-col gap-1.5">
            <InfoRow label="Endpoint" value={process.env.NEXT_PUBLIC_API_URL ?? "https://api.aidisprover.dev/v1"} />
            <InfoRow label="Model Ver." value="disprover-v2.1.0" />
            <InfoRow label="Rate Limit" value="100 req / hr (free tier)" />
          </div>
        </Section>
      </div>

      {/* Footer save */}
      <div className="px-5 py-3.5 border-t border-white/[0.06] flex items-center gap-3">
        <button
          onClick={handleSave}
          className={`flex-1 py-2 rounded-lg font-mono text-xs uppercase tracking-widest
            transition-all duration-200
            ${saved
              ? "bg-signal-green/20 border border-signal-green/30 text-signal-green"
              : "bg-acid text-ink-900 hover:bg-acid-glow"
            }`}
        >
          {saved ? "✓ Saved" : "Save Settings"}
        </button>
        <button
          onClick={onClose}
          className="px-4 py-2 rounded-lg border border-white/[0.08] text-ink-400
            hover:text-ink-200 font-mono text-xs transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

/* ── Sub-components ── */

function Section({ title, badge, children }: { title: string; badge?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <h3 className="font-display text-xs font-semibold text-ink-200 uppercase tracking-wider">
          {title}
        </h3>
        {badge && (
          <span className="px-1.5 py-0.5 rounded bg-acid/10 border border-acid/20
            font-mono text-[9px] text-acid">
            {badge}
          </span>
        )}
      </div>
      <div className="rounded-lg border border-white/[0.06] bg-ink-800/30 p-3 flex flex-col gap-2">
        {children}
      </div>
    </div>
  );
}

function ToggleRow({
  label, desc, enabled, onChange, locked,
}: {
  label: string;
  desc: string;
  enabled: boolean;
  onChange: () => void;
  locked?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex-1 min-w-0">
        <p className="font-sans text-xs text-ink-200 font-medium">{label}</p>
        <p className="font-mono text-[10px] text-ink-600 truncate">{desc}</p>
      </div>
      <button
        onClick={locked ? undefined : onChange}
        disabled={locked}
        className={`relative w-8 h-4 rounded-full transition-all duration-200 flex-shrink-0
          ${enabled ? "bg-acid" : "bg-white/10"}
          ${locked ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}
        `}
      >
        <span className={`absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-all duration-200
          ${enabled ? "left-[18px]" : "left-0.5"}`} />
      </button>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <span className="font-mono text-[10px] text-ink-500 flex-shrink-0">{label}</span>
      <span className="font-mono text-[10px] text-ink-300 text-right truncate max-w-[180px]">{value}</span>
    </div>
  );
}
