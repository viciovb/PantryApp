# 🥫 Pantry Hub

A smart, self-hosted web application for managing your household pantry, tailored specifically for the **UK market**. Built with Node.js, TypeScript, Express, embedded SQLite, and React (Vite + Tailwind CSS).

---

## ✨ Key Features

- **📱 Camera Barcode Scanning (UK Market):**
  - Instant mobile or desktop camera scanning via `@zxing/library` (supports EAN-13, UPC, Code-128).
  - Manual barcode entry fallback for physical barcode guns or devices without camera access.
- **🇬🇧 Open Food Facts UK Integration:**
  - Automatic product lookup from the Open Food Facts UK database (Tesco, Sainsbury's, Asda, Morrisons, M&S, etc.).
  - Extracts brand, product name, categories, image thumbnail, and suggested pack size.
  - Seamless manual fallback if a barcode is not listed.
- **⚖️ Quantities & Custom Units:**
  - Support for custom units of measure: `pcs`, `packs`, `cans`, `bottles`, `boxes`, `bags`, `g`, `kg`, `ml`, `l`, etc.
  - Quick quantity increment/decrement (`+1` / `-1`) directly from inventory cards.
- **⏰ Expiry Date & Low Stock Alerts:**
  - Highlighted dashboard sections for items expiring within **2 days** (or already overdue).
  - Per-item minimum stock threshold with a configurable global default fallback.
  - Quick shortcut buttons for expiry date setting (`+3 Days`, `+1 Week`, `+1 Month`, `+6 Months`).
- **🍳 AI-Driven Recipe Ideas ("What to Cook"):**
  - Selects 3-4 (or more) ingredients from your current pantry, prioritizing items expiring soon to eliminate food waste.
  - "Shuffle Combination" button to explore different culinary pairings.
  - Generates 5 tailored UK recipes powered by **Google Gemini AI** (or built-in curated UK culinary templates).
  - Direct links to **BBC Good Food** for step-by-step instructions.
- **💾 Full Backup & Restore:**
  - One-click JSON backup export (`pantry-backup-YYYY-MM-DD.json`).
  - Restore functionality with preview and choice between "Replace Entire Pantry" or "Merge with Existing".
- **🌐 Home Lab & Tailscale Ready:**
  - Single-port architecture (port `3000`).
  - Embedded zero-config SQLite database (`node:sqlite`).
  - Ready-to-deploy `Dockerfile` and `docker-compose.yml` for your VM.

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- Node.js 22+ (tested on Node 22 and 26)
- npm

### Installation & Run

```bash
# 1. Install dependencies
npm install

# 2. Start server and client concurrently
npm run dev
```

- Web UI: `http://localhost:5173` (with API proxy to `:3000`)
- Backend API: `http://localhost:3000`

---

## 🛠️ Production Build & Run

```bash
# Build client and server
npm run build

# Start production server
npm start
```

Access the unified application at `http://localhost:3000`.

---

## 🐳 Home Lab & Tailscale Deployment (Docker)

Deploying on a virtual machine in your home lab accessible anywhere via Tailscale:

```bash
# Clone or copy project to your VM
cd pantry-app

# Start container with persistent SQLite volume
docker compose up -d
```

### Accessing via Tailscale:
Open the browser on your smartphone or computer and navigate to:
```
http://<YOUR-TAILSCALE-IP>:3000
```
> **Note on Camera Permissions:** Modern mobile browsers require either `localhost` or a secure context (`HTTPS` or private Tailscale domain) to grant camera access for the barcode scanner. If your camera is blocked over plain HTTP, you can use Tailscale's built-in `tailscale cert` or reverse proxy with Caddy/Nginx, or use the instant manual barcode input field.

---

## 🧪 Running Tests

Pantry Hub includes unit, API integration, and frontend component tests:

```bash
npm test
```

---

## ⚙️ Configuration

In the **Settings** view of the web app, you can configure:
1. **Default Low Stock Threshold:** Global minimum quantity before triggering alerts (default: `1`).
2. **Google Gemini API Key:** Optional free key from [Google AI Studio](https://aistudio.google.com/app/apikey) for personalized AI recipe generation.
