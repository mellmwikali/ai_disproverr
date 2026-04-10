// pages/popup.tsx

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

const CAPTURE_TIMEOUT_MS = 30_000;

export default function Popup() {
  const [state, setState] = useState<PopupState>({ status: "waiting" });
  const didRun = useRef(false);

  useEffect(() => {
    startListening();
  }, []);

  function startListening() {
    if (typeof chrome === "undefined" || !chrome.storage?.session) {
      setState({ status: "error", message: "Extension storage unavailable." });
      return;
    }

    chrome.storage.session.get("pendingAnalysis", (stored) => {
      const pending = stored.pendingAnalysis as PendingAnalysis | undefined;
      if (pending) {
        consume(pending);
        return;
      }

      const timer = setTimeout(() => {
        chrome.storage.onChanged.removeListener(listener);
        if (!didRun.current) {
          setState({ status: "error", message: "Nothing to analyze." });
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

  async function consume(pending: PendingAnalysis) {
    if (didRun.current) return;
    didRun.current = true;

    chrome.storage.session.remove("pendingAnalysis");

    if (pending.error) {
      setState({ status: "error", message: pending.error });
      return;
    }

    if (!pending.content) {
      setState({ status: "error", message: "Content could not be captured." });
      return;
    }

    setState({ status: "loading" });
    try {
      const result = await detectContent({
        type: pending.type,
        content: pending.content,
        filename: pending.filename,
      });
      setState({ status: "done", result });
    } catch (err) {
      setState({
        status: "error",
        message: err instanceof Error ? err.message : "Detection failed.",
      });
    }
  }

  const isLoading = state.status === "waiting" || state.status === "loading";
  const result = state.status === "done" ? state.result : null;

  return (
    <>
      <Head>
        <title>AI Disprover</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <ResultCard result={result} isLoading={isLoading} />
    </>
  );
}