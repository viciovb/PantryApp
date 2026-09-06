# 🥫 Pantry Hub

A modern, smart, self-hosted web application for household pantry management, inventory tracking, grocery planning, and food waste reduction. Tailored for the **UK market** with full international English support, barcode scanning, AI-powered recipe generation, two-way Telegram bot integration, and Amazon Alexa voice support.

Built with **Node.js**, **TypeScript**, **Express**, embedded zero-config **SQLite** (`node:sqlite`), and **React 18** (**Vite** + **Tailwind CSS**).

---

## ✨ Key Features

### 📱 Camera Barcode Scanning & Open Food Facts UK
- **Live Camera Scanning:** Instant barcode scanning directly in the browser via `@zxing/library` (supports EAN-13, UPC, Code-128).
- **Open Food Facts UK Integration:** Automatic product information lookup tailored for UK supermarkets (Tesco, Sainsbury's, Asda, Morrisons, M&S, etc.).
- **Automatic Metadata:** Pulls product name, brand, category, thumbnail image, and suggested package sizes.
- **Manual Input Fallback:** Quick-entry barcode input field for external barcode scanners or cameras without HTTPS permission.

### 📍 Multi-Zone Storage Organization
- **Dedicated Storage Zones:** Group items into **Pantry 🚪**, **Fridge 🧊**, **Freezer ❄️**, and **Cellar 🍷**.
- **Quick Location Filtering:** Filter inventory and shopping lists by storage location with visual badges and item counts.
- **Smart Category Auto-Placement:** Automatically suggests the appropriate storage zone based on detected food categories (e.g. dairy & meat to Fridge, wine to Cellar).

### 🛒 Smart Shopping List & Auto-Restock
- **One-Click Restock Planning:** Tap **⚡️ Auto-Add Low Stock** to automatically scan your pantry for items below their low-stock threshold and populate your grocery list.
- **Interactive Checklist:** Mark off groceries as you shop with real-time state persistence.
- **Restock to Pantry:** One-click **Restock (🥫)** button adds bought groceries directly back into inventory with custom quantities and units.
- **Location-Based Grouping:** Filter shopping list items by storage destination to streamline your supermarket trip.

### 🤖 Interactive Telegram Bot (Two-Way Long Polling)
- **Bidirectional Bot Support:** No port forwarding, reverse proxy, or public IP needed—runs seamlessly via Telegram Long Polling even inside private home lab environments and Tailscale networks.
- **Interactive Grocery List (`/spesa`):** Sends your active shopping list with clickable inline buttons (`[ ] Item Name`). Tapping an item marks it as bought immediately and **syncs across both Telegram and the web app in real-time**.
- **Expiry Alerts & Status (`/scadenze`):** Instant summary of expired items and goods nearing their expiration date.
- **Pantry Summary (`/dispensa`):** Overview of total inventory and per-zone breakdown.
- **Voice / Text Quick Add (`/aggiungi <name>`):** Add items to the shopping list directly from your Telegram chat.
- **Automated Expiry Scheduler:** Scheduled background task that sends daily proactive Telegram alerts for items expiring within your configured timeframe.

### 🗣️ Alexa Voice Assistant Integration (Amazon Echo)
- **Hands-Free Grocery Adding:** Add groceries to your shopping list by speaking to any Amazon Echo device (*"Alexa, tell Pantry to add milk"* or *"Alexa, aggiungi il caffè alla spesa"*).
- **Smart Auto-Categorization:** Built-in intelligent keyword parser assigns the appropriate food category (Produce, Dairy, Bakery, Pantry Staples, etc.) and suggested storage zone.
- **Secure Webhook Endpoint:** Authenticated via customizable `x-api-key` header with single-click key regeneration.
- **Turnkey Setup Package:** Settings page includes ready-to-copy **Interaction Model (JSON)** and **Lambda Code (`index.js`)** pre-filled with your endpoint URL and API key.

### 📉 Food Waste & Impact Tracker
- **Smart Outcome Logging:** When an item is reduced to zero quantity or removed, a prompt lets you record whether the item was **Consumed** or **Wasted**, along with the reason (e.g., *Expired*, *Spoiled / Moldy*, *Leftovers forgotten*).
- **Interactive Impact Dashboard:** Real-time metrics calculating your **Food Saved Rate %**, total items consumed vs. wasted, and top waste causes.
- **Log Management (Edit & Delete):** Full capability to edit (✏️) quantity, units, outcome, and reason, or delete (🗑️) any recorded log with instant recalculation of historical statistics.

### 🍳 AI-Driven Recipe Ideas ("What to Cook")
- **Zero-Waste Prioritization:** Intelligently selects ingredients from your pantry, prioritizing products nearing expiration.
- **AI Inspiration:** Powered by **Google Gemini AI** (with curated UK fallback templates) to suggest 5 creative, practical recipes tailored to your available ingredients.
- **BBC Good Food Integration:** Direct links to authentic recipe tutorials and cooking methods.

### 🌓 Dark / Light Mode & Theme System
- **Seamless Theme Switching:** Toggle between Light and Dark themes anytime from the navigation header.
- **Persistent Preference:** Automatically saves your preference in `localStorage` and respects system-level dark mode defaults.

### 📲 Mobile PWA & Offline App Shell
- **Installable Web App:** Add to your home screen on iOS and Android with custom app icon, theme color, and standalone display mode.
- **Offline Shell:** Caches static assets via Service Worker for snappy, reliable mobile loading.

### 💾 Backup & Restore
- **One-Click JSON Export:** Download a complete JSON snapshot of your pantry, shopping list, settings, and waste history (`pantry-backup-YYYY-MM-DD.json`).
- **Flexible Restore:** Upload previous backups with options to either **Replace Entire Pantry** or **Merge with Existing**.

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- **Node.js 22+** (tested on Node 22 and Node 26)
- **npm**

### Installation & Run

```bash
# 1. Clone repository
git clone https://github.com/viciovb/PantryApp.git
cd PantryApp

# 2. Install dependencies
npm install

# 3. Start server and client concurrently
npm run dev
```

- **Frontend UI:** `http://localhost:5173` (Vite dev server with API proxy)
- **Backend API:** `http://localhost:3000`

---

## 🛠️ Production Build & Run

```bash
# Compile server TypeScript and client Vite assets
npm run build

# Start production server
npm start
```

Access the application at `http://localhost:3000`.

---

## 🐳 Home Lab & Tailscale Deployment (Docker)

Deploy on your home lab server or virtual machine accessible securely from anywhere via **Tailscale**:

```bash
# Launch container with persistent SQLite volume
docker compose up -d
```

### Accessing via Tailscale:
Navigate to your server's Tailscale address in any browser:
```
http://<YOUR-TAILSCALE-IP>:3000
```

> **Camera Note:** Modern browsers require either `localhost` or a secure HTTPS context to activate web cameras. For remote camera barcode scanning, run `tailscale funnel --bg 3000` or serve behind a Caddy/Nginx reverse proxy with SSL. You can also use the instant manual barcode input field on any connection.

---

## 💬 Bot & Assistant Integrations

### 1. Telegram Bot Setup
1. Open Telegram, search for `@BotFather`, send `/newbot`, and copy your bot API Token.
2. Message `@userinfobot` to retrieve your numeric user ID (**Chat ID**).
3. In Pantry Hub, navigate to **Settings > Telegram Expiry Alerts**, enter your credentials, and enable the bot.
4. Test with **Send Test Message** or interact directly in Telegram using:
   - `/spesa` — View grocery list with interactive check-off buttons
   - `/scadenze` — Check expiring food items
   - `/dispensa` — Overview of pantry storage counts
   - `/aggiungi <item>` — Add product to your grocery list

### 2. Alexa Voice Skill Setup
1. Enable Tailscale Funnel on your server: `tailscale funnel --bg 3000`.
2. Go to [developer.amazon.com](https://developer.amazon.com/alexa/console/ask) and create a Skill named **Dispensa** (or **Pantry**) with **Alexa-hosted (Node.js)**.
3. In Pantry Hub **Settings > Alexa Voice Assistant**, copy the **Interaction Model (JSON)** into the *JSON Editor* and the **Lambda Code (`index.js`)** into *Code*.
4. Click **Deploy** and start adding groceries with your voice!

---

## ⚙️ Configuration

In the **Settings** view of the web app, you can configure:
- **Default Low Stock Threshold:** Global threshold quantity for low-stock warnings (default: `1`).
- **Google Gemini API Key:** Optional key from [Google AI Studio](https://aistudio.google.com/app/apikey) for live AI recipe suggestions.
- **Telegram Bot Token & Chat ID:** Credentials for real-time grocery management and automated expiry notifications.
- **Alexa API Key:** Security authentication token for incoming Amazon Echo voice webhook requests.

---

## 🧪 Testing

Pantry Hub includes comprehensive test suites covering server API routes, SQLite database layer, Telegram long polling, Alexa integration, and React client components:

```bash
# Run all Vitest suites
npm test
```
