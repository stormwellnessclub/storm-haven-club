// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach,afterAll,expect,it } from 'vitest';
let db:PGlite;
const shared='00000000-0000-4000-8000-000000000001', alice='00000000-0000-4000-8000-000000000002',bob='00000000-0000-4000-8000-000000000003';
beforeAll(async()=>{
 db=new PGlite();await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create type app_role as enum('super_admin','admin','manager','front_desk','spa_staff');
 create table test_auth(user_id uuid);insert into test_auth values('${shared}');create function auth.uid() returns uuid language sql security definer as $$select user_id from public.test_auth$$;
 create table user_roles(user_id uuid,role app_role);insert into user_roles values('${shared}','admin'),('${alice}','front_desk'),('${bob}','front_desk');
 create function has_any_role(uuid,app_role[]) returns boolean language sql security definer as $$select exists(select 1 from public.user_roles where user_id=$1 and role=any($2))$$;
 create table profiles(user_id uuid,first_name text,last_name text,merged_into_user_id uuid);insert into profiles values('${alice}','Alice','Brown',null),('${bob}','Cara','Davis',null);
 create table spa_appointments(id uuid primary key default gen_random_uuid(),service_name text,appointment_time time,duration_minutes int,appointment_date date,status text);
 `);
 await db.exec(readFileSync('drizzle/migrations/0291_daily_operations_accountability.sql','utf8').replace(/ALTER PUBLICATION[^;]+;/g,''));
 await db.exec(readFileSync('drizzle/migrations/0292_operations_handoff_inspection_details.sql','utf8'));
 await db.exec(readFileSync('drizzle/migrations/0293_operations_explicit_access_grants.sql','utf8'));
 await db.exec(readFileSync('drizzle/migrations/0312_operations_optional_shift_hours.sql','utf8'));
},30000);
beforeEach(async()=>{await db.exec(`reset role;truncate operations_inspections,operations_actions,operations_tasks,operations_rounds,operations_shifts,spa_appointments;delete from operations_templates where created_by is not null;update test_auth set user_id='${shared}';update operations_templates set active=true;update operations_timetables set start_time=null,end_time=null,round_times=null;`);});
afterAll(async()=>{await db?.close();});
const query=(s:string,a:any[]=[])=>db.query<any>(s,a);
const shift=async(kind='opening')=>{await query(`select operations_save_timetable($1,'08:00','16:00',array['09:00','10:30','12:00','14:00','16:00']::time[])`,[kind]);return (await query(`select operations_open_shift('2026-12-26',$1) id`,[kind])).rows[0].id;};
const tasks=async(sid:string,n=1)=>(await query(`select t.* from operations_tasks t join operations_rounds r on r.id=t.round_id where r.shift_id=$1 and r.kind='round' and r.round_number=$2 order by t.sort_order,t.id`,[sid,n])).rows;
const record=(t:any,status='completed',initials='AB',staff:string|null=alice,note:string|null=null)=>query(`select operations_record_task($1,$2,$3,$4,$5,$6)`,[t.id,t.version,status,initials,staff,note]);
it('seeds all 165 recurring responsibilities, six separate restrooms and three locker rooms',async()=>{const sid=await shift();expect((await tasks(sid)).length).toBe(165);const restrooms=(await query(`select area,count(*)::int n from operations_templates where area ilike '%restroom%' group by area`)).rows;expect(restrooms).toHaveLength(6);expect(restrooms.every(r=>r.n===12)).toBe(true);expect((await query(`select distinct area from operations_templates where area ilike '%Locker Room'`)).rows).toHaveLength(3);});
it('shares a shift id but keeps all five rounds and opening/closing independent',async()=>{const sid=await shift();expect((await query(`select operations_open_shift('2026-12-26','opening') id`)).rows[0].id).toBe(sid);const a=await tasks(sid);await record(a[0]);expect((await tasks(sid,2))[0].status).toBe('pending');expect((await query(`select count(*)::int n from operations_rounds where shift_id=$1`,[sid])).rows[0].n).toBe(7);const closing=await shift('closing');expect((await tasks(closing))[0].status).toBe('pending');});
it('requires task-specific initials and issue explanations',async()=>{const t=(await tasks(await shift()))[0];await expect(record(t,'completed','')).rejects.toThrow(/initials/);await expect(record(t,'needs_attention','AB',alice,'')).rejects.toThrow(/Explain/);await record(t,'needs_attention','AB',alice,'Empty supply cabinet');expect((await query('select status,issue_note from operations_tasks where id=$1',[t.id])).rows[0]).toEqual({status:'needs_attention',issue_note:'Empty supply cabinet'});});
it('records two staff claims separately from the shared authenticated submitter with server times',async()=>{const a=await tasks(await shift());await record(a[0]);await record(a[1],'completed','CD',bob);const actions=(await query('select initials,staff_user_id,submitted_by,recorded_at from operations_actions order by recorded_at,id')).rows;expect(actions.map(x=>x.initials).sort()).toEqual(['AB','CD']);expect(actions.every(x=>x.submitted_by===shared && !!x.recorded_at)).toBe(true);});
it('refuses a stale concurrent task write and preserves original completion',async()=>{const t=(await tasks(await shift()))[0];await record(t);await expect(record(t,'completed','CD',bob)).rejects.toThrow(/another device/);expect((await query('select count(*)::int n from operations_actions')).rows[0].n).toBe(1);});
it('inspection and redo preserve original initials, timestamp and history',async()=>{const t=(await tasks(await shift()))[0];await record(t);const original=(await query('select * from operations_actions where task_id=$1',[t.id])).rows[0];await query(`select operations_inspect_task($1,1,'redo','Mirror still dirty')`,[t.id]);const changed=(await query('select * from operations_tasks where id=$1',[t.id])).rows[0];expect(changed.status).toBe('needs_attention');await record(changed,'completed','CD',bob);const all=(await query('select * from operations_actions where task_id=$1',[t.id])).rows;expect(all).toHaveLength(3);expect(all.find(a=>a.id===original.id)).toEqual(original);expect((await query('select * from operations_inspections')).rows).toHaveLength(1);});
it('template edits create new versions and leave existing task labels unchanged',async()=>{const t=(await tasks(await shift()))[0];await query(`select operations_save_template($1,$2,$3,'Revised duty','round',true)`,[t.template_id,t.department,t.area]);expect((await query('select label from operations_tasks where id=$1',[t.id])).rows[0].label).toBe(t.label);expect((await query('select active from operations_templates where id=$1',[t.template_id])).rows[0].active).toBe(false);});
it('staff can record work but cannot manage templates, inspect, read reports or write tables directly',async()=>{const t=(await tasks(await shift()))[0];await db.exec(`update test_auth set user_id='${alice}';set role authenticated;`);await record(t);await expect(query(`select operations_save_template(null,'Gym & Studios','Gym','Test','round',true)`)).rejects.toThrow(/Management/);await expect(query(`select operations_report('2026-12-26','2026-12-26')`)).rejects.toThrow(/Management/);await expect(query(`select operations_history(null,0,30)`)).rejects.toThrow(/Management/);await expect(query(`select operations_inspect_task($1,1,'redo','Test')`,[t.id])).rejects.toThrow(/Management/);await expect(query(`update operations_tasks set status='completed'`)).rejects.toThrow(/permission denied/);expect((await query('select * from operations_inspections')).rows).toEqual([]);});
it('customers and anonymous callers cannot read or submit operations',async()=>{const t=(await tasks(await shift()))[0];await db.exec(`update test_auth set user_id='00000000-0000-4000-8000-000000000099';set role authenticated`);expect((await query('select * from operations_tasks')).rows).toEqual([]);await expect(record(t)).rejects.toThrow(/Staff/);await db.exec('set role anon');await expect(query(`select operations_day('2026-12-26','opening')`)).rejects.toThrow(/permission denied/);});
it('links appointment-specific duties without changing spa appointments',async()=>{const sid=await shift();await query(`select operations_save_template(null,'Spa Aella & Therapists','Treatment room','Prepare room','preparation',true)`);await db.exec(`insert into spa_appointments(service_name,appointment_time,duration_minutes,appointment_date,status) values('Signature Massage','11:00',60,'2026-12-26','confirmed')`);const before=(await query('select * from spa_appointments')).rows;await query('select operations_sync_appointments($1)',[sid]);await query('select operations_sync_appointments($1)',[sid]);expect((await query(`select * from operations_rounds where appointment_id is not null`)).rows).toHaveLength(3);expect((await query('select * from spa_appointments')).rows).toEqual(before);});
it('adds an independent additional round and refuses an out-of-shift deadline',async()=>{const sid=await shift();await expect(query(`select operations_add_round($1,'2026-12-26T22:00:00Z')`,[sid])).rejects.toThrow(/within/);await query(`select operations_add_round($1,'2026-12-26T20:30:00Z')`,[sid]);expect((await tasks(sid,6)).every(t=>t.status==='pending')).toBe(true);});
it('returns the full checklist beyond the row cap and management aggregates from all rows',async()=>{const sid=await shift();await query(`select operations_add_round($1,'2026-12-26T20:30:00Z')`,[sid]);await query(`select operations_add_round($1,'2026-12-26T20:45:00Z')`,[sid]);const day=(await query(`select operations_day('2026-12-26','opening') d`)).rows[0].d;expect(day.tasks).toHaveLength(1155);expect(day.rounds).toHaveLength(9);await record((await tasks(sid))[0]);const report=(await query(`select operations_report('2026-12-26','2026-12-26') d`)).rows[0].d;expect(report.departments.reduce((n:number,d:any)=>n+Number(d.total),0)).toBe(1155);expect(report.employees[0].completions).toBe(1);});

it('completes a round only when every independent responsibility is completed and reopens on correction',async()=>{const sid=await shift();const a=await tasks(sid);await query(`update operations_tasks set status='completed' where round_id=$1 and id<>$2`,[a[0].round_id,a[0].id]);await record(a[0]);let r=(await query('select * from operations_rounds where id=$1',[a[0].round_id])).rows[0];expect(r.completed_at).toBeTruthy();const originalStart=r.started_at;await query(`select operations_record_task($1,1,'pending','CD',$2,null)`,[a[0].id,bob]);r=(await query('select * from operations_rounds where id=$1',[a[0].round_id])).rows[0];expect(r.completed_at).toBeNull();expect(r.started_at.getTime()).toBe(originalStart.getTime());});
it('keeps outstanding prior-shift work in handoff with its original round and full count',async()=>{await shift();await query(`select operations_open_shift('2026-12-24','opening')`);const result=(await query(`select operations_day('2026-12-26','opening') d`)).rows[0].d;expect(result.handoff_count).toBe(825);expect(result.handoff).toHaveLength(100);expect(result.handoff.every((t:any)=>t.operation_date==='2026-12-24'&&t.round_kind==='round'&&t.status==='pending')).toBe(true);});
it('rejects invalid or unordered timetables before creating any shift',async()=>{await expect(query(`select operations_save_timetable('opening','08:00','16:00',array['09:00','09:00','12:00','14:00','16:00']::time[])`)).rejects.toThrow(/five increasing/);expect((await query('select * from operations_shifts')).rows).toEqual([]);});

it('creates all five independent rounds without hours and preserves progress on repeated opening',async()=>{
 const sid=(await query(`select operations_open_shift('2026-12-26','opening') id`)).rows[0].id;
 const a=await tasks(sid);expect(a).toHaveLength(165);await record(a[0]);
 const [one,two]=await Promise.all([query(`select operations_open_shift('2026-12-26','opening') id`),query(`select operations_open_shift('2026-12-26','opening') id`)]);
 expect(one.rows[0].id).toBe(sid);expect(two.rows[0].id).toBe(sid);
 const day=(await query(`select operations_day('2026-12-26','opening') d`)).rows[0].d;
 expect(day.shift.timing_configured).toBe(false);expect(day.rounds).toHaveLength(7);
 expect(day.rounds.every((r:any)=>r.has_deadline===false)).toBe(true);
 expect(day.tasks).toHaveLength(825);expect(day.tasks.find((t:any)=>t.id===a[0].id).status).toBe('completed');
 for(let n=2;n<=5;n++)expect((await tasks(sid,n)).every(t=>t.status==='pending')).toBe(true);
});
it('untimed previous-day work stays in handoff but is never reported overdue',async()=>{
 await query(`select operations_open_shift('2026-12-24','opening')`);
 const day=(await query(`select operations_day('2026-12-26','opening') d`)).rows[0].d;
 expect(day.handoff_count).toBe(825);expect(day.handoff).toHaveLength(100);
 const report=(await query(`select operations_report('2026-12-24','2026-12-24') d`)).rows[0].d;
 expect(report.rounds.overdue).toBe(0);expect(report.departments.every((d:any)=>d.overdue===0)).toBe(true);expect(report.missed.length).toBeGreaterThan(0);
});
it('untimed shifts include full-day spa duties with real deadlines and leave appointments unchanged',async()=>{
 const sid=(await query(`select operations_open_shift('2026-12-26','opening') id`)).rows[0].id;
 await query(`select operations_save_template(null,'Spa Aella & Therapists','Treatment room','Prepare room','preparation',true)`);
 await db.exec(`insert into spa_appointments(service_name,appointment_time,duration_minutes,appointment_date,status) values('Signature Massage','19:00',60,'2026-12-26','confirmed')`);
 const before=(await query('select * from spa_appointments')).rows;
 await query('select operations_sync_appointments($1)',[sid]);await query('select operations_sync_appointments($1)',[sid]);
 const rounds=(await query('select * from operations_rounds where appointment_id is not null')).rows;
 expect(rounds).toHaveLength(3);expect(rounds.every(r=>r.has_deadline===true)).toBe(true);
 expect(rounds.find(r=>r.kind==='preparation').due_at.toISOString()).toBe('2026-12-27T00:00:00.000Z');
 expect((await query('select * from spa_appointments')).rows).toEqual(before);
});
