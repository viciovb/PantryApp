import { PantryItem } from '../types.js';

export type SortField = 'name' | 'category' | 'expiry_date' | 'quantity' | 'created_at';
export type SortDirection = 'asc' | 'desc';

export interface SortOptionConfig {
  field: SortField;
  direction: SortDirection;
  label: string;
}

export const SORT_OPTIONS: { id: string; field: SortField; direction: SortDirection; label: string }[] = [
  { id: 'name_asc', field: 'name', direction: 'asc', label: 'Name (A → Z)' },
  { id: 'name_desc', field: 'name', direction: 'desc', label: 'Name (Z → A)' },
  { id: 'category_asc', field: 'category', direction: 'asc', label: 'Category (A → Z)' },
  { id: 'category_desc', field: 'category', direction: 'desc', label: 'Category (Z → A)' },
  { id: 'expiry_asc', field: 'expiry_date', direction: 'asc', label: 'Expiry Date (Soonest first)' },
  { id: 'expiry_desc', field: 'expiry_date', direction: 'desc', label: 'Expiry Date (Furthest first)' },
  { id: 'quantity_asc', field: 'quantity', direction: 'asc', label: 'Quantity (Lowest first)' },
  { id: 'quantity_desc', field: 'quantity', direction: 'desc', label: 'Quantity (Highest first)' },
  { id: 'created_desc', field: 'created_at', direction: 'desc', label: 'Recently Added' },
  { id: 'created_asc', field: 'created_at', direction: 'asc', label: 'Oldest Added' },
];

/**
 * Sorts pantry items based on the given field and direction.
 * Handles null/undefined values gracefully (e.g. items without expiry or category).
 */
export function sortPantryItems(
  items: PantryItem[],
  field: SortField,
  direction: SortDirection = 'asc'
): PantryItem[] {
  return [...items].sort((a, b) => {
    let comparison = 0;

    switch (field) {
      case 'name':
        comparison = (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });
        break;

      case 'category': {
        const catA = a.category?.trim();
        const catB = b.category?.trim();
        if (!catA && !catB) comparison = 0;
        else if (!catA) comparison = 1;
        else if (!catB) comparison = -1;
        else comparison = catA.localeCompare(catB, undefined, { sensitivity: 'base' });
        break;
      }

      case 'expiry_date': {
        const expA = a.expiry_date?.trim();
        const expB = b.expiry_date?.trim();
        if (!expA && !expB) comparison = 0;
        else if (!expA) comparison = 1;
        else if (!expB) comparison = -1;
        else comparison = expA.localeCompare(expB);
        break;
      }

      case 'quantity':
        comparison = (a.quantity ?? 0) - (b.quantity ?? 0);
        break;

      case 'created_at': {
        const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
        comparison = timeA - timeB;
        break;
      }

      default:
        comparison = 0;
    }

    return direction === 'asc' ? comparison : -comparison;
  });
}
