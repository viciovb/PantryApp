# Mobile Bottom Navigation & Action Hub Design

## Context & Motivation
On smartphone viewports, one-handed reachability is paramount. Currently:
- The top header contains the Theme toggle, the `+ Add Item` button, and the Logout button.
- Reaching for `+ Add Item` at the top right of a modern tall smartphone screen requires awkward hand gymnastics or using a second hand.
- The bottom bar currently displays 5 navigation tabs (`Dashboard`, `Pantry`, `Shopping`, `Cook`, `Settings`).

## Design Specification

### 1. Mobile Bottom Bar Layout ("Action Hub")
The mobile bottom navigation bar (`md:hidden fixed bottom-0 left-0 right-0 z-30`) is transformed into a balanced 5-slot action bar:
```
[ Dashboard ]   [ Pantry ]   ( ➕ )   [ Shopping ]   [ Cook ]
```
- **Slot 1 (Dashboard):** `LayoutDashboard` icon + "Dashboard" label + notification badge (expiring + low stock alerts).
- **Slot 2 (Pantry & Zones):** `Package` icon + "Pantry" label.
- **Slot 3 (Center Action Button - Add Item):**
  - Prominent elevated circular button (`-mt-5 w-12 h-12 rounded-full`).
  - Styled with gradient `bg-gradient-to-tr from-emerald-600 to-teal-500`, soft shadow `shadow-lg shadow-emerald-500/30`, ring border `border-4 border-white dark:border-slate-900`.
  - Icon: `Plus` (`w-6 h-6`).
  - Active/hover scale feedback (`active:scale-95 transition-transform`).
  - Directly triggers `onOpenAddModal()`.
- **Slot 4 (Shopping List):** `ShoppingCart` icon + "Shopping" label + active item badge dot.
- **Slot 5 (What to Cook):** `Sparkles` icon + "Cook" label.

### 2. Mobile Top Bar Streamlining
In `Navbar.tsx` top `<header>`:
- The `+ Add Item` button is hidden on mobile (`hidden md:inline-flex`), removing clutter and avoiding viewport overflow.
- Mobile top bar retains:
  - Brand identity on the left (`UtensilsCrossed` icon, "Pantry Hub", "UK" badge).
  - Clean action controls on the right:
    - **Theme Toggle** (`Sun`/`Moon` button).
    - **Settings Icon Button** (`Settings` gear icon for quick access to preferences & admin tools on mobile).
    - **Logout Button** (`LogOut` icon).
- Desktop layout remains completely unchanged with all 5 header tabs, `+ Add Item`, user badge, theme toggle, and logout.

### 3. Viewport Padding
- `main` content container in `App.tsx` receives `pb-24 md:pb-6` to ensure cards and floating elements in long lists are never obscured by the bottom bar.
