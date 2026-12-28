import {accessCodeEmail} from "../../../../lib/gym-access";
import {NextRequest,NextResponse} from "next/server";
import Stripe from "stripe";
import {adminClient} from "../../../../lib/supabase-server";
import {bookingEmail,sendEmail} from "../../../../lib/email";
export const runtime="nodejs";
const getStripe=()=>new Stripe(process.env.STRIPE_SECRET_KEY!);

function membershipStatus(s:string){if(s==="active"||s==="trialing")return "active";if(s==="past_due"||s==="unpaid"||s==="incomplete")return "past_due";if(s==="paused")return "paused";return "cancelled"}

async function syncSubscription(sub:any,resetCredits=false){
 const db=adminClient(); const userId=sub.metadata?.user_id, code=sub.metadata?.plan_code;
 if(!userId||!code)return;
 const {data:plan}=await db.from("membership_plans").select("*").eq("code",code).single(); if(!plan)return;
 const firstItem=sub.items?.data?.[0];const periodStart=firstItem?.current_period_start??sub.current_period_start;const periodEnd=firstItem?.current_period_end??sub.current_period_end;
 const values:any={plan_id:plan.id,owner_id:userId,stripe_customer_id:typeof sub.customer==="string"?sub.customer:sub.customer?.id,
 stripe_subscription_id:sub.id,status:membershipStatus(sub.status),cancel_at_period_end:sub.cancel_at_period_end===true,
 period_start:periodStart?new Date(periodStart*1000).toISOString():null,
 period_end:periodEnd?new Date(periodEnd*1000).toISOString():null};
 const {data:existing}=await db.from("memberships").select("id").eq("stripe_subscription_id",sub.id).maybeSingle();
 let membershipId=existing?.id;
 if(existing){if(resetCredits){values.bookings_remaining=plan.monthly_bookings;values.guest_passes_remaining=plan.guest_passes}await db.from("memberships").update(values).eq("id",existing.id)}
 else{values.bookings_remaining=plan.monthly_bookings;values.guest_passes_remaining=plan.guest_passes;const {data:m,error}=await db.from("memberships").insert(values).select("id").single();if(error)throw error;membershipId=m.id}
}

function objectId(v:any){return typeof v==="string"?v:v?.id||null}
function invoiceSubscriptionId(inv:any){
 return objectId(inv.subscription)
  ||objectId(inv.parent?.subscription_details?.subscription)
  ||objectId(inv.lines?.data?.find((x:any)=>x.parent?.subscription_item_details?.subscription)?.parent?.subscription_item_details?.subscription);
}

