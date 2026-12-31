import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { contactSchema,checkoutTotal,paymentMatches,massageSchema,wrapSchema } from './validation.ts';
Deno.test('Guest contact requires email and phone but not SMS consent',()=>{
 const p={name:'Test Guest',email:'guest@example.invalid',phone:'2485550123',smsOptIn:false};
 assertEquals(contactSchema.safeParse(p).success,true);
 assertEquals(contactSchema.safeParse({...p,email:''}).success,false);
 assertEquals(contactSchema.safeParse({...p,phone:''}).success,false);
});
Deno.test('Seaweed 70/$220 and 90/$290 use the processing gross-up',()=>{
 assertEquals(checkoutTotal(220),22688);
 assertEquals(checkoutTotal(290),29898);
});
Deno.test('A paid booking requires the exact succeeded USD payment',()=>{
 const c={payment_intent_id:'pi_test',amount_cents:22689};
 const pi={id:'pi_test',amount:22689,currency:'usd',status:'succeeded'};
 assertEquals(paymentMatches(c,pi),true);
 for(const bad of [{amount:22000},{currency:'cad'},{status:'requires_capture'},{id:'pi_other'}])assertEquals(paymentMatches(c,{...pi,...bad}),false);
});
Deno.test('Intake consent and client-only fields are enforced',()=>{
 assertEquals(massageSchema.safeParse({focus_areas:[],consent_signed:false}).success,false);
 assertEquals(wrapSchema.safeParse({signature_image:null,acknowledgements:{}}).success,false);
});
import { spaBookingCollection } from '../_shared/spaCancellationPolicy.ts';
Deno.test('deposit and full payment remain distinct; fully covered services charge nothing',()=>{
 assertEquals(spaBookingCollection(19500,'deposit',false),{amountCents:5000,depositCents:5000,remainingCents:14500});
 assertEquals(spaBookingCollection(19500,'full',false),{amountCents:19500,depositCents:0,remainingCents:0});
 assertEquals(spaBookingCollection(0,'deposit',false),{amountCents:0,depositCents:0,remainingCents:0});
 assertEquals(spaBookingCollection(4000,'deposit',true).depositCents,0);
});
