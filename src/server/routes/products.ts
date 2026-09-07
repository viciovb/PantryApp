import { Router, Request, Response } from 'express';
import { lookupBarcode } from '../services/openFoodFacts.js';
import { identifyProductImage } from '../services/imageRecognizer.js';
import { scanReceiptImage } from '../services/receiptScanner.js';

export const productsRouter = Router();

// GET /api/products/lookup/:barcode
productsRouter.get('/lookup/:barcode', async (req: Request, res: Response) => {
  const { barcode } = req.params;
  if (!barcode) {
    res.status(400).json({ error: 'Barcode parameter is required' });
    return;
  }

  const result = await lookupBarcode(barcode);
  res.json(result);
});

// POST /api/products/identify-image
productsRouter.post('/identify-image', async (req: Request, res: Response) => {
  const { image, mimeType } = req.body;
  if (!image || typeof image !== 'string') {
    res.status(400).json({ error: 'Image data (base64 string) is required' });
    return;
  }

  try {
    const product = await identifyProductImage(image, mimeType);
    res.json({ success: true, product });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to identify product from image' });
  }
});

// POST /api/products/scan-receipt
productsRouter.post('/scan-receipt', async (req: Request, res: Response) => {
  const { image, mimeType } = req.body;
  if (!image || typeof image !== 'string') {
    res.status(400).json({ error: 'Image data (base64 string) is required' });
    return;
  }

  try {
    const result = await scanReceiptImage(image, mimeType);
    res.json({
      success: true,
      store: result.store,
      date: result.date,
      items: result.items
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to scan receipt image' });
  }
});

