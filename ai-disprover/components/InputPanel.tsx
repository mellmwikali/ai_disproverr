/**
 * components/InputPanel.tsx
 * Drag-and-drop upload area, text box, and file selector.
 * Supports text, image, and video content types.
 */

import React, { useCallback, useRef, useState } from "react";
import type { ContentType } from "@/utils/api";
import { fileToBase64, formatFileSize, ACCEPTED_TYPES } from "@/utils/helpers";

interface InputPanelProps {
  type: ContentType;
  onSubmit: (content: string, filename?: string, file?: File) => void;
  isLoading: boolean;
  onReset: () => void;
  hasResult: boolean;
}

export default function InputPanel({ type, onSubmit, isLoading, onReset, hasResult }: InputPanelProps) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const acceptedMimes = type === "image" ? ACCEPTED_TYPES.image : type === "video" ? ACCEPTED_TYPES.video : ["text/plain", "application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
  const acceptStr = acceptedMimes.join(",");

  /** Validate and load a dropped/selected file */
  const loadFile = useCallback(
    async (f: File) => {
      setError(null);
      if (!acceptedMimes.includes(f.type)) {
        setError(`Unsupported file type: ${f.type || "unknown"}`);
        return;
      }
      if (f.size > 50 * 1024 * 1024) {
        setError("File too large (max 50 MB)");
        return;
      }
      setFile(f);

      if (type === "text") {
        const reader = new FileReader();
        reader.onload = () => setText(reader.result as string);
        reader.readAsText(f);
      } else {
        const b64 = await fileToBase64(f);
      setPreview(b64);
      }
    },
    [acceptedMimes]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragActive(false);
      const dropped = e.dataTransfer.files[0];
      if (dropped) loadFile(dropped);
    },
    [loadFile]
  );

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const selected = e.target.files?.[0];
      if (selected) loadFile(selected);
    },
    [loadFile]
  );

  const handleSubmit = useCallback(async () => {
    setError(null);
    if (type === "text") {
      if (!text.trim()) { setError("Please enter some text to analyze."); return; }
      onSubmit(text.trim(), file?.name, file ?? undefined);
    } else if (type === "textDoc") {
      if (!file){
        setError("Please upload a document first.");
        return;
      }
      onSubmit(text,file.name, file); 
    } else {
      if (!file || !preview) { setError("Please upload a file first."); return; }
      onSubmit(preview, file.name);
    }
  }, [type, text, file, preview, onSubmit]);

  const handleReset = () => {
    setText("");
    setFile(null);
    setPreview(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    onReset();
  };

  /* ── Text mode ── */
  if (type === "text") {
    return (
      <div className="flex flex-col gap-3 animate-slide-up">
        <div className="relative">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste text here — article, essay, email, code, or any written content to analyze..."
            disabled={isLoading}
            rows={8}
            className={`
              w-full resize-none rounded-lg border bg-surface p-4
              font-sans text-sm text-ink-100 placeholder-ink-500
              transition-all duration-200 outline-none
              ${isLoading ? "opacity-50 cursor-not-allowed" : "hover:border-ink-500 focus:border-acid focus:glow-acid"}
              border-white/[0.07]
            `}
          />
          {/* Char counter */}
          <span className="absolute bottom-3 right-3 font-mono text-[10px] text-ink-500">
            {text.length.toLocaleString()} chars
          </span>
        </div>

        {/* Error */}
        {error && <ErrorBanner message={error} />}

        {/* Actions */}
        <ActionRow
          onSubmit={handleSubmit}
          onReset={handleReset}
          isLoading={isLoading}
          canSubmit={text.trim().length > 0}
          hasResult={hasResult}
          label="Analyze Text"
        />
      </div>
    );
  }

 if (type === "textDoc") {
  return (
    <div className="flex flex-col gap-3 animate-slide-up">
      {/* Drop zone for text documents */}
      <div
        onDragEnter={(e) => { e.preventDefault(); setDragActive(true); }}
        onDragLeave={(e) => { e.preventDefault(); setDragActive(false); }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        onClick={() => !file && fileInputRef.current?.click()}
        className={`
          relative rounded-lg border-2 border-dashed transition-all duration-200 cursor-pointer
          flex flex-col items-center justify-center gap-2 overflow-hidden
          ${dragActive ? "border-acid bg-acid/[0.06] glow-acid" : "border-white/[0.1] hover:border-acid/40 bg-surface/60"}
          ${file ? "cursor-default min-h-[140px]" : "min-h-[120px] py-6"}
        `}
      >
        {!file ? (
  <>
    <p className="font-sans text-sm text-ink-300">
      {dragActive ? "Drop to analyze" : "Drag & drop text document here"}
    </p>
    <p className="font-mono text-[10px] text-ink-500 uppercase tracking-wider">
      TXT · DOC · DOCX · PDF · max 50MB
    </p>
    <button
      onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}
      className="mt-1 px-4 py-1.5 rounded-md border border-acid/30 text-acid font-mono
        text-[11px] uppercase tracking-wider hover:bg-acid/10 transition-colors"
    >
      Browse files
    </button>
  </>
) : (
  <div className="flex items-center gap-2 px-3 py-2 bg-ink-800/40 border-t border-white/[0.06] rounded">
    <span className="font-mono text-[10px] text-acid">DOC</span>
    <span className="font-sans text-xs text-ink-200 truncate flex-1">{file.name}</span>
    <span className="font-mono text-[10px] text-ink-500">{formatFileSize(file.size)}</span>
    <button
      onClick={(e) => { e.stopPropagation(); handleReset(); }}
      className="ml-2 px-2 py-0.5 rounded bg-ink-900/80 border border-white/10 text-ink-300 hover:text-signal-red hover:border-signal-red transition-colors text-xs"
    >
      ✕
    </button>
  </div>
)}

      </div>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.doc,.docx,.pdf"
        disabled={isLoading}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            setFile(f);
            // For plain text/markdown, preview content
            if (f.type === "text/plain" || f.type === "text/markdown") {
              const reader = new FileReader();
              reader.onload = () => setText(reader.result as string);
              reader.readAsText(f);
            }
          }
        }}
        className="hidden"
      />

      {error && <ErrorBanner message={error} />}

      <ActionRow
        onSubmit={handleSubmit}
        onReset={handleReset}
        isLoading={isLoading}
        canSubmit={!!file}
        hasResult={hasResult}
        label="Analyze Document"
      />
    </div>
  );
}


  /* ── File (image / video) mode ── */
  return (
    <div className="flex flex-col gap-3 animate-slide-up">
      {/* Drop zone */}
      <div
        onDragEnter={(e) => { e.preventDefault(); setDragActive(true); }}
        onDragLeave={(e) => { e.preventDefault(); setDragActive(false); }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        onClick={() => !file && fileInputRef.current?.click()}
        className={`
          relative rounded-lg border-2 border-dashed transition-all duration-200 cursor-pointer
          flex flex-col items-center justify-center gap-2 overflow-hidden
          ${dragActive ? "border-acid bg-acid/[0.06] glow-acid" : "border-white/[0.1] hover:border-acid/40 bg-surface/60"}
          ${file ? "cursor-default min-h-[180px]" : "min-h-[140px] py-8"}
        `}
      >
        {!file && (
          <>
            {/* Upload icon */}
            <div className={`w-10 h-10 rounded-full flex items-center justify-center border transition-colors
              ${dragActive ? "border-acid bg-acid/10" : "border-white/10 bg-white/[0.03]"}`}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
                stroke={dragActive ? "#b8ff47" : "#60608a"} strokeWidth="1.5">
                <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242M12 12v9" />
                <path d="m8 17 4-5 4 5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <p className="font-sans text-sm text-ink-300">
              {dragActive ? "Drop to analyze" : `Drag & drop ${type} here`}
            </p>
            <p className="font-mono text-[10px] text-ink-500 uppercase tracking-wider">
              {type === "image" ? "JPG · PNG · WEBP · GIF" : "MP4 · WEBM · MOV · MKV"} · max 50MB
            </p>
            <button
              onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}
              className="mt-1 px-4 py-1.5 rounded-md border border-acid/30 text-acid font-mono
                text-[11px] uppercase tracking-wider hover:bg-acid/10 transition-colors"
            >
              Browse files
            </button>
          </>
        )}

        {/* Preview */}
        {file && preview && (
          <div className="w-full">
            {type === "image" ? (
              <div className="relative w-full flex items-center justify-center bg-ink-800 rounded-lg overflow-hidden" style={{ minHeight: 160 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt="Preview" className="max-h-[200px] w-auto object-contain" />
                <button
                  onClick={(e) => { e.stopPropagation(); handleReset(); }}
                  className="absolute top-2 right-2 w-6 h-6 rounded-full bg-ink-900/80 border
                    border-white/10 flex items-center justify-center text-ink-300 hover:text-signal-red
                    hover:border-signal-red transition-colors text-xs"
                >✕</button>
              </div>
            ) : (
              <div className="relative w-full rounded-lg overflow-hidden bg-ink-800" style={{ minHeight: 160 }}>
                <video src={preview} className="w-full max-h-[200px] object-contain" controls muted />
                <button
                  onClick={(e) => { e.stopPropagation(); handleReset(); }}
                  className="absolute top-2 right-2 w-6 h-6 rounded-full bg-ink-900/80 border
                    border-white/10 flex items-center justify-center text-ink-300 hover:text-signal-red
                    hover:border-signal-red transition-colors text-xs"
                >✕</button>
              </div>
            )}

            {/* File meta */}
            <div className="flex items-center gap-2 px-3 py-2 bg-ink-800/40 border-t border-white/[0.06]">
              <span className="font-mono text-[10px] text-acid">
                {type === "image" ? "IMG" : "VID"}
              </span>
              <span className="font-sans text-xs text-ink-200 truncate flex-1">{file.name}</span>
              <span className="font-mono text-[10px] text-ink-500">{formatFileSize(file.size)}</span>
            </div>
          </div>
        )}

        {/* Drag overlay animation */}
        {dragActive && (
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute inset-0 border-2 border-acid rounded-lg animate-pulse opacity-60" />
          </div>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={acceptStr}
        onChange={handleFileInput}
        className="hidden"
      />

      {error && <ErrorBanner message={error} />}

      <ActionRow
        onSubmit={handleSubmit}
        onReset={handleReset}
        isLoading={isLoading}
        canSubmit={!!file}
        hasResult={hasResult}
        label={`Analyze ${type.charAt(0).toUpperCase() + type.slice(1)}`}
      />
    </div>
  );
}

/* ── Sub-components ── */

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg border border-signal-red/30 bg-signal-red/[0.07]">
      <span className="text-signal-red text-sm mt-px">⚠</span>
      <p className="font-sans text-xs text-signal-red/90">{message}</p>
    </div>
  );
}

function ActionRow({
  onSubmit, onReset, isLoading, canSubmit, hasResult, label,
}: {
  onSubmit: () => void;
  onReset: () => void;
  isLoading: boolean;
  canSubmit: boolean;
  hasResult: boolean;
  label: string;
}) {
  return (
    <div className="flex gap-2">
      {/* Primary CTA */}
      <button
        onClick={onSubmit}
        disabled={isLoading || !canSubmit}
        className={`
          flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg
          font-mono text-xs uppercase tracking-widest font-medium
          transition-all duration-200
          ${canSubmit && !isLoading
            ? "bg-acid text-ink-900 hover:bg-acid-glow shadow-[0_0_20px_#b8ff4744] hover:shadow-[0_0_30px_#b8ff4766]"
            : "bg-acid/10 text-acid/40 cursor-not-allowed border border-acid/10"
          }
        `}
      >
        {isLoading ? (
          <>
            <span className="w-3 h-3 rounded-full border border-ink-700 border-t-transparent animate-spin" />
            Analyzing…
          </>
        ) : (
          <>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2.5">
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
            </svg>
            {label}
          </>
        )}
      </button>

      {/* Reset */}
      {(hasResult || canSubmit) && !isLoading && (
        <button
          onClick={onReset}
          className="px-3 py-2.5 rounded-lg border border-white/[0.08] text-ink-400
            hover:text-ink-200 hover:border-white/20 font-mono text-xs transition-all"
          title="Clear and reset"
        >
          ↺
        </button>
      )}
    </div>
  );
}
