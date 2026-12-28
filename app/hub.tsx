"use client"
import Link from "next/link"
import {useState,useRef,useEffect} from "react"
import {groupPacks,groupPrice} from "../lib/group-pricing"
import {monthlyFee,feeLabel,mornings,times} from "../lib/morning-pass"
import "./hub.css"

const links=[["/","Home"],["/personal-training","Personal training"],["/groups","Groups"],["/calendar","Calendar"],["/memberships","Private gym memberships"]]
const slides=[
 ["Private gym in Lincolnshire","Hall Farm Gym","Stapleford","Book the gym for yourself or bring a training partner. You’ll have both the weights room and the cardio room to yourselves.","How to join","/memberships",""],
 ["WrayFitness  /  Peter Wray","Training for","longevity.","I’m Peter. I coach people here on the farm, from their first session with weights to training for a sport.","Explore personal training","/personal-training","longevity"],
 ["GymPod  /  Memberships","How to","join.","Open the GymPod app and tap Memberships. Find Stapleford – Hall Farm Gym or scroll down for joint memberships.","See joining guide","/memberships","join"]
]
function Poster({name}:{name:string}){
 return <a className="posterLink" href={'/training/'+name+'.webp'} target="_blank" rel="noopener"><img src={'/training/'+name+'.webp'} alt={name==="join"?"How to join Hall Farm Gym in GymPod. Open full size.":"WrayFitness training for longevity poster. Open full size."}/></a>
}
function Home(){
 const [index,set]=useState(0)
 const [label,title,em,copy,cta,url,poster]=slides[index]
 const start=useRef(0)
 return <><section className={'farmSlide '+(poster?'withArt':'')} aria-label="Hall Farm Gym highlights" onTouchStart={e=>start.current=e.touches[0].clientX} onTouchEnd={e=>{const dx=e.changedTouches[0].clientX-start.current;if(Math.abs(dx)>65)set((index+(dx<0?1:2))%3)}}>
 <div className="farmInner" aria-live="polite">
 <div><div className="kicker">{label}</div><h1>{title}<br/><em>{em}</em></h1><p>{copy}</p>
 <a className="farmBtn" href={url}>{cta} <span>↗</span></a></div>
 {poster&&<Poster name={poster}/>}</div>
 <div className="slideBar"><div className="segments">{slides.map(([name],i)=><button key={name} onClick={()=>set(i)} aria-label={name} aria-current={index===i}/>)}</div>
 <small>0{index+1} &nbsp; / &nbsp; 03</small>
 <button aria-label="Previous slide" onClick={()=>set((index+2)%3)}>←</button><button aria-label="Next slide" onClick={()=>set((index+1)%3)}>→</button></div>
 </section><div className="farmOptions">{[1,2,4].map((n,i)=><a key={n} href={links[n][0]}><small>{["One-to-one & joint","7am, 8am & 4pm","Book through GymPod"][i]}</small><div>{links[n][1]} <span>↗</span></div></a>)}</div></>
}
const notice="Please wait for Peter to confirm your booking before paying."
function Pass(){
 return <div className="morningPass">
 <div className="passHead"><strong>Rolling monthly group pass</strong><b>{feeLabel}</b></div>
 <p>Choose from nine strength and conditioning sessions across three days each week. Train as often as you like and switch times from week to week.</p>
 {monthlyFee!==null&&<p className="passValue">At 12 visits in a month, that’s <b>£{(monthlyFee/12).toFixed(2)} per session</b> on average. At 15 visits, you save <b>£{groupPrice(1200,15)/100-monthlyFee}</b> compared with the 15-session pack.</p>}
 <div className="passFine">Once arranged with Peter, the pass rolls monthly until cancelled. Please reserve your place for each session. Each group has six places, subject to availability.</div>
 <a href="/calendar?session=monthly">Request a monthly pass →</a>
 </div>
}
function Planner(){
 const [choice,set]=useState("")
 const [sent,review]=useState("")
 const [busy,setBusy]=useState(false)
 const latest=useRef(0)
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault()
  if(busy||sent==="ok")return
  const id=++latest.current
  const body=JSON.stringify({...Object.fromEntries(new FormData(e.currentTarget)),choice,pass})
  setBusy(true)
  review("")
  try{
   const r=await fetch("/api/training",{method:"POST",headers:{"Content-Type":"application/json"},body})
   if(id===latest.current)review(r.ok&&(await r.json()).ok?"ok":"failed")
  }catch{if(id===latest.current)review("failed")}
  finally{setBusy(false)}
 }
 const [pass,setPass]=useState(false)
 function choose(value:string){
   latest.current++;set(value);review("")
   requestAnimationFrame(()=>{
     if(value==="PT"||!value) document.getElementById("bookingTitle")?.focus()
     else document.getElementById("request")?.scrollIntoView({block:"nearest"})
   })
 }
 useEffect(()=>{
  const session=new URLSearchParams(location.search||location.hash.split("?")[1]).get("session")
  if(session==="pt")choose("PT")
  if(session==="monthly")setPass(true)
 },[])
 const pt=choice==="PT"
 return <div className="farmPanel bookingPanel">
 <h1 id="bookingTitle" tabIndex={-1}>{pt?"Personal training":"Training calendar"}</h1>
 {pt?<><p>I arrange one-to-one and joint PT separately from the group timetable. Tell me which days and times work for you and I’ll get back to you with my availability.</p>
 <button className="farmText" onClick={()=>choose("")}>← View group times</button></>:<>
 <div className="ptInvite">
 <div><h2>Personal training</h2><p>One-to-one and joint PT times are flexible. Tell me when you’d like to train, even if it’s outside the group timetable.</p></div>
 <button className="farmBtn" onClick={()=>{setPass(false);choose("PT")}}>Enquire about PT</button>
 </div>
 <h2>Group sessions only</h2>
 <p className="groupIntro">Strength &amp; conditioning · Start date to be confirmed</p>
 <div className="farmTimes">{mornings.map(day=><div key={day} className="dayPair"><b>{day}</b><div>{times.map(time=>{
 const slot=day+" at "+time
 return <button key={time} aria-label={slot+" · Strength and conditioning"} aria-pressed={choice===slot} onClick={()=>choose(slot)}>{time}</button>
 })}</div></div>)}</div>
 <label className="passCheck"><input type="checkbox" checked={pass} onChange={e=>{setPass(e.target.checked);if(choice==="PT")set("");review("")}}/>Rolling monthly group pass · {feeLabel}</label>
 {pass&&<p className="passInfo">Choose any of the nine weekly sessions, subject to availability. Peter will confirm your place and arrange the rolling monthly payment with you.</p>}
 </>}
 <aside>{notice} Sending an enquiry doesn’t reserve a place.</aside>
 {choice&&<form key={choice} id="request" onSubmit={submit}>
 {!pt&&<h2>{choice} · Strength &amp; conditioning</h2>}
 {choice!=="PT"&&pass&&<p>Rolling monthly group pass · {feeLabel}</p>}
 {choice==="PT"&&<><label>Session<select name="session"><option>One-to-one</option><option>Joint</option></select></label><label>Preferred days and times<input name="time" maxLength={200} placeholder="e.g. Tuesday evenings or Saturday mornings" required/></label></>}
 <label>Name<input required name="name" maxLength={100}/></label><label>Phone<input required type="tel" name="phone" minLength={7} maxLength={30}/></label><label>Email<input required type="email" name="email" maxLength={254}/></label><label>Training goals (optional)<input name="goals" maxLength={500}/></label>
 <button className="farmBtn" disabled={busy||sent==="ok"}>{busy?"Sending…":sent==="ok"?"Enquiry sent":"Send enquiry"}</button>
 <p role="status">{sent==="ok"?"Thanks. I’ll be in touch to confirm availability. Please wait for confirmation before paying.":sent==="failed"?<>I couldn’t confirm delivery. Please <a className="farmText" href="https://wa.me/447376246998">message me on WhatsApp</a> or email wrayfitness04@gmail.com.</>:null}</p></form>}
 </div>
}
function Detail({page}:{page:string}){
 const join=page==="/memberships",pt=page==="/personal-training"
 return <section className={join?"farmDetail gymJoin":"farmDetail"}><div><div className="kicker">{join?"GymPod":pt?"WrayFitness · Peter Wray":"WrayFitness · Stapleford"}</div>
 <h1>{join?"Private gym memberships":pt?"Personal training":"Group training"}</h1>
 {join?<><p>When you book Hall Farm Gym, both the weights room and the cardio room are yours for the whole session. Train solo or with a partner, without sharing the space with anyone else.</p>
 <h2>How GymPod works</h2>
 <p>GymPod is the app you use to join and book the gym. The £40 individual membership gives you 10 credits each month. Choose an available time in the app and use one credit to reserve the gym.</p>
 <h2>How to join</h2><ol><li>Open GymPod and tap <b>Memberships</b>.</li><li>For an individual membership, select <b>Stapleford – Hall Farm Gym</b>.</li><li>For joint membership, scroll down to <b>Joint Memberships</b> and select the Hall Farm Gym option.</li></ol><a className="farmBtn" href="/training/join.webp">Open full guide ↗</a></>:<>
 {pt?<><p>I’m Peter Wray. We’ll start with a chat about what you want to do more easily, whether that’s getting back into sport or keeping up with the kids. Then I’ll show you how to train for it here at Hall Farm.</p><p>BSc (Hons) Strength &amp; Conditioning<br/>Level 3 Personal Trainer · Level 2 Gym Instructor</p><div className="farmRate">One-to-one <b>£40</b></div><div className="farmRate">Joint session <b>£50 for two</b></div></>:<>
 <p>We’ll start with strength work using weights, then finish with a short conditioning circuit. I keep groups to six so I can adjust the weight and pace for each of you.</p>
 <div className="farmMorning"><b>Strength &amp; conditioning · 7am, 8am &amp; 4pm</b><br/>Monday, Wednesday and Friday · Start date to be confirmed</div>
 <Pass/><h2 className="packTitle">Single sessions &amp; packs</h2><table className="packList"><thead><tr><th>Sessions</th><th>Per session</th><th>Total per person</th></tr></thead><tbody>
 {groupPacks.map(n=><tr key={n}><td>{n}</td><td>£{(groupPrice(1200,n)/100/n).toFixed(2).replace(/\.00$/,'')}</td><td>£{groupPrice(1200,n)/100}</td></tr>)}
 </tbody></table></>}
 <a className="farmBtn" href={pt?"/calendar?session=pt":"/calendar"}>{pt?"Request a time":"Choose a session"}</a><div className="farmNote">{notice}</div></>}</div>
 {pt||join?<Poster name={join?"join":"longevity"}/>:<figure className="farmCoach"><img src="/training/peter.webp" alt="Peter Wray in front of the original fireplace at Hall Farm Gym"/><figcaption><b>Peter Wray</b> · Your coach<br/>BSc (Hons) Strength &amp; Conditioning</figcaption></figure>}</section>
}
export default function Hub({page}:{page:string}){
 const [menu,open]=useState(false)
 return <div className="farm"><div className="farmTop"><a href="/"><img src="/hall-farm-gym-logo.webp" alt="Hall Farm Gym"/></a>
 <div className={'farmLinks '+(menu?'expanded':'')}>{links.map(([href,name])=><a key={href} aria-current={page===href?"page":undefined} href={href}>{name}</a>)}</div>
 <Link className="farmShop" href="/shop" target="_self" prefetch={false}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 8h16l1 13H3zM8 10V6a4 4 0 018 0v4"/></svg>Shop</Link><button className="farmMenu" aria-expanded={menu} onClick={()=>open(!menu)}>{menu?"Close":"Menu"}</button></div>
 {page==="/"?<Home/>:page==="/calendar"?<Planner/>:<Detail page={page}/>}
 <div className="farmBottom"><a href="https://wa.me/447376246998">Message Peter · 07376 246998</a><a href="mailto:wrayfitness04@gmail.com">wrayfitness04@gmail.com</a></div></div>
}
