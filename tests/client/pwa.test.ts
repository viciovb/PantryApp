import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('PWA Configuration & Assets', () => {
  it('has valid manifest.webmanifest with standalone display and icons', () => {
    const manifestPath = path.resolve(__dirname, '../../src/client/public/manifest.webmanifest');
    expect(fs.existsSync(manifestPath)).toBe(true);

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    expect(manifest.name).toBe('Pantry Hub');
    expect(manifest.short_name).toBe('PantryHub');
    expect(manifest.display).toBe('standalone');
    expect(manifest.theme_color).toBe('#059669');
    expect(manifest.background_color).toBe('#0f172a');
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);
    const iconSrcs = manifest.icons.map((i: any) => i.src);
    expect(iconSrcs).toContain('/apple-touch-icon.png');
    expect(iconSrcs).toContain('/pwa-192x192.png');
    expect(iconSrcs).toContain('/pwa-512x512.png');
    expect(iconSrcs).toContain('/icon.svg');
  });

  it('has valid service worker script sw.js with precache and cache logic', () => {
    const swPath = path.resolve(__dirname, '../../src/client/public/sw.js');
    expect(fs.existsSync(swPath)).toBe(true);

    const swContent = fs.readFileSync(swPath, 'utf8');
    expect(swContent).toContain('CACHE_NAME');
    expect(swContent).toContain('install');
    expect(swContent).toContain('activate');
    expect(swContent).toContain('fetch');
    expect(swContent).toContain('/api/');
  });

  it('has valid SVG app icon and high-res PNG icons in public folder', () => {
    const iconPath = path.resolve(__dirname, '../../src/client/public/icon.svg');
    expect(fs.existsSync(iconPath)).toBe(true);
    const content = fs.readFileSync(iconPath, 'utf8');
    expect(content).toContain('<svg');
    expect(content).toContain('</svg>');

    const appleIconPath = path.resolve(__dirname, '../../src/client/public/apple-touch-icon.png');
    const pwa192Path = path.resolve(__dirname, '../../src/client/public/pwa-192x192.png');
    const pwa512Path = path.resolve(__dirname, '../../src/client/public/pwa-512x512.png');

    expect(fs.existsSync(appleIconPath)).toBe(true);
    expect(fs.existsSync(pwa192Path)).toBe(true);
    expect(fs.existsSync(pwa512Path)).toBe(true);
  });

  it('index.html contains PWA links and iOS meta tags with apple-touch-icon.png', () => {
    const indexPath = path.resolve(__dirname, '../../src/client/index.html');
    const indexContent = fs.readFileSync(indexPath, 'utf8');

    expect(indexContent).toContain('rel="manifest"');
    expect(indexContent).toContain('name="apple-mobile-web-app-capable"');
    expect(indexContent).toContain('name="theme-color"');
    expect(indexContent).toContain('rel="apple-touch-icon"');
    expect(indexContent).toContain('href="/apple-touch-icon.png"');
  });
});
