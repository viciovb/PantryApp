import React, { useState, useEffect } from 'react';
import { Sparkles, Shuffle, ExternalLink, Clock, ChefHat, Check, AlertCircle, RefreshCw, Settings as SettingsIcon } from 'lucide-react';
import { PantryItem, RecipeItem, SuggestedRecipeResult } from '../types.js';
import { fetchRecipeSuggestions } from '../api.js';

interface RecipeSuggestionsProps {
  items: PantryItem[];
  initialSelectedId?: number | null;
  onNavigateToSettings?: () => void;
}

export const RecipeSuggestions: React.FC<RecipeSuggestionsProps> = ({
  items,
  initialSelectedId,
  onNavigateToSettings
}) => {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [recipes, setRecipes] = useState<RecipeItem[]>([]);
  const [recipeSource, setRecipeSource] = useState<'gemini' | 'curated_fallback' | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Initialize selected ingredients (pick 3-4 random, prioritizing expiring items)
  useEffect(() => {
    if (items.length === 0) return;

    if (initialSelectedId && items.some(i => i.id === initialSelectedId)) {
      // Pre-select the clicked ingredient plus 2-3 others
      const others = items.filter(i => i.id !== initialSelectedId);
      const shuffledOthers = [...others].sort(() => Math.random() - 0.5).slice(0, 3);
      setSelectedIds([initialSelectedId, ...shuffledOthers.map(i => i.id)]);
      return;
    }

    pickRandomCombination();
  }, [items, initialSelectedId]);

  const pickRandomCombination = () => {
    if (items.length === 0) return;

    // Prioritize expiring items
    const thresholdDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const expiring = items.filter(i => i.expiry_date && i.expiry_date <= thresholdDate);
    const normal = items.filter(i => !i.expiry_date || i.expiry_date > thresholdDate);

    const shuffledExpiring = [...expiring].sort(() => Math.random() - 0.5);
    const shuffledNormal = [...normal].sort(() => Math.random() - 0.5);

    const picked = [...shuffledExpiring, ...shuffledNormal].slice(0, 4);
    setSelectedIds(picked.map(i => i.id));
  };

  const toggleIngredient = (id: number) => {
    setSelectedIds(prev => {
      if (prev.includes(id)) {
        return prev.filter(item => item !== id);
      } else {
        return [...prev, id];
      }
    });
  };

  const handleGenerate = async () => {
    if (selectedIds.length === 0) {
      setError('Please select at least 1 ingredient from your pantry.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const result: SuggestedRecipeResult = await fetchRecipeSuggestions(selectedIds);
      setRecipes(result.recipes || []);
      setRecipeSource(result.source);
    } catch (err: any) {
      setError('Failed to generate recipes. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-lg mx-auto">
        <ChefHat className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-800 mb-1">Your Pantry is Empty</h2>
        <p className="text-xs text-slate-500 mb-4">
          Add some groceries to your pantry first, then return here to discover AI recipes.
        </p>
      </div>
    );
  }

  const selectedItems = items.filter(i => selectedIds.includes(i.id));

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-emerald-800 rounded-3xl p-6 sm:p-8 text-white shadow-md relative overflow-hidden">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-emerald-100 text-xs font-semibold mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Smart UK Recipe Generator</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mb-2">
            What Can I Cook Today?
          </h2>
          <p className="text-emerald-100 text-xs sm:text-sm leading-relaxed">
            Select ingredients from your kitchen pantry. Our AI pairs them to suggest 5 delicious UK recipes with direct links to BBC Good Food.
          </p>
        </div>

        {/* Decorative background circle */}
        <div className="absolute right-0 top-0 bottom-0 w-80 bg-white/5 rounded-full blur-3xl pointer-events-none transform translate-x-20"></div>
      </div>

      {/* Ingredient Selector Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">
              Pantry Ingredients ({selectedIds.length} Selected)
            </h3>
            <p className="text-xs text-slate-500">Click to toggle ingredients in or out of the recipe prompt</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={pickRandomCombination}
              type="button"
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors"
              title="Pick 3-4 random items"
            >
              <Shuffle className="w-3.5 h-3.5 text-slate-500" />
              <span>Shuffle Combination</span>
            </button>
          </div>
        </div>

        {/* Chips list */}
        <div className="flex flex-wrap gap-2 pt-1">
          {items.map(item => {
            const isSelected = selectedIds.includes(item.id);
            const isExpiring = item.expiry_date &&
              new Date(item.expiry_date).getTime() <= Date.now() + 2 * 86400000;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleIngredient(item.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 border ${
                  isSelected
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                {isSelected && <Check className="w-3.5 h-3.5" />}
                <span>{item.name}</span>
                <span className={`text-[10px] ${isSelected ? 'text-emerald-100' : 'text-slate-400'}`}>
                  ({item.quantity} {item.unit})
                </span>
                {isExpiring && (
                  <span className={`w-2 h-2 rounded-full ${isSelected ? 'bg-amber-300' : 'bg-rose-500'}`} title="Expiring soon" />
                )}
              </button>
            );
          })}
        </div>

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Generate Button */}
        <div className="pt-2 flex items-center justify-between">
          <span className="text-xs text-slate-400">
            {selectedItems.map(i => i.name).join(', ') || 'No ingredients selected'}
          </span>

          <button
            onClick={handleGenerate}
            disabled={loading || selectedIds.length === 0}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white rounded-xl font-medium text-sm shadow-sm flex items-center gap-2 transition-all"
          >
            {loading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Thinking & Searching UK Recipes...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Generate Recipe Ideas</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Results Section */}
      {recipes.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ChefHat className="w-5 h-5 text-emerald-600" />
              <h3 className="text-lg font-bold text-slate-900">
                5 Suggested UK Recipes
              </h3>
            </div>
            {recipeSource && (
              <span className="text-xs text-slate-400 bg-white border border-slate-200 px-2.5 py-1 rounded-full">
                Source: {recipeSource === 'gemini' ? 'Google Gemini AI' : 'UK Culinary Templates'}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {recipes.map((recipe, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Recipe #{idx + 1}
                    </span>
                    <div className="flex items-center gap-1 text-xs text-slate-500 font-medium">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{recipe.prep_time}</span>
                    </div>
                  </div>

                  <h4 className="text-base font-bold text-slate-900 mb-2 leading-snug">
                    {recipe.title}
                  </h4>

                  <p className="text-xs text-slate-600 leading-relaxed mb-4">
                    {recipe.description}
                  </p>

                  {recipe.ingredients_used.length > 0 && (
                    <div className="mb-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                        Pantry Ingredients Used:
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {recipe.ingredients_used.map((ing, i) => (
                          <span
                            key={i}
                            className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium"
                          >
                            {ing}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-400">
                    {recipe.source_site || 'BBC Good Food'}
                  </span>
                  <a
                    href={recipe.recipe_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors"
                  >
                    <span>View Recipe on BBC Good Food</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* AI Key helper note */}
      {recipeSource === 'curated_fallback' && onNavigateToSettings && (
        <div className="bg-slate-100 rounded-2xl p-4 flex items-center justify-between text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Tip: Configure your free <strong>Google Gemini API Key</strong> in Settings to unlock custom AI meal ideas crafted specifically for your pantry.
            </span>
          </div>
          <button
            onClick={onNavigateToSettings}
            className="text-emerald-700 hover:text-emerald-800 font-semibold px-3 py-1 bg-white rounded-lg border border-slate-200 shadow-sm shrink-0 flex items-center gap-1 ml-4"
          >
            <SettingsIcon className="w-3 h-3" />
            <span>Go to Settings</span>
          </button>
        </div>
      )}
    </div>
  );
};
