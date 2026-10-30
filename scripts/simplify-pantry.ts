import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateContentWithFallback } from '../src/server/services/geminiClient.js';
import { sanitizeProductName } from '../src/server/services/receiptScanner.js';
import { getSetting } from '../src/server/db/settings.js';
import { BackupData } from '../src/server/routes/backup.js';

export const SIMPLIFY_ITEMS_PROMPT = `You are an expert grocery pantry inventory normalizer.
Your task is to simplify and normalize the product names of a pantry inventory.

STRICT FILTERING & SIMPLIFICATION RULES:
1. STRICTLY STRIP all brand names (e.g. Barilla, McCain, Colgate, De Cecco, Mutti, Heinz, Findus, Muller, Lurpak, San Benedetto, Coca Cola, Tesco, Sainsbury's).
2. STRICTLY STRIP all weights, volumes, packaging sizes, or piece counts from the product name (e.g. 500g, 1kg, 1L, 700g, 6pz, 330ml, 2.27l).
3. STRICTLY STRIP promotional and marketing adjectives (e.g. "extra crisp", "triple action", "xtra white", "gusto classico", "super crunch", "original recipe").
4. KEEP essential product descriptors that define the product type or purpose (e.g. "Rigatoni", "French Fries", "Toothpaste Children", "Passata di Pomodoro", "Latte Parzialmente Scremato", "Acqua Naturale", "Petto di Pollo").
5. PRESERVE the original language of each product (Italian for Italian items, English for English items) formatted in clean Title Case.

Examples:
- "Barilla Rigatoni 500g" -> "Rigatoni"
- "Colgate triple action xtra white toothpaste" -> "Toothpaste"
- "Colgate kids strawberry toothpaste 50ml" -> "Toothpaste Children"
- "McCain french fries 1.5kg" -> "French Fries"
- "Mutti passata di pomodoro 700g" -> "Passata di Pomodoro"
- "Lurpak slightly salted butter 250g" -> "Butter"
- "San Benedetto acqua naturale 1.5L" -> "Acqua Naturale"
- "Heinz baked beans 415g" -> "Baked Beans"
- "British Whole Milk 2.27L" -> "Whole Milk"

You will receive a JSON array of items: [{"id": 1, "name": "..."}]
Return ONLY a valid JSON array of objects with the simplified name for each item:
[
  {"id": 1, "simplified_name": "..."}
]
NO markdown backticks or commentary.`;

export interface SimplifyOptions {
  filePath: string;
  apiKey?: string;
  outputDir?: string;
}

export interface Transformation {
  id: number | string;
  oldName: string;
  newName: string;
}

export interface SimplifyResult {
  backupFilePath: string;
  simplifiedFilePath: string;
  transformations: Transformation[];
}

