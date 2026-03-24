chrome.runtime.onInstalled.addListener(() => {
  // Register context menu items
  chrome.contextMenus.create({
    id: "disproveImage",
    title: "Disprove AI Content (Image)",
    contexts: ["image"],
  });

  chrome.contextMenus.create({
    id: "disproveText",
    title: "Disprove AI Content (Text)",
    contexts: ["selection"],
  });

  chrome.contextMenus.create({
    id: "disproveVideo",
    title: "Disprove AI Content (Video)",
    contexts: ["video", "page"], // broadened
  });
});

// Helper: convert dataURL or fetch URL to Blob
async function urlToBlob(url, mime) {
  const res = await fetch(url);
  const blob = await res.blob();
  return new File([blob], `input.${mime.split("/")[1]}`, { type: mime });
}

function dataURLToBlob(dataURL, mime) {
  const base64 = dataURL.split(",")[1];
  const byteString = atob(base64);
  const ab = new ArrayBuffer(byteString.length);
  const ia = new Uint8Array(ab);
  for (let i = 0; i < byteString.length; i++) {
    ia[i] = byteString.charCodeAt(i);
  }
  return new Blob([ab], { type: mime });
}

async function analyzeContent(payload) {
  try {
    let response;

    if (payload.type === "text") {
      const blob = new Blob([payload.text ?? ""], { type: "text/plain" });
      const formData = new FormData();
      formData.append("file", blob, "input.txt");
      response = await fetch("http://127.0.0.1:8000/api_text/detect-text/", {
        method: "POST",
        body: formData,
      });
    } else if (payload.type === "image") {
      const file = await urlToBlob(payload.srcUrl, "image/png");
      const formData = new FormData();
      formData.append("file", file);
      response = await fetch(
        "http://127.0.0.1:8000/api_image/classify-image/",
        {
          method: "POST",
          body: formData,
        },
      );
    } else if (payload.type === "video") {
      const tabId = payload.tabId;
      console.log("[AiDisprover] Sending message to tab:", tabId);

      chrome.tabs.sendMessage(
        tabId,
        { action: "captureVideoFrame" },
        (response) => {
          if (chrome.runtime.lastError) {
            console.error("Message failed:", chrome.runtime.lastError.message);
            return;
          }
          console.log("[AiDisprover] Response from tab:", response);

          if (response?.frame) {
            const blob = dataURLToBlob(response.frame, "image/png");
            const formData = new FormData();
            formData.append("file", blob, "frame.png");
            fetch("http://127.0.0.1:8000/api_video/classify-video/", {
              method: "POST",
              body: formData,
            })
              .then((res) => res.json())
              .then((data) => {
                // embed type so popup knows this is video
                chrome.storage.local.set({ analysisResult: null }, () => {
                  chrome.storage.local.set({
                    analysisResult: { ...data, type: payload.type },
                  });
                });
              })
              .catch((err) => console.error("API error:", err));
          } else {
            console.warn("No frame captured:", response?.error);
          }
        },
      );
      return;
    }

    if (response) {
      const data = await response.json();
      chrome.storage.local.set({ analysisResult: null }, () => {
        chrome.storage.local.set({
          analysisResult: { ...data, type: payload.type },
        });
      });
    }
  } catch (err) {
    console.warn("[AiDisprover] API unavailable — using mock result", err);
    chrome.storage.local.set({
      analysisResult: { mock: true, type: payload.type },
    });
  }
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  let payload = null;

  if (info.menuItemId === "disproveImage") {
    payload = { type: "image", srcUrl: info.srcUrl };
  }
  if (info.menuItemId === "disproveText") {
    payload = { type: "text", text: info.selectionText };
  }
  if (info.menuItemId === "disproveVideo") {
    payload = { type: "video", srcUrl: info.srcUrl, tabId: tab.id };
  }

  if (payload) {
    chrome.storage.local.set({ pendingContent: payload }, () => {
      analyzeContent(payload);
      chrome.action.openPopup();
    });
  }
});
