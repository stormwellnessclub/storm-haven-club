# Let Front Desk add register items and pictures

## What I found

- The Front Desk login is kept inside the Front Desk area and cannot open any Admin page.
- The only screen for adding café/register items and their pictures is **Admin → Cafe Menu**. The Front Desk area has no such screen: its Register and Café pages only take orders.
- Saving is not the problem: Front Desk is already allowed to add and edit café items, categories and add-ons, and to upload their pictures. No refused saves or failed picture uploads appear in the last 7 days, which matches there being no screen to try from.
- Storm Shop products (Admin → Storm Shop) are different: adding or editing them, and their pictures, is limited to admins and managers.

## What I will do

1. Add a **Menu & Items** page to the Front Desk area, in the Front Desk menu next to Register and Café.
2. Show the existing Cafe Menu editor there, unchanged: add an item, edit name, price, category, stock and add-ons, turn an item on or off, and add pictures.
3. Keep Front Desk inside the Front Desk area; no Admin pages are opened to them.
4. Check with the real Front Desk login that the page opens, then add one clearly named practice item with a picture, confirm it saves, and remove only that practice item.

## What I will not change

- No existing items, prices or pictures.
- Storm Shop products stay admin and manager only.
- No charges, orders, emails or texts.
- Nothing is published automatically; the new page reaches the live site when you publish.

## Optional ideas

- Also let Front Desk add and edit Storm Shop products and their pictures. Say so and I will add it to this plan.

## Technical details

- New route `/frontdesk/menu` wrapped in `ProtectedFrontDeskRoute`, rendering `CafeMenuManager` inside `FrontDeskShell` + `BareAdminLayoutProvider`, the same pattern as `/frontdesk/pos` and `/frontdesk/cafe`; add the nav entry in `FrontDeskShell.tsx`.
- No database change: `cafe_menu_items`, `cafe_menu_categories` and `cafe_menu_addons` insert/update policies already include `front_desk`, and pictures go through the `upload-image` function, whose `CAFE_MENU_ROLES` includes `front_desk`.
- Any link inside the editor that points to an `/admin/...` page is hidden or kept within the Front Desk shell.
- Check with Playwright as frontdesk@stormwellnessclub.com.
