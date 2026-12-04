// @ts-nocheck -- Isolated database regression; never changes client records or payments.
import { test, expect } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

test("spa credit lookup returns the account's $156.40 credit without ambiguous output columns", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE SCHEMA auth;
      CREATE TABLE auth.users(id uuid, email text);
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$
        SELECT '883fd1de-d4c5-4bd9-922b-50ae0c5b52e8'::uuid
      $$;
      CREATE TABLE gift_cards(id uuid, purchaser_user_id uuid, balance_cents int);
      INSERT INTO auth.users VALUES (auth.uid(), 'client@example.com');
      INSERT INTO gift_cards VALUES
        ('dcc40b11-0a6b-4322-bf29-cb44023e3add', auth.uid(), 15640),
        ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 50000);
      CREATE FUNCTION public.get_my_gift_cards() RETURNS TABLE(id uuid, balance_cents int)
      LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO public AS $$
      DECLARE v_email text;
      BEGIN
        SELECT lower(email) INTO v_email FROM auth.users WHERE id = auth.uid();
        RETURN QUERY SELECT gc.id, gc.balance_cents FROM gift_cards gc
        WHERE gc.purchaser_user_id = auth.uid();
      END;
      $$;
    `);
    await expect(db.query("SELECT * FROM get_my_gift_cards()"))
      .rejects.toThrow('column reference "id" is ambiguous');
    await db.exec(readFileSync("drizzle/migrations/0235_fix_gift_card_lookup_ambiguous_id.sql", "utf8"));
    const result = await db.query("SELECT * FROM get_my_gift_cards()");
    expect(result.rows).toEqual([
      { id: "dcc40b11-0a6b-4322-bf29-cb44023e3add", balance_cents: 15640 },
    ]);
  } finally { await db.close(); }
});