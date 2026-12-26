// @vitest-environment node
import { beforeEach, expect, it, vi } from 'vitest';
const { invoke } = vi.hoisted(()=>({invoke:vi.fn(async()=>({data:{success:true},error:null}))}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{functions:{invoke},from:()=>{
 const q:any={};for(const k of ['select','eq','limit','not'])q[k]=()=>q;
 q.maybeSingle=async()=>({data:null,error:null});q.then=(resolve:any)=>Promise.resolve({data:[],error:null}).then(resolve);return q;
}}}));
import { sendSpaNotifications } from './useSpaBooking';
beforeEach(()=>invoke.mockClear());
it('keeps each guest’s account and intake link separate and excludes the private guest-pass note from both channels',async()=>{
 const guests=[{id:'unique-appointment',name:'Unique Hill',email:'uniquehill127@yahoo.com',phone:'+13136336631'},{id:'janeir-appointment',name:'Janeir Hartsfield',email:'janeirh@yahoo.com',phone:'+13136525030'}];
 for(const g of guests){
 await sendSpaNotifications({appointment:{id:g.id,user_id:null,service_id:'signature',service_name:'Storm Signature Massage — 60',service_category:'Massage',appointment_date:'2026-12-26',appointment_time:'11:00:00',duration_minutes:60,staff_notes:'They might come early and do a guest pass, to be charged separately — $60.'} as any,kind:'confirmation',guest:g,waiverPending:true,textConsent:true});
 const email=invoke.mock.calls.find(([fn,opts]:any)=>fn==='send-email'&&opts.body.to===g.email) as any;
 expect(email).toBeDefined();expect(email[1].body.data.setupUrlPath).toContain(encodeURIComponent(g.email));
 expect(email[1].body.data.setupUrlPath).toContain(encodeURIComponent(`/portal/bookings?intake=${g.id}`));
 const texts=invoke.mock.calls.filter(([fn,opts]:any)=>fn==='send-sms'&&opts.body.to.phone===g.phone) as any[];
 expect(texts).toHaveLength(2);expect(texts[0][1].body.idempotencyKey).toBe(`spa-confirmation-${g.id}`);
 expect(texts[1][1].body.variables.customBody).toContain('set up your account');
 expect(texts[1][1].body.variables.customBody).toContain('complete your intake');
 expect(texts[1][1].body.variables.customBody).toContain('add a card on file');
 expect(texts[1][1].body.variables.customBody).toContain(encodeURIComponent(g.email));
 }
 const payloads=JSON.stringify(invoke.mock.calls);
 expect(payloads).not.toContain('guest pass');expect(payloads).not.toContain('$60');
 expect(invoke.mock.calls.every(([fn]:any)=>fn==='send-email'||fn==='send-sms')).toBe(true);
});
