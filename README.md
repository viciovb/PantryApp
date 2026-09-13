# 🥫 Pantry Hub

A modern, smart, self-hosted web application for household pantry management, inventory tracking, grocery planning, and food waste reduction. Tailored for the **UK market** with full international English support, multi-user accounts with role boundaries (**Admin** vs. **Member**), Two-Factor Authentication (**TOTP 2FA**), email password recovery, barcode scanning, AI-powered recipe generation, two-way Telegram bot integration, and Amazon Alexa voice support.

Built with **Node.js**, **TypeScript**, **Express**, embedded zero-config **SQLite** (`node:sqlite`), and **React 18** (**Vite** + **Tailwind CSS**).

---

## ✨ Key Features

### 🔐 Multi-User Authentication & Two-Factor Security (TOTP / 2FA)
- **Secure Password Authentication:** Passwords hashed with PBKDF2 and cryptographically unique per-user salts.
- **Two-Factor Authentication (TOTP):** Seamless 2FA setup with QR code generation (or secret key entry), fully compatible with Google Authenticator, Apple Passwords, 1Password, Bitwarden, etc.
- **Persistent Sessions:** Secure session cookies and tokens with instant sign-out capability from both the top navigation bar and settings view.
- **Email Password Recovery:** Forgot password flow issuing 30-minute time-limited magic reset links via SMTP, with automatic MFA challenge enforcement when 2FA is active.

### 👥 Role-Based Access Control (Admin vs. Member)
- **Administrator Role (`admin`):** Full control over system settings. Can manage and delete registered family accounts, configure AI keys (Google Gemini), set up external integrations (Telegram Bot, Alexa Voice Skill), configure SMTP email delivery, and perform full database backup and restore operations.
- **Family Member Role (`member`):** Full, unrestricted day-to-day access to all pantry features (Inventory, Storage Zones, Shopping List, Restock, Recipe Suggestions, Waste Tracking). The Settings view is strictly limited to low-stock threshold configuration, personal profile details, personal MFA setup, and signing out—keeping all sensitive API credentials and administrative tooling hidden and protected at both API and UI levels.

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

### 🤖 Interactive Telegram Bot & AI Voice Assistant (Gemini & OpenAI)
- **Voice Notes & Natural Language Assistant:** Speak or type naturally in Italian or English while cooking! Send voice messages or free-form text (e.g., *"Ho usato 100g di farina"*, *"Aggiungi 3 mozzarelle in frigo scadenza venerdì"*, *"Cosa c'è in frigo?"*).
- **Dual AI Engine Architecture:** Choose between **Google Gemini** (multimodal direct audio `.ogg` & text processing) or **OpenAI** (Whisper speech-to-text + GPT-4o structured JSON parsing), selectable in Settings.
- **Intelligent Unit Conversions:** Automatically handles mathematical operations across compatible units (e.g. subtracting *100g* from *0.5kg* leaves *0.4kg*; subtracting *250ml* from *1l* leaves *0.75l*).
- **Zero-Stock Auto-Removal & Restock Button:** When an item is depleted to 0, it is automatically removed from the pantry and the bot sends an interactive inline button (`[ 🛒 Aggiungi alla Spesa ]`) for immediate one-tap replenishment.
- **Bidirectional Bot Support:** No port forwarding, reverse proxy, or public IP needed—runs seamlessly via Telegram Long Polling even inside private home lab environments and Tailscale networks.
- **Interactive Grocery List (`/spesa`):** Sends your active shopping list with clickable inline buttons (`[ ] Item Name`). Tapping an item marks it as bought immediately and **syncs across both Telegram and the web app in real-time**.
- **Expiry Alerts & Status (`/scadenze`):** Instant summary of expired items and goods nearing their expiration date.
- **Pantry Summary (`/dispensa`):** Overview of total inventory and per-zone breakdown.
- **Quick Commands (`/aggiungi <name>`):** Add items directly to the shopping list.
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

### 📲 Mobile PWA & Responsive Shell
- **Installable Web App:** Add to your home screen on iOS and Android with custom Emerald Pantry icon, theme color, and standalone display mode.
- **Mobile-Optimized UX:** Scrollable modal dialogs with sticky action bars, compact mobile Add button, and responsive navigation.
- **Offline Shell & Cache Busting:** Caches static assets via Service Worker for snappy, reliable mobile loading with automatic version invalidation upon updates.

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

## 🛠️ Production Deployment & Process Management

### Option A: Running with PM2 (Recommended for Linux VMs & Home Servers)

If you are running Pantry Hub directly on your server or virtual machine:

```bash
# 1. Install PM2 globally (if not already installed)
npm install -g pm2

# 2. Compile server TypeScript and client Vite assets
npm run build

# 3. Start the application with PM2
pm2 start dist/server/index.js --name "pantry-hub"

# 4. Save the PM2 process list and configure startup on boot
pm2 save
pm2 startup

# Updating an existing instance:
git pull origin main
npm run build
pm2 restart all
```

### Option B: Running with Docker Compose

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

## ⚙️ Configuration & Management

In the **Settings** view of the web app (visible based on user role):
- **User Roles & Family Management:** Admins can invite new family members, assign roles (`admin` or `member`), and delete accounts.
- **Email & SMTP Settings:** Configure an outgoing SMTP server (e.g., Gmail with an App Password, port 587 or 465) for password recovery emails, with a built-in diagnostic test tool.
- **Default Low Stock Threshold:** Global threshold quantity for low-stock warnings (default: `1`). Accessible by all users.
- **Google Gemini API Key:** Optional key from [Google AI Studio](https://aistudio.google.com/app/apikey) for live AI recipe suggestions.
- **Telegram Bot Token & Chat ID:** Credentials for real-time grocery management and automated expiry notifications.
- **Alexa API Key:** Security authentication token for incoming Amazon Echo voice webhook requests.
- **Backup & Restore:** Full JSON database export and replace/merge restore.

---

## 🧪 Testing

Pantry Hub includes a comprehensive automated test suite with **36 test suites** covering **156 unit and integration tests** across server API routes, SQLite database migrations, role-based authorization, Telegram long polling, Alexa voice integration, and React client components:

```bash
# Run all Vitest test suites
npm test
```
