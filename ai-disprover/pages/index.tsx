/**
 * pages/index.tsx
 * Main AI Disprover extension popup page.
 * Orchestrates: NavBar, InputPanel, ResultCard, AnalyticsPanel, AdminPanel.
 */

import React, { useState, useCallback } from "react";
import Head from "next/head";
import NavBar from "@/components/NavBar";
import InputPanel from "@/components/InputPanel";
import ResultCard from "@/components/ResultCard";
import AnalyticsPanel from "@/components/AnalyticsPanel";
import AdminPanel from "@/components/AdminPanel";
import { detectContent, type ContentType, type DetectionResult, type ModelParams } from "@/utils/api";
 import { normalizeBackendResponse } from "../utils/normalizers";

/** Available bottom tabs */
type BottomTab = "detect" | "analytics";

/** Default model params */
const DEFAULT_PARAMS: ModelParams = {
  sensitivity: 0.7,
  enabledModels: ["neural-bert", "vision-vit", "ensemble"],
  threshold: 0.65,
};

export default function Home() {
  /* ── State ── */
  const [activeType, setActiveType] = useState<ContentType>("text");
  const [bottomTab, setBottomTab] = useState<BottomTab>("detect");
  const [showAdmin, setShowAdmin] = useState(false);
  const [modelParams, setModelParams] = useState<ModelParams>(DEFAULT_PARAMS);

  const [result, setResult] = useState<DetectionResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  /* ── Wire up NavBar admin trigger ── */
  // We use a simple click delegation on document for the admin button inside NavBar
  const handleAdminClick = useCallback(() => setShowAdmin(true), []);

  /* ── Detection handler ── */
  const handleSubmit = useCallback(
    async (content: string, filename?: string, file?: File) => {
      setIsLoading(true);
      setResult(null);
      setErrorMsg(null);
      try {
        const res = await detectContent({
          type: activeType,
          content,
          filename,
          file,
          modelParams,
        });
        setResult(res);
        setBottomTab("detect"); // ensure results tab is visible
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Detection failed. Please try again.");
      } finally {
        setIsLoading(false);
      }
    },
    [activeType, modelParams]
  );

  const handleReset = useCallback(() => {
    setResult(null);
    setErrorMsg(null);
  }, []);

  const handleTabChange = (tab: ContentType) => {
    setActiveType(tab);
    handleReset();
  };

  /* ── Admin button click listener ── */
  React.useEffect(() => {
    const btn = document.getElementById("admin-tab-trigger");
    if (btn) btn.addEventListener("click", handleAdminClick);
    return () => btn?.removeEventListener("click", handleAdminClick);
  }, [handleAdminClick]);




React.useEffect(() => {
  if (typeof chrome !== "undefined" && chrome.storage) {
    chrome.storage.local.get(["analysisResult", "pendingContent"], (data: any) => {
      if (data.analysisResult) {
        const backendRes = data.analysisResult;

        // Prefer type from backendRes, then pendingContent, then fallback to "text"
        const normalized: DetectionResult = normalizeBackendResponse(
          backendRes,
          backendRes.type ?? (data.pendingContent?.type as ContentType) ?? "text"
        );

        setResult(normalized);
        setBottomTab("detect");

        // Clear storage after consuming
        chrome.storage.local.remove("analysisResult");
        chrome.storage.local.remove("pendingContent");
      } else if (data.pendingContent) {
        const { type, srcUrl, text } = data.pendingContent;
        setActiveType(type as ContentType);
        handleReset();
        handleSubmit(srcUrl || text);
        chrome.storage.local.remove("pendingContent");
      }
    });
  }
}, [handleSubmit, handleReset]);





  return (
    <>
      <Head>
        <title>AI Disprover</title>
        <meta name="description" content="Detect AI-generated text, images, and video" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
      </Head>

      {/* Root container — extension popup width */}
      <div className="noise-bg scanline-overlay relative flex flex-col bg-ink-900 w-[400px] h-[600px] min-h-screen"
        style={{ width: 400, margin: "0 auto", height: 600, minHeight:"100vh", }}>

        {/* ── Ambient background glow ── */}
        <div className="fixed inset-0 pointer-events-none overflow-hidden" style={{ zIndex: 0 }}>
          <div className="absolute -top-20 -left-20 w-64 h-64 rounded-full opacity-[0.04]"
            style={{ background: "radial-gradient(circle, #b8ff47 0%, transparent 70%)" }} />
          <div className="absolute -bottom-20 -right-20 w-64 h-64 rounded-full opacity-[0.03]"
            style={{ background: "radial-gradient(circle, #60a5fa 0%, transparent 70%)" }} />
        </div>

        {/* Admin panel overlay */}
        {showAdmin && (
          <div className="fixed inset-0 bg-ink-900/95 backdrop-blur-sm z-50 flex flex-col"
            style={{ maxWidth: 480, margin: "0 auto" }}>
            <AdminPanel
              params={modelParams}
              onChange={(p) => { setModelParams(p); }}
              onClose={() => setShowAdmin(false)}
            />
          </div>
        )}

        {/* ── Navigation bar ── */}
        <NavBar activeTab={activeType} onTabChange={handleTabChange} />

        {/* ── Bottom tab switcher ── */}
        <div className="relative z-10 flex border-b border-white/[0.04] px-4 pt-3">
          <BottomTabBtn
            label="Detect"
            active={bottomTab === "detect"}
            onClick={() => setBottomTab("detect")}
          />
          <BottomTabBtn
            label="Analytics"
            active={bottomTab === "analytics"}
            onClick={() => setBottomTab("analytics")}
          />
        </div>

        {/* ── Main content ── */}
        <main className="relative z-10 flex-1 overflow-y-auto">

          {bottomTab === "detect" && (
            <div className="flex flex-col gap-4 p-4">
              {/* Input */}
              <InputPanel
                type={activeType}
                onSubmit={handleSubmit}
                isLoading={isLoading}
                onReset={handleReset}
                hasResult={!!result}
              />

              {/* Global error */}
              {errorMsg && (
                <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg
                  border border-signal-red/30 bg-signal-red/[0.07] animate-fade-in">
                  <span className="text-signal-red text-sm mt-px">⚠</span>
                  <div className="flex-1">
                    <p className="font-sans text-xs text-signal-red/90">{errorMsg}</p>
                    <button
                      onClick={handleReset}
                      className="mt-1 font-mono text-[10px] text-signal-red/60
                        underline hover:text-signal-red transition-colors"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              {/* Results */}
              <ResultCard result={result} isLoading={isLoading} />
            </div>
          )}

          {bottomTab === "analytics" && <AnalyticsPanel />}
        </main>

        {/* ── Footer ── */}
        <footer className="relative z-10 border-t border-white/[0.04] px-5 py-2.5
          flex items-center justify-between">
          <span className="font-mono text-[9px] text-ink-700 uppercase tracking-widest">
            AI Disprover © 2026
          </span>
          <button
            onClick={() => setShowAdmin(true)}
            className="font-mono text-[9px] text-ink-600 hover:text-acid
              uppercase tracking-widest transition-colors"
          >
            ⚙ Settings
          </button>
        </footer>
      </div>
    </>
  );
}

/* ── Bottom tab button ── */
function BottomTabBtn({
  label, active, onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`relative px-4 pb-2.5 font-mono text-xs uppercase tracking-wider transition-colors
        ${active ? "text-acid" : "text-ink-500 hover:text-ink-300"}`}
    >
      {label}
      {active && (
        <span className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-acid rounded-t-sm" />
      )}
    </button>
  );
}
