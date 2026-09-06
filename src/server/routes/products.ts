import { Router, Request, Response } from 'express';
import { lookupBarcode } from '../services/openFoodFacts.js';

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
