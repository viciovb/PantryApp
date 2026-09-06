import { Router, Request, Response } from 'express';
import { suggestRecipes } from '../services/recipeSuggester.js';

export const recipesRouter = Router();

// POST /api/recipes/suggest
recipesRouter.post('/suggest', async (req: Request, res: Response) => {
  const { ingredient_ids } = req.body || {};
  const preferredIds = Array.isArray(ingredient_ids)
    ? ingredient_ids.map((id: any) => parseInt(id, 10)).filter((id: number) => !isNaN(id))
    : undefined;

  const result = await suggestRecipes(preferredIds);
  res.json(result);
});
