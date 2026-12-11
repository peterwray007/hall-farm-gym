import {NextRequest,NextResponse} from "next/server";
import Stripe from "stripe";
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
  const {data:products,error}=await db.from("shop_products").select("id,name,price_pence,sizes,active,category_id").in("id",ids).eq("active",true);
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
   const label=size?p.name+" · "+size:p.name;
   lines.push({price_data:{currency:"gbp",unit_amount:p.price_pence,product_data:{name:label}},quantity});
   summary.push({id:p.id,name:p.name,quantity,size:size||null,unit_amount:p.price_pence});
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