import {groupPurchasesEnabled,validPack,groupPrice,groupLabel} from "../../../../lib/group-pricing";
import {NextRequest,NextResponse} from "next/server";
import Stripe from "stripe";
import {ptPrice,ptSessions} from "../../../../lib/pt-pricing";
import {adminClient} from "../../../../lib/supabase-server";
export const runtime="nodejs";
const SITE=process.env.NEXT_PUBLIC_SITE_URL||"https://www.hallfarmgym.com";

export async function POST(req:NextRequest){
 try{
  if(!process.env.STRIPE_SECRET_KEY)throw new Error("Stripe is not configured");
  const body=await req.json();
  const raw=Array.isArray(body?.items)?body.items:[];
  const requestedSection=body?.section;
  if(requestedSection!==undefined&&requestedSection!=="gym"&&requestedSection!=="wrayfitness")return NextResponse.json({error:"Invalid shop section."},{status:400});
  if(raw.length<1||raw.length>20)return NextResponse.json({error:"Choose at least one shop item."},{status:400});
  if(raw.some((x:any)=>!x||typeof x.id!=="string"||! /^[0-9a-f-]{36}$/i.test(x.id)))return NextResponse.json({error:"Invalid shop item."},{status:400});
  const ids=[...new Set(raw.map((x:any)=>x.id))];
  if(ids.length!==raw.length)return NextResponse.json({error:"Duplicate shop item."},{status:400});
  const db=adminClient();
  const {data:products,error}=await db.from("shop_products").select("id,name,slug,price_pence,sizes,active,category_id").in("id",ids).eq("active",true);
  if(error)throw error;
  const map=new Map((products||[]).map((p:any)=>[p.id,p]));
  const {data:cats,error:ce}=await db.from("shop_categories").select("id,slug").in("id",[...new Set((products||[]).map(p=>p.category_id))]).eq("active",true);
  if(ce)throw ce;
  const categoryMap=new Map((cats||[]).map(c=>[c.id,c.slug]));
  const sections=new Set<string>();
  const lines:any[]=[];const summary:any[]=[];
  for(const item of raw){
   const p:any=map.get(String(item.id||""));const quantity=Number(item.quantity);
   if(!p||!Number.isInteger(quantity)||quantity<1||quantity>10)return NextResponse.json({error:"One of the shop items is invalid."},{status:400});
   const slug=categoryMap.get(p.category_id);if(!slug)return NextResponse.json({error:"This item is unavailable."},{status:400});
   const section=slug==="wrayfitness"?"wrayfitness":"gym";sections.add(section);
   if(requestedSection&&requestedSection!==section)return NextResponse.json({error:"Please check out each shop separately."},{status:400});
   const sizes=Array.isArray(p.sizes)?p.sizes:[];const size=sizes.length?String(item.size||""):"";
   if(sizes.length&&!sizes.includes(size))return NextResponse.json({error:"Choose a valid size for "+p.name+"."},{status:400});
   const people=item.people===undefined?1:item.people;
   const isPT=section==="wrayfitness"&&ptSessions(p.slug)>0;
   if((people!==1&&people!==2)||(!isPT&&people!==1))return NextResponse.json({error:"Invalid number of people for this item."},{status:400});
   const group=section==="wrayfitness"&&p.slug==="group-session";
   if(group&&!groupPurchasesEnabled)return NextResponse.json({error:"Group training is currently enquiry-only. Please contact Peter to arrange a session."},{status:400});
   const pack:unknown=item.pack===undefined?1:item.pack;
   if(!validPack(pack)||(!group&&pack!==1))return NextResponse.json({error:"Invalid session package."},{status:400});
   const unit=group?groupPrice(p.price_pence,pack):isPT?ptPrice(p.price_pence,p.slug,people):p.price_pence;
   const label=group?groupLabel(pack):p.name+(size?" · "+size:"")+(isPT?(people===2?" · 2 people":" · 1 person"):"");
   lines.push({price_data:{currency:"gbp",unit_amount:unit,product_data:{name:label,...(group||isPT?{metadata:{
    training_kind:group?"group":people===2?"joint":"solo",
    sessions:String(group?pack:ptSessions(p.slug))
   }}:{})}},quantity});
   summary.push({id:p.id,name:label,quantity,size:size||null,people,unit_amount:unit});
  }
  if(sections.size!==1)return NextResponse.json({error:"Please check out each shop separately."},{status:400});
  const section=[...sections][0];
  const stripe=new Stripe(process.env.STRIPE_SECRET_KEY);
  const session=await stripe.checkout.sessions.create({
   mode:"payment",
   allow_promotion_codes:true,
   line_items:lines,
   success_url:SITE+"/shop/success?session_id={CHECKOUT_SESSION_ID}",
   cancel_url:SITE+"/shop?checkout=cancelled&section="+section,
   metadata:{kind:"shop",section,items:JSON.stringify(summary).slice(0,480)},
   payment_intent_data:{metadata:{kind:"shop",section}}
  });
  return NextResponse.json({url:session.url});
 }catch(e){console.error("Shop checkout failed",e);return NextResponse.json({error:"Could not start shop checkout. Please try again."},{status:500})}
}