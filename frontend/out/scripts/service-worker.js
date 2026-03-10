// lib/config.ts
var config = {
  api: {
    text: "http://localhost:8000/api_text/detect-text/",
    image: "http://localhost:8000/api_image/classify-image/",
    video: "http://localhost:8000/api_video/classify-video/"
  },
  maxFileSize: {
    text: 10 * 1024 * 1024,
    image: 20 * 1024 * 1024,
    video: 100 * 1024 * 1024
  }
};
var config_default = config;

// lib/api.ts
async function analyzeText(text) {
  try {
    const blob = new Blob([text], { type: "text/plain" });
    const file = new File([blob], "selected-text.txt", { type: "text/plain" });
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch(config_default.api.text, {
      method: "POST",
      body: formData
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Analysis failed");
    }
    return data;
  } catch (error) {
    console.error("Text analysis error:", error);
    throw error;
  }
}
async function analyzeImage(imageUrl) {
  try {
    const imageResponse = await fetch(imageUrl);
    const blob = await imageResponse.blob();
    const filename = imageUrl.split("/").pop() || "image.jpg";
    const file = new File([blob], filename, { type: blob.type });
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch(config_default.api.image, {
      method: "POST",
      body: formData
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Analysis failed");
    }
    return data;
  } catch (error) {
    console.error("Image analysis error:", error);
    throw error;
  }
}
async function analyzeVideo(videoUrl) {
  try {
    const videoResponse = await fetch(videoUrl);
    const blob = await videoResponse.blob();
    const filename = videoUrl.split("/").pop() || "video.mp4";
    const file = new File([blob], filename, { type: blob.type });
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch(config_default.api.video, {
      method: "POST",
      body: formData
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Analysis failed");
    }
    return data;
  } catch (error) {
    console.error("Video analysis error:", error);
    throw error;
  }
}
async function analyzeImageBase64(base64Data, mimeType, filename = "captured-image.png") {
  try {
    const binaryString = atob(base64Data);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mimeType });
    const file = new File([blob], filename, { type: mimeType });
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch(config_default.api.image, {
      method: "POST",
      body: formData
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Analysis failed");
    }
    return data;
  } catch (error) {
    console.error("Image base64 analysis error:", error);
    throw error;
  }
}
async function analyzeVideoBase64(base64Data, mimeType, filename = "captured-video.mp4") {
  try {
    const binaryString = atob(base64Data);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mimeType });
    const file = new File([blob], filename, { type: mimeType });
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch(config_default.api.video, {
      method: "POST",
      body: formData
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Analysis failed");
    }
    return data;
  } catch (error) {
    console.error("Video base64 analysis error:", error);
    throw error;
  }
}

// src/background/service-worker.ts
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "analyze-text",
    title: "Analyze selected text for AI",
    contexts: ["selection"]
  });
  chrome.contextMenus.create({
    id: "analyze-media",
    title: "Check if AI-generated",
    contexts: ["image", "video"]
  });
  console.log("AI Detector Extension: Context menus created");
});
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  console.log("Context menu clicked:", info.menuItemId, "| srcUrl:", info.srcUrl);
  try {
    let result;
    let mediaType = "";
    switch (info.menuItemId) {
      // Text
      case "analyze-text":
        if (info.selectionText) {
          setBadge("...", "#3B82F6");
          result = await analyzeText(info.selectionText);
          mediaType = "text";
        }
        break;
      // image/video
      case "analyze-media":
        if (!info.srcUrl || !tab?.id) break;
        setBadge("...", "#3B82F6");
        const isVideoUrl = /\.(mp4|webm|mov|avi|mpeg|ogg|ogv)(\?.*)?$/i.test(info.srcUrl);
        if (isDirectUrl(info.srcUrl)) {
          if (isVideoUrl) {
            result = await analyzeVideo(info.srcUrl);
            mediaType = "video";
          } else {
            result = await analyzeImage(info.srcUrl);
            mediaType = "image";
          }
        } else {
          const captured = await requestContentScriptCapture(tab.id, info.srcUrl, isVideoUrl ? "video" : "image");
          if (!captured.success) {
            showNotification("Capture Failed", captured.error || "Could not capture media");
            setBadge("|", "#EF4444");
            return;
          }
          if (captured.mimeType?.startsWith("image/")) {
            result = await analyzeImageBase64(
              captured.data,
              captured.mimeType,
              isVideoUrl ? "video-frame.png" : "captured-image.png"
            );
            mediaType = isVideoUrl ? "video (frame)" : " image";
          } else if (isVideoUrl) {
            result = await analyzeVideoBase64(
              captured.data,
              captured.mimeType || "video/mp4",
              "captured-video.mp4"
            );
            mediaType = "video";
          } else {
            result = await analyzeImageBase64(
              captured.data,
              captured.mimeType || "image/png",
              "captured-image.png"
            );
            mediaType = "image";
          }
        }
        break;
    }
    if (result) {
      const isAI = result.predicted_label === "AI Generated" || result.prediction === "AI Generated" || result.prediction === "Fake";
      setBadge(isAI ? "AI" : "OK", isAI ? "#EF4444" : "#10B981");
      const titles = {
        "text": "Text Analysis Complete",
        "image": "Image Analysis Complete",
        "video": "Video Analysis Complete",
        "video (frame)": "Video Analysis Complete (frame)"
      };
      showNotification(
        titles[mediaType] || "Analysis Complete",
        `Result: ${result.predicted_label || result.prediction}
Confidence: ${(result.confidence * 100).toFixed(1)}%`
      );
      setTimeout(() => setBadge("", "#000000"), 5e3);
    }
  } catch (error) {
    console.error("Analysis failed:", error);
    setBadge("!", "#EF4444");
    showNotification(
      "Analysis Failed",
      error instanceof Error ? error.message : "Unknown error occurred"
    );
    setTimeout(() => setBadge("", "#000000"), 5e3);
  }
});
function isDirectUrl(url) {
  return url.startsWith("http://") || url.startsWith("https://");
}
function requestContentScriptCapture(tabId, srcUrl, mediaType) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(
      tabId,
      { type: "CAPTURE_MEDIA", srcUrl, mediaType },
      (response) => {
        if (chrome.runtime.lastError || !response) {
          resolve({
            success: false,
            error: "Content Script not available on this page. Try refreshing."
          });
          return;
        }
        resolve(response);
      }
    );
  });
}
function setBadge(text, color) {
  chrome.action.setBadgeText({ text });
  chrome.action.setBadgeBackgroundColor({ color });
}
function showNotification(title, message) {
  chrome.notifications.create({
    type: "basic",
    iconUrl: chrome.runtime.getURL("icons/icon-48.png"),
    title,
    message
  });
}
chrome.action.onClicked.addListener(() => {
  chrome.action.setBadgeText({ text: "" });
});
