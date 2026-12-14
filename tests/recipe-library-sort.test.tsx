import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Recipe } from '../client/src/lib/api';

const api = { getRecipes: vi.fn() };
vi.mock('../client/src/lib/api', async (original) => ({
  ...(await original<typeof import('../client/src/lib/api')>()),
  api,
}));

const { default: RecipeLibrary } = await import('../client/src/pages/RecipeLibrary');
const { ingredientCount, sortRecipes } = await import('../client/src/lib/recipeList');

const withIngredients = (n: number) => JSON.stringify({
  ingredients: Array.from({ length: n }, (_, i) => ({ name: `ingrediënt ${i}`, amount: 1, unit: 'stuk', product_group: 'overig' })),
  steps: [],
});

function recipe(id: number, name: string, created_at: string, ingredients: number): Recipe {
  return {
    id, name, source: 'import', recipe_data: withIngredients(ingredients), tags: '[]', times_used: 0, last_used: null,
    created_at, status: 'goedgekeurd', servings: 4, meal_type: null, prep_time_minutes: null, cost_index: null,
    rating_count: 0, rating_avg: null, image_version: null, image_requested_at: null, image_error: null,
    course: 'hoofdgerecht', main_course: true, veg_exception: false, veg_per_serving: 260, veg_unweighed: [],
    carbs_per_serving: 60, protein_per_serving: 25, meal_missing: [],
  };
}

// In the server's order: most planned first
const library = [
  recipe(2, 'Stamppot', '2026-10-01 12:00:00', 5),
  recipe(1, 'Linzensoep', '2026-03-15 09:30:00', 9),
  recipe(4, 'Pasta pesto', '2026-12-01 18:00:00', 3),
  recipe(3, 'Curry', '2026-12-01 18:00:00', 12),
];

const shown = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  api.getRecipes.mockResolvedValue({ recipes: library, counts: { concept: 0, goedgekeurd: 4, archief: 0 } });
});

describe('recipe list helpers', () => {
  it('counts ingredient lines, and none in data it cannot read', () => {
    expect(ingredientCount(library[1])).toBe(9);
    expect(ingredientCount({ recipe_data: 'kapot' })).toBe(0);
    expect(ingredientCount({ recipe_data: '{}' })).toBe(0);
  });

  it('sorts on the date added both ways, the same second by id, and leaves the list itself alone', () => {
    expect(sortRecipes(library, 'nieuwste').map((r) => r.id)).toEqual([4, 3, 2, 1]);
    expect(sortRecipes(library, 'oudste').map((r) => r.id)).toEqual([1, 2, 3, 4]);
    expect(sortRecipes(library, 'gepland')).toBe(library);
    expect(library.map((r) => r.id)).toEqual([2, 1, 4, 3]);
  });
});

describe('library sorting and ingredient filter', () => {
  it('keeps the server order until a date order is chosen', async () => {
    render(<MemoryRouter initialEntries={['/recepten']}><RecipeLibrary /></MemoryRouter>);
    await screen.findByText('Stamppot');
    expect(shown()).toEqual(['Stamppot', 'Linzensoep', 'Pasta pesto', 'Curry']);

    fireEvent.change(screen.getByLabelText('Sorteer'), { target: { value: 'nieuwste' } });
    expect(shown()).toEqual(['Pasta pesto', 'Curry', 'Stamppot', 'Linzensoep']);

    fireEvent.change(screen.getByLabelText('Sorteer'), { target: { value: 'oudste' } });
    expect(shown()).toEqual(['Linzensoep', 'Stamppot', 'Curry', 'Pasta pesto']);
  });

  it('remembers the chosen order in this browser, and forgets it back on the default', async () => {
    const { unmount } = render(<MemoryRouter initialEntries={['/recepten']}><RecipeLibrary /></MemoryRouter>);
    await screen.findByText('Stamppot');
    fireEvent.change(screen.getByLabelText('Sorteer'), { target: { value: 'oudste' } });
    expect(localStorage.getItem('recipeSort')).toBe('oudste');
    unmount();

    render(<MemoryRouter initialEntries={['/recepten']}><RecipeLibrary /></MemoryRouter>);
    await screen.findByText('Stamppot');
    expect((screen.getByLabelText('Sorteer') as HTMLSelectElement).value).toBe('oudste');
    expect(shown()).toEqual(['Linzensoep', 'Stamppot', 'Curry', 'Pasta pesto']);

    fireEvent.change(screen.getByLabelText('Sorteer'), { target: { value: 'gepland' } });
    expect(localStorage.getItem('recipeSort')).toBeNull();
  });

  it('ignores a stored order it does not know', async () => {
    localStorage.setItem('recipeSort', 'alfabetisch');
    render(<MemoryRouter initialEntries={['/recepten']}><RecipeLibrary /></MemoryRouter>);
    await screen.findByText('Stamppot');
    expect((screen.getByLabelText('Sorteer') as HTMLSelectElement).value).toBe('gepland');
  });

  it('shows only recipes with at most the chosen number of ingredients', async () => {
    render(<MemoryRouter initialEntries={['/recepten']}><RecipeLibrary /></MemoryRouter>);
    await screen.findByText('Stamppot');
    const slider = screen.getByLabelText('Maximaal aantal ingrediënten') as HTMLInputElement;
    expect([slider.min, slider.max, slider.value]).toEqual(['3', '12', '12']);
    expect(screen.getByText('alle')).toBeInTheDocument();

    fireEvent.change(slider, { target: { value: '5' } });
    expect(shown()).toEqual(['Stamppot', 'Pasta pesto']);
    expect(screen.getByText('≤ 5')).toBeInTheDocument();

    fireEvent.change(slider, { target: { value: '12' } });
    expect(shown()).toHaveLength(4);
  });
});
