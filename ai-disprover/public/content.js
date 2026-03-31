/**
 * content.js — AI Disprover content script
 *
 * Minimal content script. The heavy lifting (video/image capture) is done
 * via scripting.executeScript injections from the background worker.
 *
 * This file exists so the manifest content_scripts entry is satisfied and
 * future page-context messaging can be added here.
 */

// No-op — all capture logic is injected on-demand by background.js
