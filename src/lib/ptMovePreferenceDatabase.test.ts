// @vitest-environment node
import { beforeAll, beforeEach, afterAll, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
let db: PGlite;
const uid = '00000000-0000-0000-0000-000000000001';
const scalar = async (sql: string) => (await db.query<{r:any}>(`select ${sql} r`)).rows[0].r;
beforeAll(async () => {
 db = new PGlite();
 await db.exec(`create schema auth; create role anon; create role authenticated; create role service_role;
 create table auth.users(id uuid primary key); insert into auth.users values('${uid}');
 create function auth.uid() returns uuid language sql as $$select '${uid}'::uuid$$;
 create table simulation(owner bool, hard bool, soft bool, authorized bool);
 insert into simulation values(true,false,true,true);
 create table calls(forced bool, reason text, trainer uuid, starts timestamptz);
 create function founder_side() returns text language sql as $$select case when owner then 'owner' else 'assistant' end from simulation$$;
 create function pt_slot_hard_conflict(jsonb) returns bool language sql as $$select coalesce(($1->>'hard')::bool,false)$$;
 create function pt_reschedule_appointment(uuid,timestamptz,integer,uuid,uuid,boolean,text,boolean,text) returns jsonb language plpgsql as $$
 declare s simulation%rowtype; begin select * into s from simulation;
 if not s.authorized then raise exception 'Not authorized'; end if;
 insert into calls values($6,$9,$4,$2);
 return jsonb_build_object('success', not s.hard and (not s.soft or $6), 'hard', s.hard, 'conflict',jsonb_build_object('has_conflict', s.hard or s.soft,'hard',s.hard)); end$$;`);
 await db.exec(readFileSync('docs/pt-move-preference.sql','utf8'));
}, 30000);
beforeEach(async () => { await db.exec('truncate pt_move_preferences,calls; update simulation set owner=true,hard=false,soft=true,authorized=true'); });
afterAll(async () => { await db?.close(); });
it('only the linked owner can save a remembered choice', async () => {
 expect(await scalar('pt_move_preference(true)')).toEqual({owner:true,remember:true});
 await db.exec('update simulation set owner=false');
 await expect(scalar('pt_move_preference(true)')).rejects.toThrow('Owner access required');
 expect(await scalar('pt_move_preference()')).toEqual({owner:false,remember:false});
});
it('owner choice retries only availability conflicts and keeps exact trainer/time and an audit reason', async () => {
 await scalar('pt_move_preference(true)');
 expect((await scalar(`pt_move_appointment('${uid}', p_starts_at=>'2027-01-02T15:00:00Z',p_instructor_id=>'${uid}')`)).success).toBe(true);
 const rows = (await db.query<any>('select * from calls')).rows;
 expect(rows.map(r=>r.forced)).toEqual([false,true]);
 expect(rows[1].trainer).toBe(uid); expect(rows[1].reason).toContain('remembered choice');
});
it('real booking clashes never retry even for the owner', async () => {
 await scalar('pt_move_preference(true)'); await db.exec('update simulation set hard=true');
 expect((await scalar(`pt_move_appointment('${uid}')`)).success).toBe(false);
 expect(await scalar('(select count(*) from calls)')).toBe(1);
});
it('other staff and owners with the choice off retain explicit override steps', async () => {
 expect((await scalar(`pt_move_appointment('${uid}')`)).success).toBe(false);
 await scalar('pt_move_preference(true)'); await db.exec('update simulation set owner=false');
 expect((await scalar(`pt_move_appointment('${uid}')`)).success).toBe(false);
 expect(await scalar('(select count(*) from calls where forced)')).toBe(0);
});
it('unauthorized moves still fail without updating anything', async () => {
 await scalar('pt_move_preference(true)'); await db.exec('update simulation set authorized=false');
 await expect(scalar(`pt_move_appointment('${uid}')`)).rejects.toThrow('Not authorized');
 expect(await scalar('(select count(*) from calls)')).toBe(0);
});
it('ordinary available moves run exactly once', async () => {
 await scalar('pt_move_preference(true)'); await db.exec('update simulation set soft=false');
 expect((await scalar(`pt_move_appointment('${uid}')`)).success).toBe(true);
 expect(await scalar('(select count(*) from calls)')).toBe(1);
});