export async function POST(request:NextRequest){
 const secret=process.env.STRIPE_WEBHOOK_SECRET,sig=request.headers.get("stripe-signature");
 if(!process.env.STRIPE_SECRET_KEY||!secret)return NextResponse.json({error:"Stripe webhook is not configured."},{status:500});
 if(!sig)return NextResponse.json({error:"Missing Stripe signature."},{status:400});
 let event:Stripe.Event;
 try{event=getStripe().webhooks.constructEvent(await request.text(),sig,secret)}catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Invalid signature."},{status:400})}
 const db=adminClient();
 const {data:claimed,error:claimError}=await db.rpc("claim_stripe_event",{p_event_id:event.id,p_event_type:event.type});if(claimError)throw claimError;if(!claimed)return NextResponse.json({received:true,duplicate:true});
 try{
  if(event.type==="checkout.session.completed"||event.type==="checkout.session.async_payment_succeeded"){
   const s=event.data.object as any;
   if(s.metadata?.kind==="bootcamp_payg"&&s.payment_status==="paid"){
    const pi=objectId(s.payment_intent);
    const {data:id,error}=await db.rpc("confirm_bootcamp_payg",{p_session_id:s.id,p_intent:pi});
    if(error)throw error;
    const {data:b}=await db.from("bootcamp_bookings").select("class_id,contact_email,needs_review,access_token").eq("id",id).single();
    if(b){
     const {data:c}=await db.from("bootcamp_classes").select("title,starts_at").eq("id",b.class_id).single();
     if(c&&b.contact_email){
      const when=new Date(c.starts_at).toLocaleString("en-GB",{dateStyle:"full",timeStyle:"short",timeZone:"Europe/London"});
      try{await sendEmail(b.contact_email,"Hall Farm Gym bootcamp booking confirmed",'<div style="font-family:Arial,sans-serif"><h2>You\'re booked in!</h2><p>'+c.title+' · '+when+'</p><p>£12.50 · one bootcamp place.</p>'+(b.needs_review?'<p>Your PAR-Q needs a review before you can attend. WrayFitness will be in touch.</p>':'<p>Your place is confirmed. See you there!</p>')+'<p><a href="'+(process.env.NEXT_PUBLIC_SITE_URL||"https://www.hallfarmgym.com")+'/bootcamps/manage?token='+b.access_token+'">View or cancel your place</a>. Keep this private link safe.</p></div>')}catch(e){console.error("Bootcamp email",e)}
      if(b.needs_review)try{await sendEmail("wrayfitness04@gmail.com","Bootcamp PAR-Q needs review",'<p>A bootcamp customer needs a health review for '+c.title+' on '+when+'. Sign in to your Supabase bootcamp bookings to inspect the submission.</p>')}catch(e){console.error("Bootcamp health email",e)}
     }
    }
   }
   if(s.metadata?.kind==="guest_payg"&&s.payment_status==="paid"){
    const {data:ih}=await db.from("guest_payg_holds").select("induction_accepted_at").eq("id",s.metadata.hold_id).maybeSingle();
    const pi=objectId(s.payment_intent);
    const {data:bid,error}=await db.rpc("confirm_guest_payg_booking",{p_session_id:s.id,p_payment_intent:pi});
    if(error)throw error;
    const {data:b}=await db.from("bookings").select("starts_at,party_size,guest_name,guest_email,guest_access_token").eq("id",bid).single();
    if(ih?.induction_accepted_at){const {error:ie}=await db.from("guest_waivers").update({induction_accepted_at:ih.induction_accepted_at}).eq("booking_id",bid).eq("guest_email",b?.guest_email);if(ie)console.error("PAYG induction acknowledgement",ie)}
    const {data:health}=await db.from("guest_waivers").select("needs_review").eq("booking_id",bid).maybeSingle();
    if(b?.guest_email){
     const site=process.env.NEXT_PUBLIC_SITE_URL||"https://www.hallfarmgym.com";
     const manage=site+"/payg/manage?token="+b.guest_access_token;
     try{await sendEmail(b.guest_email,"Hall Farm Gym PAYG booking confirmed",'<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#18201c"><h1>Your PAYG session is booked.</h1><p>'+new Date(b.starts_at).toLocaleString("en-GB",{dateStyle:"full",timeStyle:"short",timeZone:"Europe/London"})+' · '+b.party_size+' people</p><p><a href="'+manage+'">View or cancel your booking</a>. Keep this link private.</p>'+(!ih?.induction_accepted_at?'<p>Your gym induction must be completed before the entry code can be released. Contact WrayFitness for help.</p>':health?.needs_review?'<p>Your PAR-Q requires a health review. We will contact you before releasing the entry code.</p>':accessCodeEmail())+'<p>Everyone attending must complete their required health and safety information before training.</p><p>The Hall Farm Gym</p></div>')}catch(e){console.error("Guest PAYG confirmation email",e)}
     try{await sendEmail("wrayfitness04@gmail.com","Hall Farm Gym PAR-Q submission",'<p>A PAYG customer has completed their PAR-Q. Review any flagged answers in <a href="'+site+'/admin">the gym admin area</a>.</p>')}catch(e){console.error("Guest PAYG PAR-Q notification",e)}
    }
   }
   if(s.metadata?.kind==="credit_topup"&&s.payment_status==="paid"){
    const uid=String(s.metadata?.user_id||"");
    const credits=Number(s.metadata?.credits);
    const unitAmount=Number(s.metadata?.unit_amount_pence);
    const amount=Number(s.amount_total);
    if(!uid||!Number.isInteger(credits)||credits<1||credits>20||!Number.isInteger(unitAmount)||unitAmount<1||!Number.isInteger(amount)||amount!==credits*unitAmount)throw new Error("Invalid credit top-up metadata");
    const pi=objectId(s.payment_intent);
    const {data:balance,error}=await db.rpc("confirm_credit_topup",{p_user_id:uid,p_session_id:s.id,p_payment_intent:pi,p_credits:credits,p_unit_amount_pence:unitAmount,p_amount_pence:amount});
    if(error)throw error;
    const {data:u}=await db.auth.admin.getUserById(uid);
    if(u.user?.email){try{await sendEmail(u.user.email,"Your Hall Farm Gym extra credits are ready",`<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#18201c"><h1>${credits} extra ${credits===1?"credit":"credits"} added.</h1><p>You paid £${(amount/100).toFixed(2)}. Your purchased-credit balance is now ${balance??0}.</p><p>Purchased credits are separate from your monthly membership allowance and are not removed when that allowance resets. They can be used while you have an active membership.</p><p><a href="https://www.hallfarmgym.com/book">Book the gym</a> · <a href="https://www.hallfarmgym.com/account">View your account</a></p><p>The Hall Farm Gym</p></div>`)}catch(e){console.error("Top-up confirmation email",e)}}
   }
   if(s.metadata?.kind==="shop"&&s.payment_status==="paid"){
    const lines=await getStripe().checkout.sessions.listLineItems(s.id,{limit:100,expand:["data.price.product"]});
    const items=lines.data.map(x=>{
     const product=x.price?.product
     const meta=product&&typeof product!=="string"&&"metadata" in product?product.metadata:null
     return {description:x.description,quantity:x.quantity,amount_total:x.amount_total,currency:x.currency,
       section:s.metadata?.section||"gym",training_kind:meta?.training_kind,sessions:meta?.sessions}
    });
    const pi=objectId(s.payment_intent);
    const {error:oe}=await db.from("shop_orders").upsert({stripe_checkout_session_id:s.id,stripe_payment_intent_id:pi,customer_email:s.customer_details?.email||s.customer_email||null,amount_total:Number(s.amount_total||0),currency:String(s.currency||"gbp"),items},{onConflict:"stripe_checkout_session_id"});
    if(oe)throw oe;
   }
   if(s.metadata?.kind==="member_guest"&&s.payment_status==="paid"){const {data:hold}=await db.from("member_guest_holds").select("guest_count").eq("id",s.metadata.hold_id).maybeSingle();const guestCount=Number(hold?.guest_count||s.metadata?.guest_count||1);if(!Number.isInteger(guestCount)||guestCount<1||Number(s.amount_total)!==guestCount*500)throw new Error("Member guest payment amount did not match the booking");const pi=objectId(s.payment_intent);const {data:bid,error}=await db.rpc("confirm_member_guest_payment",{p_hold_id:s.metadata.hold_id,p_session_id:s.id,p_payment_intent:pi});if(error)throw error;const{data:b}=await db.from("bookings").select("starts_at,party_size,user_id").eq("id",bid).single();if(b){const{data:u}=await db.auth.admin.getUserById(b.user_id);if(u.user?.email){try{await sendEmail(u.user.email,"Hall Farm Gym booking confirmed",bookingEmail("member_guest",b.starts_at,b.party_size,"",false))}catch(e){console.error("guest booking email",e)}}}}
   if(s.metadata?.kind==="payg"&&s.payment_status==="paid"){
    const pi=typeof s.payment_intent==="string"?s.payment_intent:s.payment_intent?.id||null;
    const {data:bid,error}=await db.rpc("confirm_payg_booking",{p_session_id:s.id,p_payment_intent:pi});if(error)throw error;const{data:b}=await db.from("bookings").select("starts_at,party_size,user_id").eq("id",bid).single();if(b){const{data:u}=await db.auth.admin.getUserById(b.user_id);if(u.user?.email){try{await sendEmail(u.user.email,"Hall Farm Gym booking confirmed",bookingEmail("payg",b.starts_at,b.party_size))}catch(e){console.error("payg booking email",e)}}}
   }
   if(s.metadata?.kind==="membership"&&s.subscription){const sub=await getStripe().subscriptions.retrieve(typeof s.subscription==="string"?s.subscription:s.subscription.id);await syncSubscription(sub,false);const{data:contractPlan}=await db.from("membership_plans").select("name,price_pence,monthly_bookings,named_members").eq("code",s.metadata?.plan_code).maybeSingle();if(s.metadata?.capacity_hold_id){const {error:releaseError}=await db.from("membership_checkout_holds").delete().eq("id",s.metadata.capacity_hold_id).eq("stripe_checkout_session_id",s.id);if(releaseError)throw releaseError}const uid=s.metadata?.user_id;if(uid){const{data:u}=await db.auth.admin.getUserById(uid);if(u.user?.email){const planName=contractPlan?.name||"Hall Farm Gym",price=contractPlan?("£"+(contractPlan.price_pence/100).toFixed(2)):"your selected price",credits=contractPlan?.monthly_bookings||0;try{await sendEmail(u.user.email,"Your Hall Farm Gym membership contract",`<div style="font-family:Arial,sans-serif;max-width:650px;margin:auto;color:#18201c"><h1 style="font-family:Georgia,serif">Your membership is active.</h1><p><strong>${planName} membership · ${price} per month</strong><br>${credits} private gym credits each billing month.</p><p>This is a rolling monthly membership with no minimum term. It renews automatically each month until you cancel. Monthly membership credits reset to the plan allowance on each successful renewal and unused monthly credits do not roll over. Separately gifted credits and purchased extra credits are not removed by that reset.</p><p>You can cancel online from <a href="https://www.hallfarmgym.com/account">My Account</a> using Manage payments, or contact WrayFitness. Ordinary cancellation stops the next renewal and you keep access until the end of the paid period. There is no cancellation fee.</p><h2>14-day statutory cancellation period</h2><p>You requested that the membership service starts immediately. You normally have 14 days from the day after the contract was made to cancel the online membership without giving a reason. If you cancel after service has begun, we may deduct a reasonable amount for services actually supplied where the law permits.</p><p>To cancel during that period, email <a href="mailto:wrayfitness04@gmail.com">wrayfitness04@gmail.com</a> with a clear statement. You may write: “I give notice that I cancel my Hall Farm Gym membership”, followed by your name, account email, purchase date and the date of your notice.</p><p>Your accepted terms version is 2026-10-03. Keep this email for your records. The full terms are available at <a href="https://www.hallfarmgym.com/terms-of-service">hallfarmgym.com/terms-of-service</a>.</p><p><a href="https://www.hallfarmgym.com/book">Book a session</a> · <a href="https://www.hallfarmgym.com/account">My Account</a></p><p>Peter Wray trading as WrayFitness (sole trader), operator of The Hall Farm Gym<br>Facility owned by R. Wray &amp; Sons Ltd<br>The Hall, Norton Road, Stapleford, Lincoln, LN6 9JY<br>07376 246998 · wrayfitness04@gmail.com</p></div>`)}catch(e){console.error("membership welcome email",e)}}}}
  }else if(event.type==="checkout.session.expired"){
   const expired=event.data.object as any;
   if(expired.metadata?.kind==="membership"&&expired.metadata?.capacity_hold_id){const {error:releaseError}=await db.from("membership_checkout_holds").delete().eq("id",expired.metadata.capacity_hold_id).eq("stripe_checkout_session_id",expired.id);if(releaseError)throw releaseError}
  }else if(event.type==="customer.subscription.created"||event.type==="customer.subscription.updated"){
   await syncSubscription(event.data.object as any,false);
  }else if(event.type==="customer.subscription.deleted"){
   await syncSubscription(event.data.object as any,false);
  }else if(event.type==="invoice.paid"){
   const inv=event.data.object as any; const sid=invoiceSubscriptionId(inv);
   if(sid){const sub=await getStripe().subscriptions.retrieve(sid);await syncSubscription(sub,false);const {error}=await db.rpc("credit_paid_invoice",{p_subscription_id:sid,p_invoice_id:inv.id});if(error)throw error}
  }else if(event.type==="invoice.payment_failed"){
   const inv=event.data.object as any; const sid=invoiceSubscriptionId(inv);
   if(sid)await db.from("memberships").update({status:"past_due"}).eq("stripe_subscription_id",sid);
  }
  await db.rpc("finish_stripe_event",{p_event_id:event.id,p_success:true,p_error:null});return NextResponse.json({received:true});
 }catch(e){const message=e instanceof Error?e.message:"Webhook processing failed.";await db.rpc("finish_stripe_event",{p_event_id:event.id,p_success:false,p_error:message});return NextResponse.json({error:message},{status:500})}
}
