# iOS & PWA App Icon Redesign ("Modern Emerald Pantry")

## Context & Motivation
When adding Pantry Hub to the iPhone Home Screen, the web application displayed a degraded or unappealing icon. 
Root causes:
1. iOS Safari does not support SVG files for `<link rel="apple-touch-icon">`. When given an `.svg`, iOS fails to rasterize it and defaults to a low-resolution screenshot of the website or an irregular dark placeholder.
2. The legacy icon had pre-rounded corners (`rx="128"`), which clashes with iOS's native squircle mask, causing distorted borders.
3. High-resolution PNGs were missing from the PWA manifest.

## Visual Design ("Modern Emerald Pantry")
- **Background**: Full-bleed diagonal emerald gradient (`#064e3b` -> `#059669` -> `#0d9488`) with subtle radial highlight for depth, compliant with Apple Human Interface Guidelines.
- **Centerpiece**: Modern minimalist pantry cabinet with arched shelving, clean glass jars/preserves with warm amber/gold accents, and a fresh eco sprout symbol.
- **Form Factor**: Square 512x512 master vector rendered without transparency for iOS, allowing iOS to apply its native squircle masking.

## Technical Scope & Deliverables
1. `src/client/public/icon.svg`: Updated 512x512 master vector graphic.
2. `src/client/public/apple-touch-icon.png`: 180x180 solid PNG for iOS Retina Home Screen.
3. `src/client/public/pwa-192x192.png`: 192x192 PNG for Android/Desktop PWA launcher.
4. `src/client/public/pwa-512x512.png`: 512x512 high-resolution PNG for splash screens.
5. `src/client/index.html`: Updated with `<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />`.
6. `src/client/public/manifest.webmanifest`: Updated with PNG and SVG icons (`purpose: "any maskable"`).
7. Tests & Verification: Verify PWA manifest, build, and automated tests.
