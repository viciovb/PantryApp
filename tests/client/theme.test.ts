/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { getInitialTheme, applyTheme } from '../../src/client/src/utils/theme.js';

describe('Theme Utility', () => {
  let store: Record<string, string> = {};

  beforeEach(() => {
    store = {};
    const mockStorage = {
      getItem: (key: string) => store[key] || null,
      setItem: (key: string, val: string) => { store[key] = val; },
      removeItem: (key: string) => { delete store[key]; },
      clear: () => { store = {}; }
    };
    Object.defineProperty(window, 'localStorage', {
      value: mockStorage,
      writable: true,
      configurable: true
    });
    document.documentElement.classList.remove('dark');
  });

  it('defaults to light when no preference is saved', () => {
    expect(getInitialTheme()).toBe('light');
  });

  it('reads stored preference from localStorage', () => {
    window.localStorage.setItem('pantry_theme', 'dark');
    expect(getInitialTheme()).toBe('dark');
  });

  it('applies dark theme to documentElement and saves to localStorage', () => {
    applyTheme('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem('pantry_theme')).toBe('dark');
  });

  it('applies light theme by removing dark class from documentElement', () => {
    document.documentElement.classList.add('dark');
    applyTheme('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(window.localStorage.getItem('pantry_theme')).toBe('light');
  });
});
