/**
 * background.js — AI Disprover service worker
 *
 * Flow:
 *  1. Context menu click captures content → stores in chrome.storage.session
 *  2. Injects a floating iframe overlay directly into the current page
 *
 * Never opens a new tab or window.
 */

// ── Context menu setup ────────────────────────────────────────────────────────

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "analyze-selection",
      title: "🔍 Analyze selected text",
      contexts: ["selection"],
    });
    chrome.contextMenus.create({
      id: "analyze-image",
      title: "🔍 Analyze this image",
      contexts: ["image"],
    });
    chrome.contextMenus.create({
      id: "analyze-video",
      title: "🔍 Analyze this video",
      contexts: ["video"],
    });
  });
});

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Returns true if the extension cannot inject scripts into this URL */
function isRestrictedUrl(url) {
  if (!url) return true;
  return (
    url.startsWith("chrome://") ||
    url.startsWith("chrome-extension://") ||
    url.startsWith("edge://") ||
    url.startsWith("about:") ||
    url.startsWith("data:") ||
    url.startsWith("file://")
  );
}

async function storePending(payload) {
  await chrome.storage.session.set({ pendingAnalysis: payload });
}

async function runInPage(tabId, func, args = []) {
  await chrome.scripting.executeScript({
    target: { tabId },
    func,
    args,
  });
}

// ── Context menu click ────────────────────────────────────────────────────────

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab?.id) return;

  // Block injection on restricted pages.
  // info.pageUrl is available without the "tabs" permission.
  const pageUrl = info.pageUrl ?? tab.url ?? "";
  if (isRestrictedUrl(pageUrl)) {
    console.warn("[AI Disprover] Cannot inject on restricted page:", pageUrl);
    return;
  }

  const popupUrl = chrome.runtime.getURL("popup/popup/index.html");

  try {
    if (info.menuItemId === "analyze-selection") {
      const text = info.selectionText?.trim() ?? "";
      if (!text) return;
      await storePending({ type: "text", content: text });
      await runInPage(tab.id, injectOverlay, [popupUrl]);
    } else if (info.menuItemId === "analyze-image") {
      const srcUrl = info.srcUrl ?? "";
      if (!srcUrl) return;
      if (srcUrl.startsWith("data:")) {
        await storePending({
          type: "image",
          content: srcUrl,
          filename: "image",
        });
      } else {
        // Show overlay first, then fetch (popup listens via onChanged)
        await runInPage(tab.id, injectOverlay, [popupUrl]);
        runInPage(tab.id, fetchAndStoreImage, [srcUrl]); // no await — intentional
        return; // overlay already injected above
      }
      await runInPage(tab.id, injectOverlay, [popupUrl]);
    } else if (info.menuItemId === "analyze-video") {
      const srcUrl = info.srcUrl ?? "";
      // Show overlay FIRST so popup is already listening via storage.onChanged
      // before the (potentially slow) video fetch completes
      await runInPage(tab.id, injectOverlay, [popupUrl]);
      // Fetch and store in background — popup will react via onChanged listener
      runInPage(tab.id, captureVideoFromPage, [srcUrl]); // no await — intentional
    }
  } catch (err) {
    console.error("[AI Disprover] context menu handler error:", err);
  }
});

// ── Injected functions (run inside page context) ──────────────────────────────

/**
 * Injects a floating iframe overlay into the current page.
 * The iframe loads the extension popup page directly — no new tab opened.
 */
