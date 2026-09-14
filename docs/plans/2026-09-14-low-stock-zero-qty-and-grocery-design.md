# Design: Zero-Quantity Low Stock & Quick Grocery Action

**Date:** 2026-09-14  
**Author:** Pair Programming Assistant & User  
**Status:** Approved  

---

## 1. Context & Motivation

Previously, the app used numeric low stock thresholds (`default_low_stock_threshold` in Settings and optional `low_stock_threshold` per item) to determine when products were "Running Low". In practice, users find configuring numerical thresholds cumbersome. 

Instead, a product should be considered **"Low" (esaurito/in esaurimento)** when its **quantity is 0** (`quantity <= 0`).

Users also need direct, 1-click controls on every item card:
1. A **`Low`** button to immediately set quantity to 0 and flag the item as Low/Out of stock.
2. A **`Grocery`** button to add the item directly to the Shopping List (preventing duplicates if already present).
3. The Dashboard KPI card **`LOW`** reflects the count of items with quantity 0, and clicking it filters the Pantry Inventory list down to those items.

---

## 2. Requirements

### 2.1 Threshold Removal
- Remove "Default Low Stock Threshold" from Settings (`SettingsView.tsx`).
- Remove "Low Stock Threshold" from Add/Edit item form modal (`ItemFormModal.tsx`).
- Server-side `getLowStockItems()` now queries items with `quantity <= 0`.
- Shopping list auto-generation (`addLowStockToShoppingList`) targets items with `quantity <= 0`, adding 1 unit for each.

### 2.2 Item Controls on ItemCard
- **`Low` button**:
  - Sets quantity to 0 using `onUpdateQuantity(item.id, -item.quantity)` or dedicated handler.
  - Distinct active/pill styling when `item.quantity === 0`.
- **`Grocery` button**:
  - Adds 1 unit of the item (`unit`, `category`, `location`) to the shopping list if not already present in the active (unchecked) list.
  - If already present, shows a toast notification: *"Item already in shopping list"*.
  - If added successfully, shows a toast notification: *"Added to shopping list"*.

### 2.3 Dashboard & Inventory Filtering
- In `Dashboard.tsx`:
  - Top KPI card 3 is named **`LOW`** (count of items with `quantity <= 0`).
  - Clicking `LOW` filters the inventory list below to items with `quantity <= 0`.
  - Clicking `TOTAL ITEMS` resets the filter to all items.
  - Item cards display a clean **"Low" / "Out of stock"** badge when `quantity <= 0`.
- In `InventoryView.tsx`:
  - Add status filter pills or quick toggle to view `All`, `Expiring`, and `Low` (quantity 0) items.

---

## 3. Architecture & Data Flow

```
+-------------------------------------------------------------+
|                      User on ItemCard                       |
+------------------------------+------------------------------+
                               |
            +------------------+------------------+
            |                                     |
    Click [ Low ]                        Click [ Grocery ]
            |                                     |
            v                                     v
Set quantity = 0                     Check active shopping list
(via onUpdateQuantity)               (name match case-insensitive)
            |                                     |
            v                         +-----------+-----------+
Item quantity becomes 0               |                       |
Badge shows "Low"             Not in list:                 In list:
Dashboard LOW count +1        createShoppingItem()      Show Toast
                              Show Toast "Added"        "Already in list"
```

---

## 4. Verification & Testing

1. **Unit tests for components**:
   - `ItemCard.test.tsx`: Click `Low` sets qty to 0; Click `Grocery` invokes handler.
   - `Dashboard.test.tsx`: Verify `LOW` KPI card displays count of zero-qty items and clicking filters inventory.
   - `SettingsView.test.tsx`: Verify absence of low stock threshold input.
   - `ItemFormModal.test.tsx`: Verify absence of threshold input.
2. **Server & DB tests**:
   - `shoppingList.test.ts` & `db.test.ts`: Verify `getLowStockItems` returns items with `quantity <= 0`.
3. **Full regression**:
   - `npm test` passing completely.
   - `npm run build` succeeds without TS or bundling errors.
