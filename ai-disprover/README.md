# AI Disprover — Frontend

> A browser extension popup UI for detecting AI-generated text, images, and video.  
> Built with **Next.js 14 · TypeScript · Tailwind CSS · Recharts**.

---

## Quick Start

```bash
# 1. Install dependencies
npm install


# 3. Start development server
npm run dev
# → http://localhost:3000

# 4. Build for production / extension
npm run build
# Static output lands in /extension — load this folder as an unpacked Chrome extension
```

---

## Project Structure

```
ai-disprover/
├── components/
│   ├── NavBar.tsx          # Top nav with Text/Image/Video tabs + admin shortcut
│   ├── InputPanel.tsx      # Drag-and-drop upload, text area, file selector
│   ├── ResultCard.tsx      # Detection results, confidence scores, previews
│   ├── AnalyticsPanel.tsx  # Accuracy charts and recent scan history
│   └── AdminPanel.tsx      # Model toggles, sensitivity/threshold sliders
├── pages/
│   ├── _app.tsx            # Next.js App wrapper
│   ├── _document.tsx       # Custom HTML head (Google Fonts)
│   └── index.tsx           # Main page — orchestrates all components
├── styles/
│   └── globals.css         # Tailwind base + custom CSS vars, animations, utilities
├── utils/
│   ├── api.ts              # API integration layer (detectContent, fetchAnalytics)
│   └── helpers.ts          # Shared utilities (fileToBase64, formatFileSize, etc.)
├── public/
│   └── manifest.json       # Chrome extension manifest v3
├── .env.example            # Environment variable template
├── next.config.js          # Next.js config (static export for extension)
├── tailwind.config.ts      # Tailwind theme (colors, fonts, animations)
└── tsconfig.json           # TypeScript config
```

---

## Components

### `NavBar`

Top navigation bar with tab buttons for **Text**, **Image**, and **Video** detection modes, a live status indicator, and an admin settings shortcut.

**Props:**
| Prop | Type | Description |
|------|------|-------------|
| `activeTab` | `ContentType` | Currently selected mode |
| `onTabChange` | `(tab) => void` | Called when user switches tab |

---

### `InputPanel`

Context-aware input component that renders either a **textarea** (text mode) or a **drag-and-drop file zone** (image/video mode).

**Features:**

- Drag-and-drop with visual feedback
- Live file preview (image viewer, video player)
- File type and size validation (max 50 MB)
- Character counter for text input
- Reset button clears all state

**Props:**
| Prop | Type | Description |
|------|------|-------------|
| `type` | `ContentType` | `"text" \| "image" \| "video"` |
| `onSubmit` | `(content, filename?) => void` | Called with base64 or raw text |
| `isLoading` | `boolean` | Disables input during API call |
| `onReset` | `() => void` | Called when reset is triggered |
| `hasResult` | `boolean` | Controls reset button visibility |

---

### `ResultCard`

Displays detection results with three states:

1. **Placeholder** — shown before any scan
2. **Loading skeleton** — animated during API call
3. **Result** — verdict badge, circular gauge, confidence bars per model label

**Props:**
| Prop | Type | Description |
|------|------|-------------|
| `result` | `DetectionResult \| null` | Detection result or null |
| `isLoading` | `boolean` | Shows skeleton when true |

**Verdict levels:** `ai_generated · likely_ai · uncertain · likely_human · human`

---

### `AnalyticsPanel`

Dashboard with:

- **Detection accuracy** per content type (animated progress bars)
- **Recent scans bar chart** (color-coded by AI score via Recharts)
- **Summary stat cards** (total scans per type)

Fetches from `fetchAnalytics()` — falls back to mock data if API is unavailable.

---

### `AdminPanel`

Settings overlay with:

- **Content type** toggles (locked to server-side in this build)
- **Active model** toggles (NeuralBERT, VisionViT, TemporalCNN, SpectralNet, Ensemble v2)
- **Sensitivity slider** (0–100%)
- **Verdict threshold slider** (30–95%)
- **API config** info row
- Save / Cancel actions

**Props:**
| Prop | Type | Description |
|------|------|-------------|
| `params` | `ModelParams` | Current model parameters |
| `onChange` | `(params) => void` | Called on save |
| `onClose` | `() => void` | Closes the overlay |

---

## API Integration (`utils/api.ts`)

### `detectContent(req: DetectionRequest): Promise<DetectionResult>`

Sends a detection request to `NEXT_PUBLIC_API_URL/detect`.  
**Falls back to mock data** if the API is unreachable — the UI always works.

```ts
const result = await detectContent({
  type: "text",
  content: "Some text to analyze...",
  modelParams: {
    sensitivity: 0.7,
    enabledModels: ["ensemble"],
    threshold: 0.65,
  },
});
```

### `fetchAnalytics(): Promise<AnalyticsData>`

Fetches accuracy stats and recent scan history from `/analytics`.  
Falls back to realistic mock data.

### Replacing Mock Data with a Real API

1. Set `NEXT_PUBLIC_API_URL` in `.env.local`
2. Ensure your API returns the `DetectionResult` shape (see `utils/api.ts`)
3. The `detectContent` function will automatically prefer the real API

---

## Browser Extension Setup

```bash
# Build static output
npm run build
# Files are exported to /out

# Load in Chrome:
# 1. chrome://extensions → Enable "Developer mode"
# 2. Click "Load unpacked" → select the /extension directory
# 3. Click the extension icon in the toolbar
```

The popup renders at 480px wide — optimized for standard extension popup dimensions.

---

## Environment Variables

| Variable              | Default                          | Description          |
| --------------------- | -------------------------------- | -------------------- |
| `NEXT_PUBLIC_API_URL` | `https://api.aidisprover.dev/v1` | Backend API base URL |

---

## Design System

| Token          | Value               | Usage                               |
| -------------- | ------------------- | ----------------------------------- |
| `acid`         | `#b8ff47`           | Primary accent, CTAs, active states |
| `ink-*`        | `#0a0a0f → #f0f0f8` | Background to foreground scale      |
| `signal-red`   | `#ff3b5c`           | AI-generated verdict                |
| `signal-amber` | `#ffb340`           | Likely AI verdict                   |
| `signal-green` | `#34d399`           | Human verdict                       |
| Font: display  | Space Grotesk       | Headings, labels                    |
| Font: body     | DM Sans             | Body copy                           |
| Font: mono     | DM Mono             | Data, tags, scores                  |

---

## License

MIT — © 2026 AI Disprover
