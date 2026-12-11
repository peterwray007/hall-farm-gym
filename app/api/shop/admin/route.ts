import {NextRequest,NextResponse} from "next/server";
import {adminClient,userClient} from "../../../../lib/supabase-server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const json=(value:any,status=200)=>NextResponse.json(value,{status,headers:{"Cache-Control":"no-store"}});
async function authorized(req:NextRequest){
 const token=req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];if(!token)return false;
 const {data,error}=await adminClient().auth.getUser(token);if(error||!data.user)return false;
 const check=await userClient(token).rpc("is_admin");return !check.error&&check.data===true;
}
export async function GET(req:NextRequest){
 try{if(!await authorized(req))return json({error:"Admin access required."},403);
 const db=adminClient();
 const [categories,products,orders]=await Promise.all([db.from("shop_categories").select("id,slug,name,active").order("sort_order"),db.from("shop_products").select("id,category_id,slug,name,price_pence,sizes,sort_order,active").order("sort_order"),db.from("shop_orders").select("id,created_at,customer_email,amount_total,currency,items").order("created_at",{ascending:false}).limit(100)]);
 if(categories.error||products.error||orders.error)throw new Error("Could not load admin data");
 return json({categories:categories.data,products:products.data,orders:orders.data});
 }catch(e){console.error("Shop admin load",e);return json({error:"Could not load admin data."},500)}
}
export async function POST(req:NextRequest){
 try{if(!await authorized(req))return json({error:"Admin access required."},403);
 const p=await req.json();const name=typeof p.name==="string"?p.name.trim():"";const slug=typeof p.slug==="string"?p.slug.trim():"";
 const price=p.price_pence,sort=p.sort_order;const sizes=p.sizes;
 if(!name||name.length>120||! /^[a-z0-9-]{1,80}$/.test(slug)||!Number.isInteger(price)||price<1||price>1000000||!Number.isInteger(sort)||sort<0||sort>10000||typeof p.active!=="boolean"||!Array.isArray(sizes)||sizes.length>20||sizes.some((s:any)=>typeof s!=="string"||!s.trim()||s.length>40)||typeof p.category_id!=="string"||! /^[0-9a-f-]{36}$/i.test(p.category_id))return json({error:"Please check the product details."},400);
 const db=adminClient();const cat=await db.from("shop_categories").select("id").eq("id",p.category_id).maybeSingle();if(cat.error||!cat.data)return json({error:"Invalid category."},400);
 const values={name,slug,category_id:p.category_id,price_pence:price,sort_order:sort,active:p.active,sizes:sizes.map((s:string)=>s.trim())};
 let result;if(p.id){if(typeof p.id!=="string"||! /^[0-9a-f-]{36}$/i.test(p.id))return json({error:"Invalid product."},400);result=await db.from("shop_products").update(values).eq("id",p.id).select("id").single()}else{result=await db.from("shop_products").insert(values).select("id").single()}
 if(result.error)return json({error:"Could not save. Check that the product code is unique."},400);return json({ok:true});
 }catch(e){console.error("Shop admin save",e);return json({error:"Could not save product."},500)}
}