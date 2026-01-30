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

// src/background/service-worker.ts
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "analyze-text",
    title: "Analyze selected text for AI",
    contexts: ["selection"]
  });
  chrome.contextMenus.create({
    id: "analyze-image",
    title: "Check if image is AI-generated",
    contexts: ["image"]
  });
  chrome.contextMenus.create({
    id: "analyze-video",
    title: "Check if Video is AI-generated",
    contexts: ["video"]
  });
  console.log("AI Detector Extension: Context menus created");
});
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  console.log("Context menu clicked:", info.menuItemId);
  try {
    let result;
    switch (info.menuItemId) {
      case "analyze-text":
        if (info.selectionText) {
          chrome.action.setBadgeText({ text: "..." });
          chrome.action.setBadgeBackgroundColor({ color: "#3B82F6" });
          result = await analyzeText(info.selectionText);
          await chrome.storage.local.set({
            lastResult: result,
            lastType: "text",
            timestamp: Date.now()
          });
          const isAI = result.predicted_label === "ai_generated" || result.predicted_label === "ai" || result.predicted_label === "Fake";
          chrome.action.setBadgeText({ text: isAI ? "AI" : "OK" });
          chrome.action.setBadgeBackgroundColor({
            color: isAI ? "#EF4444" : "#10B981"
          });
          chrome.notifications.create({
            type: "basic",
            iconUrl: "icons/icon-48.png",
            title: "Text Analysis complete",
            message: `Result: ${result.predicted_label || result.prediction}
Confidence: ${(result.confidence * 100).toFixed(1)}%`
          });
        }
        break;
      case "analyze-image":
        if (info.srcUrl) {
          chrome.action.setBadgeText({ text: "..." });
          chrome.action.setBadgeBackgroundColor({ color: "#3B82F6" });
          result = await analyzeImage(info.srcUrl);
          await chrome.storage.local.set({
            lastResult: result,
            lastType: "image",
            timestamp: Date.now()
          });
          const isAIImage = result.predicted_label === "ai_generated" || result.predicted_label === "ai" || result.prediction === "Fake";
          chrome.action.setBadgeText({ text: isAIImage ? "AI" : "OK" });
          chrome.action.setBadgeBackgroundColor({ color: isAIImage ? "#EF4444" : "#10B981" });
          chrome.notifications.create({
            type: "basic",
            iconUrl: "icons/icon-48.png",
            title: "Image Analysis Complete",
            message: `Result: ${result.predicted_label || result.prediction}
Confidence: ${(result.confidence * 100).toFixed(1)}%`
          });
        }
        break;
      case "analyze-video":
        if (info.srcUrl) {
          chrome.action.setBadgeText({ text: "..." });
          chrome.action.setBadgeBackgroundColor({ color: "#3B82F^" });
          result = await analyzeVideo(info.srcUrl);
          await chrome.storage.local.set({
            lastResult: result,
            lastType: "video",
            timestamp: Date.now()
          });
          const isAIVideo = result.predicted_label === "ai_generated" || result.predicted_label == "ai" || result.prediction == "Fake";
          chrome.action.setBadgeText({ text: isAIVideo ? "AI" : "OK" });
          chrome.action.setBadgeBackgroundColor({ color: isAIVideo ? "#EF4444" : "#10B981" });
          chrome.notifications.create({
            type: "basic",
            iconUrl: "icons/icon-48.png",
            title: "Video Analysis Complete",
            message: `Result: ${result.prediction}
Confidence: ${(result.confidence * 100).toFixed(1)}`
          });
        }
        break;
    }
  } catch (error) {
    console.error("Analysis failed:", error);
    chrome.action.setBadgeText({ text: "!" });
    chrome.action.setBadgeBackgroundColor({ color: "#EF4444" });
    chrome.notifications.create({
      type: "basic",
      iconUrl: "icons/icon-48.png",
      title: "Analysis Failed",
      message: error instanceof Error ? error.message : "Unknown error occurred"
    });
  }
});
chrome.action.onClicked.addListener(() => {
  chrome.action.setBadgeText({ text: "" });
});
