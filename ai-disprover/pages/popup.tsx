/**
 * pages/popup.tsx
 *
 * Extension popup — shows only ResultCard.
 *
 * Race condition fix:
 *   The iframe loads before captureVideoFromPage() has finished fetching
 *   the video. Instead of reading storage once on mount, we:
 *   1. Try reading immediately (handles text/image which store synchronously)
 *   2. If nothing found, listen via chrome.storage.onChanged for up to 30s
 *   3. Only show "nothing to analyze" if the timeout expires with no data
 */

import React, { useEffect, useRef, useState } from "react";
import Head from "next/head";
import ResultCard from "@/components/ResultCard";
import { detectContent, type DetectionResult } from "@/utils/api";

interface PendingAnalysis {
  type: "text" | "image" | "video";
  content: string;
  filename?: string;
  error?: string;
}

type PopupState =
  | { status: "waiting" }
  | { status: "loading" }
  | { status: "done"; result: DetectionResult }
  | { status: "error"; message: string };

/** Max ms to wait for background.js to finish capturing before giving up */
const CAPTURE_TIMEOUT_MS = 30_000;

export default function Popup() {
  const [state, setState] = useState<PopupState>({ status: "waiting" });
  // Prevent double-runs if storage fires and immediate read both succeed
  const didRun = useRef(false);

  useEffect(() => {
    startListening();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function startListening() {
    if (typeof chrome === "undefined" || !chrome.storage?.session) {
      setState({ status: "error", message: "Extension storage unavailable." });
      return;
    }

    // ── 1. Try reading immediately ──
    // Text selections and already-base64 images are stored before the overlay
    // opens, so they'll be available right away.
    chrome.storage.session.get("pendingAnalysis", (stored) => {
      const pending = stored.pendingAnalysis as PendingAnalysis | undefined;
      if (pending) {
        consume(pending);
        return;
      }

      // ── 2. Nothing yet — wait for storage to be written ──
      // Videos take time to fetch+encode. Listen for the storage change event.
      const timer = setTimeout(() => {
        chrome.storage.onChanged.removeListener(listener);
        if (!didRun.current) {
          setState({
            status: "error",
            message: 'Nothing to analyze. Right-click text, an image, or a video and choose "Analyze with AI Disprover".',
          });
        }
      }, CAPTURE_TIMEOUT_MS);

      const listener = (
        changes: Record<string, chrome.storage.StorageChange>,
        area: string
      ) => {
        if (area !== "session" || !changes.pendingAnalysis) return;
        clearTimeout(timer);
        chrome.storage.onChanged.removeListener(listener);
        const pending = changes.pendingAnalysis.newValue as PendingAnalysis | undefined;
        if (pending) consume(pending);
      };

      chrome.storage.onChanged.addListener(listener);
    });
  }

  /** Read, clear, and process a PendingAnalysis from storage */
  async function consume(pending: PendingAnalysis) {
    if (didRun.current) return;
    didRun.current = true;

    // Clear storage so reopening doesn't re-run stale data
    chrome.storage.session.remove("pendingAnalysis");

    if (pending.error) {
      setState({ status: "error", message: pending.error });
      return;
    }

    if (!pending.content) {
      setState({
        status: "error",
        message: "Content could not be captured. Try downloading the file and using the main app.",
      });
      return;
    }

    setState({ status: "loading" });
    try {
      const result = await detectContent({
        type:     pending.type,
        content:  pending.content,
        filename: pending.filename,
      });
      setState({ status: "done", result });
    } catch (err) {
      setState({
        status: "error",
        message: err instanceof Error ? err.message : "Detection failed. Please try again.",
      });
    }
  }

  function retry() {
    didRun.current = false;
    setState({ status: "waiting" });
    startListening();
  }

  return (
    <>
      <Head>
        <title>AI Disprover</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <div className="flex flex-col bg-ink-900 noise-bg" style={{ width: 420, minHeight: 200 }}>

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/[0.06]">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded flex items-center justify-center bg-acid/10 border border-acid/30">
              <span className="font-mono text-acid text-[9px] font-bold">AI</span>
            </div>
            <span className="font-display text-xs font-semibold text-white tracking-tight">
              AI Disprover
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full transition-colors ${
              state.status === "waiting" ? "bg-ink-500 animate-pulse" :
              state.status === "loading" ? "bg-signal-amber animate-pulse" :
              state.status === "done"    ? "bg-signal-green" :
              "bg-signal-red"
            }`} />
            <span className="font-mono text-[9px] text-ink-500 uppercase tracking-widest">
              {state.status === "waiting" ? "Capturing…" :
               state.status === "loading" ? "Analyzing…" :
               state.status === "done"    ? "Complete"   : "Error"}
            </span>
          </div>
        </div>

        {/* Main */}
        <div className="p-3">
          {(state.status === "waiting" || state.status === "loading") && (
            <ResultCard result={null} isLoading={true} />
          )}

          {state.status === "done" && (
            <ResultCard result={state.result} isLoading={false} />
          )}

          {state.status === "error" && (
            <div className="flex flex-col items-center gap-3 py-8 px-4 text-center">
              <div className="w-10 h-10 rounded-full border border-signal-red/30 bg-signal-red/[0.07]
                flex items-center justify-center text-lg">⚠</div>
              <div>
                <p className="font-display text-sm font-semibold text-ink-200">Could not analyze</p>
                <p className="font-sans text-xs text-ink-500 mt-1 max-w-[320px] leading-relaxed">
                  {state.message}
                </p>
              </div>
              <button
                onClick={retry}
                className="px-4 py-2 rounded-lg bg-acid/10 border border-acid/30
                  text-acid font-mono text-[11px] uppercase tracking-wider
                  hover:bg-acid/20 transition-colors"
              >
                Retry
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2 border-t border-white/[0.04] flex items-center justify-between mt-auto">
          <span className="font-mono text-[9px] text-ink-700 uppercase tracking-widest">
            AI Disprover v1.0
          </span>
          <button
            onClick={() => chrome?.runtime?.openOptionsPage?.()}
            className="font-mono text-[9px] text-ink-600 hover:text-acid transition-colors uppercase tracking-widest"
          >
            Settings
          </button>
        </div>
      </div>
    </>
  );
}
