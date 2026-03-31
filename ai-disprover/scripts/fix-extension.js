/**
 * scripts/fix-extension.js
 *
 * Post-build script for the AI Disprover Chrome extension.
 *
 * The Problem:
 *   Next.js (distDir: "extension/popup", assetPrefix: "./") writes HTML files
 *   with asset paths like:
 *     ./_next/static/chunks/main.js
 *
 *   The popup page lives at:
 *     extension/popup/popup/index.html        ← pages/popup.tsx
 *
 *   The _next folder lives at:
 *     extension/popup/_next/
 *
 *   When the HTML is loaded inside an iframe on an external page (Google,
 *   YouTube, etc.), "./" resolves relative to the IFRAME's src URL:
 *     chrome-extension://ID/popup/popup/
 *   So "./_next/" correctly becomes:
 *     chrome-extension://ID/popup/popup/_next/   ← DOES NOT EXIST
 *
 *   But _next is actually at:
 *     chrome-extension://ID/popup/_next/         ← one level up
 *
 * The Fix:
 *   Statically rewrite "./_next/" → "../_next/" in popup/popup/index.html
 *   so the relative path points one level up to where _next actually lives.
 *
 *   This is a simple string replace — no runtime tricks needed.
 *
 * Run via: npm run build:ext
 */

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const PUBLIC = path.join(ROOT, "public");
const EXTENSION = path.join(ROOT, "extension");
const POPUP_DIR = path.join(EXTENSION, "popup");

// ── Verify build output ───────────────────────────────────────────────────────
if (!fs.existsSync(POPUP_DIR)) {
  console.error(
    `[fix-extension] ERROR: ${POPUP_DIR} not found. Run 'next build' first.`,
  );
  process.exit(1);
}

// ── Patch HTML files ──────────────────────────────────────────────────────────

function patchHtml(filePath, depth) {
  let html = fs.readFileSync(filePath, "utf8");
  const before = html;

  // Build the correct relative prefix based on how deep this HTML is
  // relative to the popup/ distDir root.
  // depth=1 → popup/index.html         → "./_next/" is correct (same level)
  // depth=2 → popup/popup/index.html   → "../_next/" (one level up)
  const upPrefix = "../".repeat(depth - 1);

  // Replace all occurrences of "./_next/" with the correct relative path
  html = html.replaceAll("./_next/", `./${upPrefix}_next/`);

  if (html !== before) {
    fs.writeFileSync(filePath, html, "utf8");
    console.log(
      `[fix-extension] Patched  ${path.relative(ROOT, filePath)}  (./_next/ → ./${upPrefix}_next/)`,
    );
  }
}

function walkAndPatch(dir, depth) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkAndPatch(full, depth + 1);
    } else if (entry.isFile() && entry.name.endsWith(".html")) {
      patchHtml(full, depth);
    }
  }
}

// Start at depth=1 (files directly in popup/ are at depth 1)
walkAndPatch(POPUP_DIR, 1);

// ── Copy static extension files into /extension root ─────────────────────────
const filesToCopy = ["background.js", "content.js", "manifest.json"];

for (const file of filesToCopy) {
  const src = path.join(PUBLIC, file);
  const dest = path.join(EXTENSION, file);
  if (!fs.existsSync(src)) {
    console.warn(
      `[fix-extension] WARNING: public/${file} not found — skipping`,
    );
    continue;
  }
  fs.copyFileSync(src, dest);
  console.log(`[fix-extension] Copied   public/${file}  →  extension/${file}`);
}

// ── Done ──────────────────────────────────────────────────────────────────────
console.log("\n[fix-extension] ✓ Build complete.\n");
console.log("  Load in Chrome:");
console.log(
  "    chrome://extensions → Developer mode → Load unpacked → select ./extension/\n",
);
console.log("  Usage:");
console.log(
  "    Right-click text / image / video on any page → Analyze with AI Disprover\n",
);
