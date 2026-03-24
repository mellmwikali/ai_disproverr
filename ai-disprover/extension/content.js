// Listen for messages from background

console.log("[AiDisprover] content script loaded");
console.log("[AiDisprover] captureVideoFrame triggered");
console.log("Video element:", video);
console.log("Dimensions:", video?.videoWidth, video?.videoHeight);

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === "captureVideoFrame") {
    const video = document.querySelector("video.html5-main-video"); // target main player
    if (video) {
      // Check if the video has loaded current data
      if (video.readyState >= 2) {
        // HAVE_CURRENT_DATA
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(video, 0, 0);
        const dataURL = canvas.toDataURL("image/png");
        sendResponse({ frame: dataURL });
      } else {
        console.warn("[AiDisprover] Video not ready yet");
        sendResponse({ error: "Video not ready" });
      }
    } else {
      sendResponse({ error: "No video element found" });
    }
  }
  return true; // keep channel open for async response
});