export async function simplifyBackupData(options: SimplifyOptions): Promise<SimplifyResult> {
  const { filePath, outputDir } = options;

  if (!fs.existsSync(filePath)) {
    throw new Error(`Backup file not found: ${filePath}`);
  }

  const raw = fs.readFileSync(filePath, 'utf-8');
  let backupData: BackupData;
  try {
    backupData = JSON.parse(raw);
  } catch (err: any) {
    throw new Error(`Invalid JSON in backup file: ${err.message}`);
  }

  if (!backupData || !Array.isArray(backupData.items)) {
    throw new Error('Invalid backup format: missing "items" array');
  }

  const effectiveOutputDir = outputDir || path.dirname(filePath);
  const baseName = path.basename(filePath, path.extname(filePath));
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');

  // 1. Create immutable backup of the original file
  const backupFilePath = path.join(effectiveOutputDir, `${baseName}-pre-simplification-${timestamp}.json`);
  fs.writeFileSync(backupFilePath, JSON.stringify(backupData, null, 2), 'utf-8');

  // If no items, write directly and return
  if (backupData.items.length === 0) {
    const simplifiedFilePath = path.join(effectiveOutputDir, `${baseName}-simplified-${timestamp}.json`);
    fs.writeFileSync(simplifiedFilePath, JSON.stringify(backupData, null, 2), 'utf-8');
    return {
      backupFilePath,
      simplifiedFilePath,
      transformations: []
    };
  }

  // 2. Resolve Gemini API key
  let apiKey = options.apiKey || process.env.GEMINI_API_KEY || backupData.settings?.gemini_api_key;
  if (!apiKey) {
    try {
      apiKey = getSetting('gemini_api_key') || undefined;
    } catch {
      // DB settings might not be available
    }
  }

  if (!apiKey) {
    throw new Error(
      'Gemini API key is required. Set GEMINI_API_KEY in environment or configure it in Settings.'
    );
  }

  // 3. Batch simplify items with Gemini
  const itemsToProcess = backupData.items.map((item, index) => ({
    id: item.id !== undefined ? item.id : index,
    name: item.name
  }));

  const BATCH_SIZE = 30;
  const nameMap = new Map<string | number, string>();

  for (let i = 0; i < itemsToProcess.length; i += BATCH_SIZE) {
    const batch = itemsToProcess.slice(i, i + BATCH_SIZE);
    const contents = [
      SIMPLIFY_ITEMS_PROMPT,
      JSON.stringify(batch)
    ];

    const rawResponse = await generateContentWithFallback(apiKey, contents);
    const cleaned = rawResponse.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

    try {
      const parsedBatch: Array<{ id: number | string; simplified_name: string }> = JSON.parse(cleaned);
      if (Array.isArray(parsedBatch)) {
        for (const item of parsedBatch) {
          if (item && item.id !== undefined && item.simplified_name) {
            nameMap.set(item.id, item.simplified_name.trim());
          }
        }
      }
    } catch (parseErr: any) {
      console.error(`Warning: Failed to parse batch starting at index ${i}:`, parseErr.message);
    }
  }

  // 4. Apply simplified names, strip brands, and deduplicate items
  const transformations: Transformation[] = [];
  const deduplicatedMap = new Map<string, any>();

  for (let i = 0; i < backupData.items.length; i++) {
    const item = backupData.items[i];
    const itemId = item.id !== undefined ? item.id : i;
    const oldName = item.name;
    const rawNewName = nameMap.get(itemId) || oldName;
    const newName = sanitizeProductName(rawNewName) || rawNewName;

    item.name = newName;
    item.brand = null;
    transformations.push({
      id: itemId,
      oldName,
      newName
    });

    const key = newName.trim().toLowerCase();
    const existing = deduplicatedMap.get(key);
    if (existing) {
      const trackQuantities = backupData.settings?.track_quantities !== 'false';
      const existingQty = typeof existing.quantity === 'number' ? existing.quantity : 1;
      const itemQty = typeof item.quantity === 'number' ? item.quantity : 1;
      existing.quantity = trackQuantities
        ? Math.round((Math.max(0, existingQty) + Math.max(0, itemQty)) * 100) / 100
        : Math.max(existingQty, itemQty);
      if (!existing.expiry_date && item.expiry_date) existing.expiry_date = item.expiry_date;
      if (!existing.barcode && item.barcode) existing.barcode = item.barcode;
      if (item.location && item.location !== 'Dispensa') existing.location = item.location;
    } else {
      deduplicatedMap.set(key, item);
    }
  }

  backupData.items = Array.from(deduplicatedMap.values());

  // 5. Save simplified backup file
  const simplifiedFilePath = path.join(effectiveOutputDir, `${baseName}-simplified-${timestamp}.json`);
  fs.writeFileSync(simplifiedFilePath, JSON.stringify(backupData, null, 2), 'utf-8');

  return {
    backupFilePath,
    simplifiedFilePath,
    transformations
  };
}

// CLI entry point
async function runCli() {
  const targetFile = process.argv[2] || 'pantry-backup.json';
  const resolvedPath = path.resolve(process.cwd(), targetFile);

  console.log('='.repeat(60));
  console.log(' PANTRY HUB - PRODUCT NAME SIMPLIFIER & BACKUP TOOL');
  console.log('='.repeat(60));
  console.log(`Input backup file: ${resolvedPath}`);

  if (!fs.existsSync(resolvedPath)) {
    console.error(`\nError: File not found at ${resolvedPath}`);
    console.log('\nUsage: npm run simplify-pantry [path/to/pantry-backup.json]');
    console.log('Export your pantry from Settings & Backup, save it, and provide the path.');
    process.exit(1);
  }

  try {
    const result = await simplifyBackupData({ filePath: resolvedPath });

    console.log(`\n[1/3] Immutable pre-simplification backup created:`);
    console.log(`      -> ${result.backupFilePath}`);

    console.log(`\n[2/3] Product names normalized via Gemini AI (${result.transformations.length} items):`);
    console.log('-'.repeat(60));
    console.log(` ${'OLD NAME'.padEnd(35)} -> NEW NAME`);
    console.log('-'.repeat(60));
    for (const t of result.transformations) {
      const changed = t.oldName !== t.newName ? '*' : ' ';
      console.log(`${changed}${t.oldName.padEnd(35)} -> ${t.newName}`);
    }
    console.log('-'.repeat(60));

    console.log(`\n[3/3] Simplified backup saved:`);
    console.log(`      -> ${result.simplifiedFilePath}`);
    console.log('\nAll done! You can now restore this file in PantryApp:');
    console.log('1. Go to PantryApp Settings & Backup');
    console.log('2. Click "Import Backup"');
    console.log(`3. Select "${result.simplifiedFilePath}"`);
    console.log('='.repeat(60));
  } catch (err: any) {
    console.error('\nError during simplification:', err.message);
    process.exit(1);
  }
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === currentFile) {
  runCli();
}
