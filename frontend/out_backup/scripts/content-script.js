"use strict";
(() => {
  // src/content/content-script.ts
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "CAPTURE_MEDIA") {
      handleCapture(message.srcUrl, message.mediaType).then(sendResponse);
      return true;
    }
  });
  async function handleCapture(srcUrl, mediaType) {
    try {
      switch (mediaType) {
        case "image":
          return await captureImage(srcUrl);
        case "video":
          return await captureVideo(srcUrl);
        default:
          return { success: false, error: `Unknown media type: ${mediaType}` };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Capture failed"
      };
    }
  }
  async function captureImage(srcUrl) {
    if (srcUrl.startsWith("data:")) {
      const match = srcUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        return { success: true, data: match[2], mimeType: match[1] };
      }
      return { success: false, error: "Invalid data URL format" };
    }
    const img = findImageElement(srcUrl);
    if (img) {
      return await imageElementToBase64(img);
    }
    if (srcUrl.startsWith("blob:") || srcUrl.startsWith("file:")) {
      try {
        const response = await fetch(srcUrl);
        const blob = await response.blob();
        const base64 = await blobToBase64(blob);
        return { success: true, data: base64, mimeType: blob.type || "image/jpeg" };
      } catch {
        return { success: false, error: "Failed to fetch blob/file URL. The resource may have been revoked." };
      }
    }
    try {
      const response = await fetch(srcUrl);
      const blob = await response.blob();
      const base64 = await blobToBase64(blob);
      return { success: true, data: base64, mimeType: blob.type || "image/jpeg" };
    } catch {
      return { success: false, error: "Failed to fetch image from URL" };
    }
  }
  async function captureVideo(srcUrl) {
    if (srcUrl.startsWith("blob:") || srcUrl.startsWith("file:")) {
      try {
        const response = await fetch(srcUrl);
        const blob = await response.blob();
        const base64 = await blobToBase64(blob);
        return { success: true, data: base64, mimeType: blob.type || "video/mp4" };
      } catch {
      }
    }
    const video = findVideoElement(srcUrl);
    if (video) {
      return await captureVideoFrame(video);
    }
    if (!srcUrl.startsWith("blob:") && !srcUrl.startsWith("file:")) {
      try {
        const response = await fetch(srcUrl);
        const blob = await response.blob();
        const base64 = await blobToBase64(blob);
        return { success: true, data: base64, mimeType: blob.type || "video/mp4" };
      } catch {
        return { success: false, error: "Failed to fetch video. Streamed/DRM-protected videos cannot be captured." };
      }
    }
    return { success: false, error: "Could not capture video. Streamed or DRM-protected videos cannot be analyzed." };
  }
  function findImageElement(srcUrl) {
    const images = document.querySelectorAll("img");
    for (const img of images) {
      if (img.src === srcUrl || img.getAttribute("src") === srcUrl) {
        return img;
      }
    }
    return null;
  }
  function findVideoElement(srcUrl) {
    const videos = document.querySelectorAll("video");
    for (const video of videos) {
      if (video.src === srcUrl || video.getAttribute("src") === srcUrl) {
        return video;
      }
      const sources = video.querySelectorAll("source");
      for (const source of sources) {
        if (source.src === srcUrl || source.getAttribute("src") === srcUrl) {
          return video;
        }
      }
    }
    return videos.length > 0 ? videos[0] : null;
  }
  async function imageElementToBase64(img) {
    if (!img.complete) {
      await new Promise((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Image failed to load"));
        if (!img.src) reject(new Error("Image has no src"));
      });
    }
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { success: false, error: "Failed to get canvas context" };
    ctx.drawImage(img, 0, 0);
    const mimeType = "image/png";
    const dataUrl = canvas.toDataURL(mimeType);
    const base64 = dataUrl.split(",")[1];
    if (!base64) return { success: false, error: "Failed to convert image to base64" };
    return { success: true, data: base64, mimeType };
  }
  async function captureVideoFrame(video) {
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || video.clientWidth || 640;
    canvas.height = video.videoHeight || video.clientHeight || 360;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { success: false, error: "Failed to get canvas context" };
    try {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const mimeType = "image/png";
      const dataUrl = canvas.toDataURL(mimeType);
      const base64 = dataUrl.split(",")[1];
      if (!base64 || base64 === "") {
        return { success: false, error: "Video frame is blank. The video may be DRM-protected or not yet playing." };
      }
      return {
        success: true,
        data: base64,
        mimeType
        // Signal to service worker that this is a frame, not a full video
      };
    } catch (e) {
      if (e instanceof DOMException && e.name === "InvalidStateError") {
        return { success: false, error: "Video is not playing or has no frames to capture." };
      }
      if (e instanceof DOMException && e.name === "SecurityError") {
        return { success: false, error: "Video cannot be accessed due to browser security restrictions (local/DRM/cross-origin)." };
      }
      return { success: false, error: "Failed to capture video frame." };
    }
  }
  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result;
        const base64 = result.split(",")[1];
        resolve(base64);
      };
      reader.onerror = () => reject(new Error("Failed to read blob"));
      reader.readAsDataURL(blob);
    });
  }
})();
