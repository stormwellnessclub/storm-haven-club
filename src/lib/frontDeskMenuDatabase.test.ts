// @vitest-environment node
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role authenticated; create role anon;
    create schema auth;
    create type app_role as enum ('super_admin','admin','manager','front_desk','cafe_staff');
    create function auth.uid() returns uuid language sql as $$select '00000000-0000-0000-0000-000000000001'::uuid$$;
    create function has_any_role(uuid,app_role[]) returns boolean language sql as $$
      select current_setting('test.staff_role',true)::app_role = any($2)$$;
    grant usage on schema auth to authenticated,anon;
    create table cafe_menu_items(id int primary key, price numeric);
    create table cafe_menu_addons(id int primary key, price numeric);
    grant select,insert,update on cafe_menu_items,cafe_menu_addons to authenticated,anon;
  `);
  await db.exec(readFileSync('docs/frontdesk-menu-prices.sql','utf8'));
  await db.exec(`
    create trigger item_price before insert or update on cafe_menu_items for each row execute function guard_cafe_price_changes();
    create trigger addon_price before insert or update on cafe_menu_addons for each row execute function guard_cafe_price_changes();
  `);
}, 30000);
beforeEach(async () => {
  await db.exec('reset role; truncate cafe_menu_items,cafe_menu_addons;');
});
afterAll(async () => { await db?.close(); });
const role = async (staff: string, login='authenticated') => {
  await db.exec(`set test.staff_role='${staff}'; set role ${login};`);
};
it('Front Desk can add an item with its required price and update it', async () => {
  await role('front_desk');
  await db.exec('insert into cafe_menu_items values(1,12); update cafe_menu_items set price=14 where id=1');
  expect((await db.query('select price::text from cafe_menu_items')).rows).toEqual([{price:'14'}]);
});
it('Front Desk can add and edit the prices of register add-ons too', async () => {
  await role('front_desk');
  await db.exec('insert into cafe_menu_addons values(1,2); update cafe_menu_addons set price=3 where id=1');
  expect((await db.query('select price::text from cafe_menu_addons')).rows).toEqual([{price:'3'}]);
});
it.each(['super_admin','admin','manager'])('%s keeps existing item creation access', async (staff) => {
  await role(staff);
  await db.exec('insert into cafe_menu_items values(1,12)');
  expect((await db.query('select count(*)::int n from cafe_menu_items')).rows[0]).toEqual({n:1});
});
it('other staff cannot set or change register prices', async () => {
  await db.exec('insert into cafe_menu_items values(1,12)');
  await role('cafe_staff');
  await expect(db.exec('insert into cafe_menu_items values(2,14)')).rejects.toThrow('Only front desk');
  await expect(db.exec('update cafe_menu_items set price=14 where id=1')).rejects.toThrow('Only front desk');
  expect((await db.query('select price::text from cafe_menu_items')).rows).toEqual([{price:'12'}]);
});
it('signed-out callers cannot set prices', async () => {
  await role('cafe_staff','anon');
  await expect(db.exec('insert into cafe_menu_addons values(1,2)')).rejects.toThrow('Only front desk');
  expect((await db.query('select count(*)::int n from cafe_menu_addons')).rows[0]).toEqual({n:0});
});
