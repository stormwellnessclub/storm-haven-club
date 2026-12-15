// @ts-nocheck -- Isolated credit checks: no live accounts, purchases or notifications.
import { beforeAll, afterAll, beforeEach, test, expect } from 'bun:test';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { finalizeHoldFromSession, releaseHold } from '../../supabase/functions/_shared/accountCredit';
let db;
const user = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
const card = '00000000-0000-4000-8000-000000000003';
const load = async (target=user) => (await db.query('select load_gift_card_to_credit($1,$2) result', ['TEST-CREDIT',target])).rows[0].result;
const balance = async () => (await db.query('select account_credit_balance($1) value',[user])).rows[0].value;
const reserve = async (amount) => (await db.query('select reserve_account_credit($1,$2,$3) result',[user,amount,'Isolated class checkout'])).rows[0].result;
beforeAll(async()=>{
 db=new PGlite();
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
 CREATE SCHEMA auth; CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '${user}'::uuid $$;
 CREATE TYPE app_role AS ENUM ('super_admin','admin','manager','front_desk','spa_staff');
 CREATE FUNCTION has_any_role(uuid,app_role[]) RETURNS bool LANGUAGE sql AS $$ SELECT false $$;
 CREATE TABLE gift_cards(id uuid PRIMARY KEY,code text,status text,expires_at timestamptz,spa_service_id uuid,covers_service_ids uuid[],class_offer_key text,service_label text,member_only_user_id uuid,balance_cents int,first_redeemed_at timestamptz,updated_at timestamptz);
 CREATE TABLE gift_card_redemptions(gift_card_id uuid,amount_cents int,balance_after_cents int,applied_to_type text,redeemed_by_user_id uuid,notes text);`);
 await db.exec(readFileSync('drizzle/migrations/0243_account_credit_ledger.sql','utf8'));
});
afterAll(async()=>{await db.close();});
beforeEach(async()=>{
 await db.exec(`TRUNCATE account_credit_ledger,gift_card_redemptions,gift_cards;
 INSERT INTO gift_cards(id,code,status,balance_cents) VALUES('${card}','TEST-CREDIT','active',10000);`);
});
test('$100 gift becomes $100 account credit and keeps its redemption history',async()=>{
 expect(await load()).toMatchObject({success:true,added_cents:10000,balance_cents:10000});
 expect((await db.query('select balance_cents,status from gift_cards')).rows[0]).toEqual({balance_cents:0,status:'redeemed'});
 expect((await db.query('select amount_cents,redeemed_by_user_id from gift_card_redemptions')).rows[0]).toEqual({amount_cents:10000,redeemed_by_user_id:user});
});
test('one gift cannot be loaded twice',async()=>{
 await load(); expect((await load()).success).toBe(false); expect(await balance()).toBe(10000);
});
test('a client cannot put a gift on another account',async()=>{
 expect((await load(other)).success).toBe(false); expect(await balance()).toBe(0);
});
test('checkout uses at most the price and remaining balance, never twice',async()=>{
 await load(); expect((await reserve(3000)).used_cents).toBe(3000); expect(await balance()).toBe(7000);
 expect((await reserve(12000)).used_cents).toBe(7000); expect(await balance()).toBe(0);
 expect((await reserve(100)).used_cents).toBe(0);
});
test('failed checkout releases credit and terminal holds cannot be reopened',async()=>{
 await load(); const hold=await reserve(3000);
 const rpc={rpc:async(name,args)=>db.query('select set_account_credit_hold($1,$2,$3)',[args.p_hold_id,args.p_status,args.p_session_id??null])};
 await releaseHold(rpc,hold.hold_id); expect(await balance()).toBe(10000);
 await finalizeHoldFromSession(rpc,{id:'isolated',metadata:{credit_hold_id:hold.hold_id},payment_status:'paid'},'completed');
 expect(await balance()).toBe(10000);
});
test('fully covered checkout posts the hold without a card payment',async()=>{
 await load(); const hold=await reserve(3000);
 const rpc={rpc:async(name,args)=>db.query('select set_account_credit_hold($1,$2,$3)',[args.p_hold_id,args.p_status,args.p_session_id??null])};
 await finalizeHoldFromSession(rpc,{id:'isolated',metadata:{credit_hold_id:hold.hold_id},payment_status:'no_payment_required'},'completed');
 expect((await db.query('select status from account_credit_ledger where id=$1',[hold.hold_id])).rows[0].status).toBe('posted');
 expect(await balance()).toBe(7000);
});
test('clients cannot reserve credit or settle holds themselves',async()=>{
 const grants=await db.query(`SELECT has_function_privilege('authenticated','reserve_account_credit(uuid,integer,text)','EXECUTE') reserve, has_function_privilege('authenticated','set_account_credit_hold(uuid,text,text)','EXECUTE') settle`);
 expect(grants.rows[0]).toEqual({reserve:false,settle:false});
});
