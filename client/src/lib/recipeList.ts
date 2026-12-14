import { Recipe, RecipeData, safeJsonParse } from './api';

/** How the library is ordered: as the server sends it (most planned first), or by when a recipe was added. */
export type RecipeSort = 'gepland' | 'nieuwste' | 'oudste';

export const RECIPE_SORTS: Array<{ sort: RecipeSort; label: string }> = [
  { sort: 'gepland', label: 'Vaakst gepland' },
  { sort: 'nieuwste', label: 'Nieuwste eerst' },
  { sort: 'oudste', label: 'Oudste eerst' },
];

const SORT_KEY = 'recipeSort';

/** The order last chosen in this browser, so the library and a recipe's page keep it. */
export function storedRecipeSort(): RecipeSort {
  try {
    const value = localStorage.getItem(SORT_KEY);
    return RECIPE_SORTS.some((s) => s.sort === value) ? value as RecipeSort : 'gepland';
  } catch {
    return 'gepland'; // storage blocked (private mode, an iframe)
  }
}

export function storeRecipeSort(sort: RecipeSort) {
  try {
    if (sort === 'gepland') localStorage.removeItem(SORT_KEY);
    else localStorage.setItem(SORT_KEY, sort);
  } catch {
    // Not remembered, but still used on this page
  }
}

/** The number of ingredient lines in a recipe. */
export function ingredientCount(recipe: Pick<Recipe, 'recipe_data'>): number {
  const data = safeJsonParse<Partial<RecipeData>>(recipe.recipe_data, {});
  return Array.isArray(data.ingredients) ? data.ingredients.length : 0;
}

/**
 * Orders recipes without changing the given list. created_at is SQLite's
 * "YYYY-MM-DD HH:MM:SS", so it orders as text; recipes added in the same
 * second (a bulk import) follow their id, which grows with every new one.
 */
export function sortRecipes<T extends Pick<Recipe, 'id' | 'created_at'>>(recipes: T[], sort: RecipeSort): T[] {
  if (sort === 'gepland') return recipes;
  const direction = sort === 'nieuwste' ? -1 : 1;
  return [...recipes].sort((a, b) =>
    direction * ((a.created_at ?? '').localeCompare(b.created_at ?? '') || a.id - b.id));
}
