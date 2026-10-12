| Task | Status | Notes |
|---|---|---|
| Task 1: Project Setup & Tooling Configuration | Done | Tooling, packages, TS, Vite, Vitest configured |
| Task 2: Database Layer & SQLite Schema | Done | SQLite schema (items, settings, recipe_cache) and CRUD verified |
| Task 3: Open Food Facts UK Integration Service | Done | UK barcode lookup service with OFF API tested and verified |
| Task 4: REST API Endpoints & Backup/Restore Logic | Done | Express routes and JSON backup/restore tested and verified |
| Task 5: AI Recipe Suggestion Engine & Service | Done | Multi-ingredient suggestion and UK links tested and verified |
| Task 6: Frontend Setup & Navigation Shell | Done | Navigation shell, Navbar, Tailwind, types, and api client verified |
| Task 7: Barcode Scanner & Add/Edit Item Modal | Done | Camera scanner, manual entry, and item modal form verified |
| Task 8: Dashboard with Expiring & Low Stock Alerts | Done | KPI cards, expiring section, low-stock alerts, and full inventory verified |
| Task 9: "What to Cook" AI Recipe Suggestions Page | Done | Ingredient selection, AI recipe suggestions, and UK links verified |
| Task 10: Settings, Backup/Restore UI & Docker Deployment | Done | Settings, Backup UI, server index, Dockerfile, Compose, and end-to-end flow verified |
| Task 11: Phase 1A - Dark / Light Mode Theme System | Done | Tailwind darkMode class, Theme toggle in Navbar, persistent theme state across all views |
| Task 12: Phase 1B - PWA Manifest, Service Worker & Mobile Shell | Done | manifest.webmanifest, SVG icon, service worker cache/offline shell, iOS meta tags |
| Task 13: Phase 2A - Storage Locations (Frigo, Freezer, Dispensa, Cantina) | Done | DB schema migration, location selector in forms, location chips & filters in Dashboard and Inventory |
| Task 14: Phase 2B - Smart Shopping List (Restock & Pantry Sync) | Done | Shopping list DB table & endpoints, ShoppingListView, auto-generate & restock verified |
| Task 15: Phase 3A - Telegram Expiry Bot Integration & Scheduler | Done | Telegram Bot API client, background scheduler, Settings test & trigger verified |
| Task 16: Phase 3B - Food Waste & Consumption Tracking | Done | Waste tracking dialog on zero quantity/delete, waste_logs table & stats widget verified |
| Task 17: Interactive Telegram Bot (Long Polling & Inline Buttons) | Done | Bidirectional bot with /spesa, /scadenze, /aggiungi, and interactive callback buttons |
| Task 18: Alexa Voice Assistant Integration | Done | Custom skill integration, secure endpoint, auto-categorizer, and setup UI |
| Task 19: Waste Tracker Edit/Delete & Full English UI | Done | Edit & delete waste logs with instant stats sync, and full English web app UI |
| Task 20: iOS & PWA App Icon Redesign | Done | Modern Emerald Pantry SVG and solid PNG assets for iOS Home Screen & PWA |
| Task 21: User Authentication & MFA (2FA) | Done | 2-user auth, TOTP 2FA with QR setup, persistent sessions, route protection & Alexa exemption |
| Task 22: Debug Blank Page Outside Tailscale | Done | Diagnosed 502/down server on pantryapp machine + updated SW to network-first & added ErrorBoundary |
| Task 23: Fix Build Types & Diagnose 502 on pantryapp | Done | Added ambient qrcode.d.ts & build types to dependencies; verified server startup |
| Task 24: Fix Mobile Modal Scrolling & Button Visibility | Done | Fixed flex overflow top clipping bug on mobile viewports; sticky headers/footers, scrollable body, auto-scroll top |
| Task 25: Database Schema & Migration for Email and Reset Tokens | Done | Added email to users, password_reset_tokens table, and auto-migration |
| Task 26: Nodemailer Integration & Email Service | Done | SMTP service with Gmail support, test email endpoint |
| Task 27: Password Reset API Endpoints | Done | forgot-password, verify-reset-token, and reset-password routes with MFA check |
| Task 28: Full English Localization of Auth & Error UI | Done | Localized AuthView, ErrorBoundary, Settings, and loading screens to 100% English |
| Task 29: Frontend Forgot Password & Reset Password Flow | Done | Forgot password request and magic link reset views with MFA verification |
| Task 30: Full Verification & Remote Deployment Readiness | Done | 35/35 test files passed (148 tests), production build verified, changes committed |
| Task 31: Mobile Topbar Overflow & PWA Cache Busting | Done | Compact Add button on mobile, sign out in navbar and settings, no-cache headers for index/sw, sw v4 cache busting |
| Task 32: Dashboard Layout Reorder & SMTP Settings UI | Done | Moved Inventory above Food Waste widget in Dashboard, added dedicated Email & SMTP configuration and test email in Settings |
| Task 33: User Roles & Permissions (Admin vs Member) | Done | Role-based permissions, delete user, requireAdmin middleware, restricted SettingsView for non-admins |
| Task 34: Security & Reliability Hardening (High & Medium Priority) | Done | Rate limiting on auth, graceful shutdown, backup transactions, security headers, SQLite foreign keys, HTTP/SMTP timeouts |
| Task 35: Deep Security Remediation & Architecture Hardening | Done | Token hashing, httpOnly cookies, CORS fix, spoof-safe rate limiting, zero-user bypass removal, settings secret masking & allow-list, non-root Docker |
| Task 36: Mobile Bottom Navigation & Action Hub | Done | Center floating Add button in mobile bottom bar, settings in mobile topbar, pb-24 viewport padding |
| Task 37: Telegram Voice & Natural Language AI Assistant | Done | Voice note transcription, Gemini & OpenAI integration, unit conversions, partial decrement, zero-qty shopping buttons |
| Task 38: Remove Running Low on Stock list from Dashboard | Done | Removed low stock items list section while preserving KPI count cards and Pantry Inventory table |
| Task 39: Zero-Quantity Low Stock & Quick Grocery Action | Done | Zero-quantity low stock logic, Low and Grocery item buttons, Low filter KPI card, removed threshold configs |
| Task 40: Quantity Toggle & Interactive Dashboard Lists | Done | Settings toggle for product quantities, fix low counter on item card, and interactive KPI lists with grocery button |
| Task 41: App Simplification: Remove Food Waste, Unify Categories, Clean ItemCard & Delete Confirmation Modal | Done | Clean ItemCard with Low/Delete only, DeleteConfirmModal, categories unified to Pantry, waste UI removed, 56/56 tests passing |
| Task 42: App Cleanup: Large Action Icons, Storage Location Removal & English Localization | Done | Redesigned ItemCard with large Low/Delete icons beside product, removed location from edit modal & dashboard, translated delete dialog to English, 56/56 test suites passing |
| Task 43: Clear Purchased At Notes and Preserve Notes Field | Done | Filter out Purchased at notes from card, clear from edit modal while preserving notes field, auto-migrate db, 56/56 test suites passing |
| Task 44: Shopping List Small Screen Optimization & Simplification | Done | Removed quantity controls and restock button, full product name display without truncation, kept only checkbox and delete button, 56/56 test suites passing |
| Task 45: Product Name Simplification & Receipt Parsing | Done | Gemini prompt strips brands/sizes in receipt/image/voice, backup & simplify CLI script created, 57/57 test suites passing |
| Task 46: Quantity Toggle Prominence & Smart Duplicate Detection | Done | Prominent quantity toggle in Settings, inline duplicate warning when quantities off, automatic stock increment on duplicate when quantities on |
