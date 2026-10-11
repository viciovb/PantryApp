import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import * as geminiClient from '../../src/server/services/geminiClient.js';
import {
  simplifyBackupData,
  SIMPLIFY_ITEMS_PROMPT
} from '../../scripts/simplify-pantry.js';

describe('Pantry Backup Simplification Script Logic', () => {
  let tmpDir: string;

  beforeEach(() => {
    vi.restoreAllMocks();
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pantry-simplify-test-'));
  });

  afterEach(() => {
    if (fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('contains strict rules against brands, sizes, and marketing text in prompt', () => {
    expect(SIMPLIFY_ITEMS_PROMPT).toContain('STRIP all brand names');
    expect(SIMPLIFY_ITEMS_PROMPT).toContain('STRIP all weights, volumes, packaging sizes');
    expect(SIMPLIFY_ITEMS_PROMPT).toContain('Rigatoni');
    expect(SIMPLIFY_ITEMS_PROMPT).toContain('French Fries');
  });

  it('simplifies items using Gemini response, creates backup copy, and writes simplified file', async () => {
    const originalBackup = {
      version: 1,
      exported_at: '2026-10-11T12:00:00.000Z',
      items: [
        {
          id: 1,
          name: 'Barilla Rigatoni 500g',
          brand: 'Barilla',
          category: 'Pantry Staples',
          quantity: 2,
          unit: 'packs'
        },
        {
          id: 2,
          name: 'Colgate triple action xtra white toothpaste',
          brand: 'Colgate',
          category: 'Household',
          quantity: 1,
          unit: 'pcs'
        },
        {
          id: 3,
          name: 'McCain french fries 1.5kg',
          brand: 'McCain',
          category: 'Frozen',
          quantity: 3,
          unit: 'bags'
        }
      ],
      settings: {
        alexa_enabled: 'true'
      }
    };

    const inputFilePath = path.join(tmpDir, 'test-pantry-backup.json');
    fs.writeFileSync(inputFilePath, JSON.stringify(originalBackup, null, 2), 'utf-8');

    // Mock Gemini API call
    vi.spyOn(geminiClient, 'generateContentWithFallback').mockResolvedValue(
      JSON.stringify([
        { id: 1, simplified_name: 'Rigatoni' },
        { id: 2, simplified_name: 'Toothpaste' },
        { id: 3, simplified_name: 'French Fries' }
      ])
    );

    const result = await simplifyBackupData({
      filePath: inputFilePath,
      apiKey: 'test-api-key',
      outputDir: tmpDir
    });

    // 1. Verify backup file was created
    expect(fs.existsSync(result.backupFilePath)).toBe(true);
    const backupContent = JSON.parse(fs.readFileSync(result.backupFilePath, 'utf-8'));
    expect(backupContent.items[0].name).toBe('Barilla Rigatoni 500g');

    // 2. Verify simplified file was created
    expect(fs.existsSync(result.simplifiedFilePath)).toBe(true);
    const simplifiedContent = JSON.parse(fs.readFileSync(result.simplifiedFilePath, 'utf-8'));
    expect(simplifiedContent.items).toHaveLength(3);
    expect(simplifiedContent.items[0].name).toBe('Rigatoni');
    expect(simplifiedContent.items[1].name).toBe('Toothpaste');
    expect(simplifiedContent.items[2].name).toBe('French Fries');
    // Ensure other metadata preserved
    expect(simplifiedContent.items[0].quantity).toBe(2);
    expect(simplifiedContent.settings.alexa_enabled).toBe('true');

    // 3. Verify transformations reported
    expect(result.transformations).toHaveLength(3);
    expect(result.transformations[0]).toEqual({
      id: 1,
      oldName: 'Barilla Rigatoni 500g',
      newName: 'Rigatoni'
    });
  });

  it('handles empty items array gracefully without calling Gemini', async () => {
    const emptyBackup = {
      version: 1,
      exported_at: '2026-10-11T12:00:00.000Z',
      items: [],
      settings: {}
    };

    const inputFilePath = path.join(tmpDir, 'empty-backup.json');
    fs.writeFileSync(inputFilePath, JSON.stringify(emptyBackup, null, 2), 'utf-8');

    const geminiSpy = vi.spyOn(geminiClient, 'generateContentWithFallback');

    const result = await simplifyBackupData({
      filePath: inputFilePath,
      apiKey: 'test-api-key',
      outputDir: tmpDir
    });

    expect(geminiSpy).not.toHaveBeenCalled();
    expect(result.transformations).toHaveLength(0);
    expect(fs.existsSync(result.simplifiedFilePath)).toBe(true);
  });
});