function injectOverlay(popupUrl) {
  const OVERLAY_ID = "ai-disprover-overlay";

  // Remove any existing overlay
  document.getElementById(OVERLAY_ID)?.remove();

  // ── Backdrop ──
  const backdrop = document.createElement("div");
  backdrop.id = OVERLAY_ID;
  Object.assign(backdrop.style, {
    position: "fixed",
    inset: "0",
    zIndex: "2147483647",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "rgba(0,0,0,0.6)",
    backdropFilter: "blur(6px)",
    WebkitBackdropFilter: "blur(6px)",
    fontFamily: "sans-serif",
  });

  // ── Card wrapper ──
  const card = document.createElement("div");
  Object.assign(card.style, {
    position: "relative",
    width: "460px",
    height: "600px",
    borderRadius: "14px",
    overflow: "hidden",
    boxShadow: "0 0 0 1px rgba(184,255,71,0.25), 0 32px 80px rgba(0,0,0,0.85)",
    background: "#0a0a0f",
    animation: "aidisprover-pop 0.2s cubic-bezier(0.34,1.56,0.64,1) forwards",
  });

  // ── Keyframe animation injected once ──
  if (!document.getElementById("ai-disprover-styles")) {
    const style = document.createElement("style");
    style.id = "ai-disprover-styles";
    style.textContent = `
      @keyframes aidisprover-pop {
        from { opacity: 0; transform: scale(0.92) translateY(10px); }
        to   { opacity: 1; transform: scale(1)    translateY(0);    }
      }
    `;
    document.head.appendChild(style);
  }

  // ── Close button ──
  const closeBtn = document.createElement("button");
  closeBtn.textContent = "✕";
  Object.assign(closeBtn.style, {
    position: "absolute",
    top: "10px",
    right: "10px",
    zIndex: "1",
    width: "26px",
    height: "26px",
    borderRadius: "50%",
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(255,255,255,0.07)",
    color: "#909090",
    cursor: "pointer",
    fontSize: "12px",
    lineHeight: "1",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    transition: "background 0.15s, color 0.15s",
  });
  closeBtn.onmouseenter = () => {
    closeBtn.style.background = "rgba(255,59,92,0.2)";
    closeBtn.style.color = "#ff3b5c";
  };
  closeBtn.onmouseleave = () => {
    closeBtn.style.background = "rgba(255,255,255,0.07)";
    closeBtn.style.color = "#909090";
  };

  const close = () => {
    backdrop.style.opacity = "0";
    backdrop.style.transition = "opacity 0.15s";
    setTimeout(() => backdrop.remove(), 150);
    document.removeEventListener("keydown", onKeyDown);
  };

  closeBtn.addEventListener("click", close);

  // ── iframe ──
  const iframe = document.createElement("iframe");
  iframe.src = popupUrl;
  iframe.allow = "autoplay";
  Object.assign(iframe.style, {
    width: "100%",
    height: "100%",
    border: "none",
    display: "block",
  });

  // ── Escape key handler ──
  const onKeyDown = (e) => {
    if (e.key === "Escape") close();
  };
  document.addEventListener("keydown", onKeyDown);

  // ── Click outside to close ──
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) close();
  });

  card.appendChild(closeBtn);
  card.appendChild(iframe);
  backdrop.appendChild(card);
  document.body.appendChild(backdrop);
}

async function fetchAndStoreImage(srcUrl) {
  try {
    const res = await fetch(srcUrl);
    const blob = await res.blob();
    const b64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    const filename = srcUrl.split("/").pop()?.split("?")[0] ?? "image";
    await chrome.storage.session.set({
      pendingAnalysis: { type: "image", content: b64, filename },
    });
  } catch (e) {
    await chrome.storage.session.set({
      pendingAnalysis: {
        type: "image",
        content: "",
        filename: "image",
        error: `Could not load image: ${e?.message ?? e}`,
      },
    });
  }
}

async function captureVideoFromPage(hintSrcUrl) {
  try {
    const videos = Array.from(document.querySelectorAll("video"));
    const video =
      videos.find((v) => v.src === hintSrcUrl || v.currentSrc === hintSrcUrl) ??
      videos[0];

    if (!video) {
      await chrome.storage.session.set({
        pendingAnalysis: {
          type: "video",
          content: "",
          filename: "video",
          error: "No video element found on this page.",
        },
      });
      return;
    }

    const src = video.currentSrc || video.src || hintSrcUrl;
    let b64;
    let filename;

    try {
      // Try fetching the full file first
      const res = await fetch(src);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();

      const mimeType = blob.type || "video/mp4";
      const allowed = [
        "video/mp4",
        "video/webm",
        "video/quicktime",
        "video/x-msvideo",
      ];

      if (!allowed.includes(mimeType))
        throw new Error(`Unsupported format "${mimeType}"`);

      b64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });

      filename = src.split("/").pop()?.split("?")[0] ?? "video.mp4";
    } catch (fetchErr) {
      // Fallback: snapshot current frame
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      b64 = canvas.toDataURL("image/png");
      filename = "frame.png";
    }

    await chrome.storage.session.set({
      pendingAnalysis: { type: "video", content: b64, filename },
    });
  } catch (e) {
    await chrome.storage.session.set({
      pendingAnalysis: {
        type: "video",
        content: "",
        filename: "video",
        error: `Could not capture video: ${e?.message ?? e}.`,
      },
    });
  }
}
