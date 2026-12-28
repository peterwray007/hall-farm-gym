"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {supabase} from "../../lib/supabase";
import "./store.css";
import {feeLabel} from "../../lib/morning-pass";
import {ptPrice,ptSessions} from "../../lib/pt-pricing";
import {groupPacks,groupPrice,groupLabel,type GroupPack} from "../../lib/group-pricing";
type Category={id:string;slug:string;name:string;sort_order:number};
type Product={id:string;category_id:string;slug:string;name:string;price_pence:number;sizes:string[];sort_order:number};
type CartLine={qty:number;pack?:GroupPack;size?:string;people?:1|2};
type Section="gym"|"wrayfitness";
const money=(p:number)=>"£"+(p/100).toFixed(2);
export default function Shop(){
 const[categories,setCategories]=useState<Category[]>([]),[products,setProducts]=useState<Product[]>([]),[cart,setCart]=useState<Record<string,CartLine>>({}),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[msg,setMsg]=useState(""),[section,setSection]=useState<Section>("gym");
 useEffect(()=>{const query=new URLSearchParams(location.search);if(query.get("section")==="wrayfitness")setSection("wrayfitness");if(query.get("checkout")==="cancelled")setMsg("Checkout cancelled. No payment was taken.");(async()=>{try{const sb=supabase();const[c,p]=await Promise.all([sb.from("shop_categories").select("id,slug,name,sort_order").eq("active",true).order("sort_order"),sb.from("shop_products").select("id,category_id,slug,name,price_pence,sizes,sort_order").eq("active",true).order("sort_order")]);if(c.error||p.error)throw new Error();setCategories((c.data||[]) as Category[]);setProducts((p.data||[]) as Product[])}catch{setMsg("Could not load the shop. Please refresh and try again.")}finally{setLoading(false)}})()},[]);
 const review=useRef<HTMLDialogElement>(null);
 const sectionOf=(p:Product)=>categories.find(c=>c.id===p.category_id)?.slug==="wrayfitness"?"wrayfitness":"gym";
 const visible=categories.filter(c=>(c.slug==="wrayfitness") === (section==="wrayfitness"));
 const selected=useMemo(()=>products.filter(p=>(cart[p.id]?.qty||0)>0&&(categories.find(c=>c.id===p.category_id)?.slug==="wrayfitness")===(section==="wrayfitness")),[products,cart,categories,section]);
 const [groupPeople,setGroupPeople]=useState(1);
 function setHeadcount(p:Product,n:number){
  setGroupPeople(n);
  setCart(x=>x[p.id]?.qty?{...x,[p.id]:{...x[p.id],qty:n}}:x);
 }
 function addTraining(p:Product){
  setCart(x=>({...x,[p.id]:{...x[p.id],qty:isGroup(p)?groupPeople:1}}));
 }
 const [ptCount,setPtCount]=useState(1);
 const isPT=(p:Product)=>sectionOf(p)==="wrayfitness"&&ptSessions(p.slug)>0;
 const ptOptions=products.filter(isPT).sort((a,b)=>ptSessions(a.slug)-ptSessions(b.slug));
 const activePT=ptOptions.find(p=>ptSessions(p.slug)===ptCount)??ptOptions[0];
 const solo=ptOptions.find(p=>p.slug==="pt-single");
 function choosePT(next:Product){
  if(!activePT||activePT.id===next.id)return;
  setPtCount(ptSessions(next.slug));
  setCart(prev=>{
   const updated={...prev};
   updated[next.id]=prev[activePT.id]??{qty:0};
   delete updated[activePT.id];
   return updated;
  });
 }
 const peopleFor=(p:Product)=>isPT(p)?cart[p.id]?.people||1:1;
 const isGroup=(p:Product)=>sectionOf(p)==="wrayfitness"&&p.slug==="group-session";
 const packFor=(p:Product)=>cart[p.id]?.pack??1;
 function choosePack(p:Product,pack:GroupPack){
  setCart(x=>({...x,[p.id]:{...x[p.id],qty:x[p.id]?.qty||0,pack}}));
 }
 const unitPrice=(p:Product)=>isGroup(p)?groupPrice(p.price_pence,packFor(p)):isPT(p)?ptPrice(p.price_pence,p.slug,peopleFor(p)):p.price_pence;
 const total=selected.reduce((sum,p)=>sum+(cart[p.id]?.qty||0)*unitPrice(p),0);
 function choosePeople(p:Product,people:1|2){setCart(x=>({...x,[p.id]:{...x[p.id],qty:x[p.id]?.qty||0,people}}))}
 function add(p:Product){setCart(x=>({...x,[p.id]:{...x[p.id],qty:Math.min(10,(x[p.id]?.qty||0)+1),size:x[p.id]?.size||p.sizes?.[0]}}))}
 function remove(p:Product){setCart(x=>{const q=(x[p.id]?.qty||0)-1;const n={...x};if(q<=0)n[p.id]={...n[p.id],qty:0};else n[p.id]={...n[p.id],qty:q};return n})}
 function removeLine(p:Product){setCart(x=>({...x,[p.id]:{...x[p.id],qty:0}}))}
 function choose(s:Section){setSection(s);setMsg("");const url=new URL(location.href);url.searchParams.delete("checkout");if(s==="wrayfitness")url.searchParams.set("section",s);else url.searchParams.delete("section");history.replaceState(null,"",url)}
 async function checkout(){if(!selected.length||busy)return;setBusy(true);setMsg("");try{const items=selected.map(p=>({id:p.id,quantity:cart[p.id].qty,size:cart[p.id].size||null,people:peopleFor(p),pack:isGroup(p)?packFor(p):undefined}));const r=await fetch("/api/shop/checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({items,section})});const j=await r.json();if(!r.ok||!j.url)throw new Error(j.error||"Could not start checkout.");location.href=j.url}catch(e){setMsg(e instanceof Error?e.message:"Could not start checkout.");setBusy(false)}}
 function count(s:Section){return products.filter(p=>sectionOf(p)===s).reduce((n,p)=>n+(cart[p.id]?.qty||0),0)}
 return <main><section className="shop-page new-store"><div className="store-brand"><img src="/hall-farm-gym-logo.webp" alt="Hall Farm Gym" width="120" height="60"/><h1>Shop</h1><p className="shop-intro"><a href="/">← Hall Farm Gym</a></p></div>
 <div className="store-switch" aria-label="Shop sections">{(["gym","wrayfitness"] as Section[]).map(s=><button key={s} type="button" aria-pressed={section===s} disabled={busy} onClick={()=>choose(s)}><svg className="store-tab-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{s==="gym"?<><path d="M4 7h16l1 14H3L4 7Z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/></>:<><path d="m6.5 17.5 11-11M4 14l6 6M14 4l6 6M2 16l6 6M16 2l6 6"/></>}</svg><strong>{s==="gym"?"Fridge":"PT & groups"}</strong><span>{s==="gym"?"Drinks, snacks & clothing":"WrayFitness"}</span>{count(s)>0&&<small>{count(s)} in basket</small>}</button>)}</div>
 {section==="wrayfitness"&&<p className="store-note">Please wait for Peter to confirm your booking before paying. <a href="/calendar"><u>Request a session</u></a></p>}
 {section==="wrayfitness"&&<a className="store-pass" href="/calendar?session=monthly"><strong>Rolling monthly group pass · {feeLabel}</strong><span>Nine strength and conditioning sessions a week · 7am, 8am and 4pm on Monday, Wednesday and Friday. Renews monthly until cancelled. Places subject to availability.</span><u>Request a pass →</u></a>}
 {loading&&<p>Loading the shop…</p>}{!loading&&visible.length===0&&!msg&&<p>No items available at the moment.</p>}
 {!loading&&visible.map(cat=><section className="shop-category" key={cat.id}><div className="shop-category-head"><h2>{cat.slug==="wrayfitness"?"Training sessions":cat.name}</h2></div><div className="shop-grid">{products.filter(p=>p.category_id===cat.id&&(!isPT(p)||p===activePT)).map(p=>{const line=cart[p.id],qty=line?.qty||0;const sessions=isPT(p)?ptSessions(p.slug):0;const people=peopleFor(p);const singlePrice=sessions&&solo?ptPrice(solo.price_pence,solo.slug,people):0;const unit=unitPrice(p);const pack=packFor(p);return <article className={sessions||isGroup(p)?"shop-product training-card":"shop-product"} key={sessions?"personal-training":p.id}><div className="store-product-info"><h3>{isGroup(p)?"Group training":sessions?"Personal training":p.name}</h3><strong aria-live="polite">{money(unit)}{p.slug==="group-session"&&<small> / person</small>}{sessions>0&&people===2&&<small> total for two · {money(unit/2)} each</small>}</strong>{isGroup(p)&&<p className="store-detail" aria-live="polite">{pack===1?"Single session":money(unit/pack)+" per session · save "+money(pack*p.price_pence-unit)}</p>}{sessions===1&&<p className="store-detail">45-minute {people===2?"joint":"1-to-1"} session</p>}{sessions>1&&<p className="store-detail">{money(unit/sessions)} per session{sessions*singlePrice>unit?" · save "+money(sessions*singlePrice-unit):""}</p>}</div>
 {isGroup(p)&&<div className="store-pt-people" role="group" aria-label="Group sessions per person">
  <span>Sessions per person</span>
  <div>{groupPacks.map(n=><button type="button" key={n} style={{minWidth:44}} aria-label={groupLabel(n)} aria-pressed={pack===n} disabled={busy} onClick={()=>choosePack(p,n)}>{n}{n===15&&<span className="best-value">Best value</span>}</button>)}</div>
 </div>}
 {sessions>0&&<div className="store-pt-people" role="group" aria-label="Personal training sessions">
  <span>Number of sessions</span>
  <div>{ptOptions.map(option=><button type="button" key={option.id} style={{minWidth:44}} aria-label={option.name} aria-pressed={option.id===p.id} disabled={busy} onClick={()=>choosePT(option)}>{ptSessions(option.slug)}{ptSessions(option.slug)===12&&<span className="best-value">Best value</span>}</button>)}</div>
 </div>}
 {sessions>0&&<div className="store-pt-people" role="group" aria-label={"People attending "+p.name}><span>People per session</span><div>{([1,2] as const).map(n=><button type="button" key={n} aria-pressed={people===n} disabled={busy} onClick={()=>choosePeople(p,n)}>{n===1?"1 person":"2 people"}</button>)}</div></div>}
 {isGroup(p)&&<div className="store-pt-people" role="group" aria-label="Group size">
  <span>Number of people</span>
  <div className="group-count">
   <button type="button" disabled={busy||groupPeople<=1} onClick={()=>setHeadcount(p,groupPeople-1)} aria-label="Remove one person">−</button>
   <span aria-live="polite">{groupPeople}</span>
   <button type="button" disabled={busy||groupPeople>=10} onClick={()=>setHeadcount(p,groupPeople+1)} aria-label="Add one person">+</button>
  </div>
 </div>}
 {p.sizes?.length>0&&<label>Size<select disabled={busy} value={line?.size||p.sizes[0]} onChange={e=>setCart(x=>({...x,[p.id]:{...x[p.id],qty:x[p.id]?.qty||0,size:e.target.value}}))}>{p.sizes.map(s=><option key={s}>{s}</option>)}</select></label>}
 {sessions||isGroup(p)?<button className="primary training-add" type="button" disabled={busy||qty>0} onClick={()=>addTraining(p)}>
  {qty?"✓ In basket":"Add to basket"} · {money(unit*(isGroup(p)?groupPeople:1))}
 </button>:<div className="shop-qty"><button type="button" className="secondary" onClick={()=>remove(p)} disabled={qty===0||busy} aria-label={"Remove one "+p.name}>−</button><span aria-live="polite">{qty}</span><button type="button" className="primary" disabled={qty>=10||busy} onClick={()=>add(p)} aria-label={"Add one "+p.name}>+</button></div>}</article>})}</div>
 {cat.slug==="wrayfitness"&&<a className="training-contact" href="https://wa.me/447376246998?text=Hi%20Peter%2C%20I%27d%20like%20to%20ask%20about%20training%20at%20Hall%20Farm%20Gym." target="_blank" rel="noopener noreferrer">
 <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true"><path d="M4 17a10 10 0 1 1 4 4l-6 1z"/><path d="M8 7c0 5 4 9 9 9l1-3-3-1-1 1c-1.5-.5-2.5-1.5-3-3l1-1-1-3z"/></svg>
 Enquire on WhatsApp</a>}
 </section>)}
 {msg&&<p role="status" className="bookingmessage store-status">{msg}</p>}
 {selected.length>0&&<div className="shop-cart"><div><span>{count(section)} {count(section)===1?"item":"items"} · {section==="gym"?"Gym Shop":"WrayFitness"}</span><strong>{money(total)}</strong></div><button type="button" className="primary" disabled={busy} onClick={()=>{setMsg("");review.current?.showModal();review.current?.querySelector<HTMLElement>("#store-review-title")?.focus({preventScroll:true})}}>Review basket</button></div>}
 <dialog ref={review} className="store-review" aria-labelledby="store-review-title" onCancel={e=>{if(busy)e.preventDefault()}}>
 <div className="store-review-heading"><h2 id="store-review-title" tabIndex={-1}>Your basket</h2><button type="button" className="store-close" aria-label="Close basket" disabled={busy} onClick={()=>review.current?.close()}><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div>
 <p className="store-review-section">{section==="gym"?"Gym Shop":"WrayFitness"}</p>
 {selected.length===0?<p className="store-empty">Your basket is empty.</p>:<ul className="store-review-list">{selected.map(p=><li key={p.id}><div className="store-review-item"><strong>{cart[p.id].qty} × {isGroup(p)?groupLabel(packFor(p)):p.name}</strong>{isPT(p)&&<small>{peopleFor(p)===2?"2 people per session":"1 person per session"}</small>}{cart[p.id].size&&<small>Size: {cart[p.id].size}</small>}</div><div className="store-review-item-end"><strong>{money(unitPrice(p)*cart[p.id].qty)}</strong><button type="button" className="store-remove" disabled={busy} aria-label={"Remove "+p.name+" from basket"} onClick={()=>removeLine(p)}>Remove</button></div></li>)}</ul>}
 <div className="store-review-total" aria-live="polite"><span>Total</span><strong>{money(total)}</strong></div>
 {section==="wrayfitness"&&selected.length>0&&<p className="store-detail store-review-note">Please wait for Peter to confirm your booking before paying.</p>}
 {msg&&<p role="status" className="bookingmessage">{msg}</p>}
 <button type="button" className="primary store-pay" disabled={!selected.length||busy} onClick={checkout}>{busy?"Opening checkout…":"Pay now · "+money(total)}</button>
 <button type="button" className="store-pay store-continue" disabled={busy} onClick={()=>review.current?.close()}>Continue shopping</button>
 <p className="store-secure store-review-secure"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg> Secure checkout powered by Stripe</p>
 </dialog>
 <p className="store-secure"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg> Secure payments by Stripe</p></section></main>
}