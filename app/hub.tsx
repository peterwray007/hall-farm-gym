"use client"
import TrainingLogos from "./TrainingLogos"
import Link from "next/link"
import {useState,useRef,useEffect} from "react"
import {groupPacks,groupPrice} from "../lib/group-pricing"
import "./hub.css"

const links=[["/","Home"],["/personal-training","Personal training"],["/groups","Groups"],["/calendar","Enquire today"],["/memberships","Private gym memberships"],["/#workout-gallery","Workout gallery"]]
function Poster({name}:{name:string}){
 return <a className="posterLink" href={'/training/'+name+'.webp'} target="_blank" rel="noopener"><img src={'/training/'+name+'.webp'} alt={name==="join"?"How to join Hall Farm Gym in GymPod. Open full size.":"WrayFitness training for longevity poster. Open full size."}/></a>
}
const workouts = [
 ["squat","Barbell squat","Legs"],
 ["rowing","Rowing","Conditioning"],
 ["treadmill-run","Treadmill running","Conditioning"],
 ["lateral-raises","Lateral raises","Shoulders"],
 ["ball-slams","Ball slams","Conditioning"],
 ["landmine-press","Landmine press","Shoulders"],
 ["rdl","Romanian deadlift","Legs"],
 ["ropes","Battle ropes","Conditioning"],
 ["incline-press","Incline dumbbell press","Chest"],
 ["rows","Barbell row","Back"],
 ["skierg","SkiErg","Conditioning"],
 ["overhead-press","Overhead press","Shoulders"],
 ["face-pull","Cable face pull","Shoulders"],
 ["bench-press","Bench press","Chest"],
 ["pushdowns","Triceps pushdown","Arms"],
 ["cable-curls","Cable curls","Arms"],
 ["calf-raises","Calf raises","Legs"],
 ["curls","Alternating curls","Arms"]
]

const workoutGroups = ["Chest","Back","Shoulders","Legs","Arms","Conditioning"]

function WorkoutGallery(){
 const [filter,setFilter] = useState("All")
 const [active,setActive] = useState("")
 const current = useRef<HTMLVideoElement | null>(null)
 return <section className="workoutGallery" id="workout-gallery" aria-labelledby="workout-title">
  <h2 id="workout-title">Workout gallery</h2>
  <div className="workoutFilters" role="group" aria-label="Filter workouts">
   {["All",...workoutGroups].map(name=><button key={name} type="button"
    aria-pressed={filter===name} onClick={()=>{
     if(filter===name)return
     current.current?.pause()
     setActive("")
     setFilter(name)
    }}>{name}</button>)}
  </div>
  {(filter==="All"?workoutGroups:[filter]).map(group=><div key={group} style={{marginBottom:32}}>
   {filter==="All"&&<h3 style={{fontSize:"clamp(20px,2.5vw,28px)",margin:"0 0 16px"}}>{group}</h3>}
   <div className="workoutGrid">
   {workouts.filter(w=>w[2]===group).map(([slug,title])=>{
    const playing = active===slug
    const base = "/training/workouts/"+slug
    return <button key={slug} type="button" aria-label={(playing?"Pause ":"Play ")+title}
     onClick={e=>{
      const video=e.currentTarget.querySelector("video")!
      if(!video.paused){video.pause();return}
      if(current.current!==video) current.current?.pause()
      current.current=video
      video.play().catch(err=>{if(err.name!=="AbortError") window.location.assign(base+".mp4")})
     }}>
     <video muted playsInline loop preload="none" poster={base+".jpg"} src={base+".mp4"}
      aria-hidden="true" onPlay={()=>setActive(slug)} onPause={()=>setActive(s=>s===slug?"":s)}/>
     <span><svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
      <path d={playing?"M6 5h4v14H6zM14 5h4v14h-4z":"M7 4l13 8-13 8z"}/>
     </svg>{title}</span>
    </button>
   })}
   </div>
  </div>)}
 </section>
}
function Home(){
 const [index,set]=useState(0)
 const start=useRef(0)
 const slides = [
  {poster:"longevity",label:"Personal training with Peter Wray"},
  {photo:"strength-room",label:"Squat rack, dumbbells and SkiErg in the strength room"},
  {photo:"cardio-room",label:"Exercise bike, rowing machine and treadmill in the cardio room"},
  {photo:"room",label:"The weights room at Hall Farm Gym in Stapleford"},
  {photo:"bike-and-rower",label:"Exercise bike and rower facing the wall-mounted TV"},
  {poster:"join",label:"How to join"}
 ]
 const count=slides.length
 const delay=2500
 const [paused,pause]=useState(false)
 // Autoplay is enabled on every page load. Reduced motion is handled by CSS
 // (no transition animation), while the pause button controls slide rotation.
 useEffect(()=>{
  if(paused)return
  const timer=window.setTimeout(()=>set(i=>(i+1)%count),delay)
  return ()=>window.clearTimeout(timer)
 },[index,paused,count,delay])
 return <div className="gymHome">
  <div className="gymWelcome">
   <h1>Hall Farm Gym</h1>
   <p style={{marginBottom:20}}>A private gym in Stapleford, Lincolnshire.</p>
   <div className="homeCtas">
    <Link className="farmBtn homeCta" href="/calendar"><div><strong>Enquire today</strong><small style={{fontWeight:500}}>Personal training</small></div><span aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{display:"block"}}><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></Link>
    <Link className="farmBtn homeCta" href="/memberships"><div><strong>Join today</strong><small style={{fontWeight:500}}>Gym membership</small></div><span aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{display:"block"}}><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></Link>
   </div>
   <div className="homeLinks">
    {[4,1,2].map(n=><a key={n} href={links[n][0]}>{n===2?"Group training":links[n][1]}<span aria-hidden="true">→</span></a>)}
    <a href="#workout-gallery">Workout gallery<span aria-hidden="true">↓</span></a>
   </div>
  </div>
  <div className="gymGallery" role="region" aria-label="Gym photos and guides"
   onFocus={e=>{if(e.target.matches("a:focus-visible"))pause(true)}}
   onTouchStart={e=>start.current=e.touches[0].clientX}
   onTouchEnd={e=>{const dx=e.changedTouches[0].clientX-start.current;if(Math.abs(dx)>65)set(i=>(i+(dx<0?1:count-1))%count)}}>
   <div className="homePhoto" aria-live={paused?"polite":"off"}>
    {slides.map((slide,i)=><div key={slide.label} hidden={index!==i}>
     {slide.poster==="join"?<Link className="posterLink" href="/memberships"><img src="/training/join.webp" alt="How to join Hall Farm Gym – open the membership guide"/></Link>:slide.poster?<Poster name={slide.poster}/>:<img src={"/training/"+slide.photo+".webp"} alt={slide.label}/>}
    </div>)}
   </div>
   <div className="galleryTabs">
    {slides.map(({label},i)=><button key={label} aria-label={label} aria-pressed={i===index} onClick={()=>set(i)}/>)}
    <button type="button" className="slideToggle" aria-label={paused?"Play slideshow":"Pause slideshow"} title={paused?"Play slideshow":"Pause slideshow"} onClick={()=>pause(p=>!p)}>
     <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d={paused?"M7 4l13 8-13 8z":"M6 5h4v14H6zM14 5h4v14h-4z"}/></svg>
    </button>
   </div>
  </div>
 </div>
}

function Planner(){

 const [sent,review]=useState("")
 const [busy,setBusy]=useState(false)
 const latest=useRef(0)
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault()
  if(busy||sent==="ok")return
  const id=++latest.current
  const body=JSON.stringify({...Object.fromEntries(new FormData(e.currentTarget)),choice})
  setBusy(true)
  review("")
  try{
   const r=await fetch("/api/training",{method:"POST",headers:{"Content-Type":"application/json"},body})
   if(id===latest.current)review(r.ok&&(await r.json()).ok?"ok":"failed")
  }catch{if(id===latest.current)review("failed")}
  finally{setBusy(false)}
 }
 const [mode,setMode]=useState("")
 const pt=mode==="pt"
 const choice=pt?"PT":mode==="groups"?"GROUP":""
 useEffect(()=>{
  function sync(){
   const session=new URLSearchParams(location.search).get("session")
   setMode(session==="pt"?"pt":session==="monthly"||session==="groups"?"groups":"")
   review("")
   latest.current++
  }
  sync()
  window.addEventListener("popstate",sync)
  return ()=>window.removeEventListener("popstate",sync)
 },[])
 if(sent==="ok")return <div className="bookingFlow" role="status"><h1>Thanks for getting in touch</h1><p>Please wait for Peter to confirm your session before paying.</p><a className="farmText" href="/calendar">Back to enquiries</a></div>
 return <div className="bookingFlow">
 {!mode?<><h1>Enquire today</h1>
 <a className="trainingPath" href="/calendar?session=pt"><span>Personal training<small>One-to-one or joint sessions · Flexible times</small></span>→</a>
 <a className="trainingPath" href="/calendar?session=groups"><span>Group training<small>Strength &amp; conditioning · Enquire about availability</small></span>→</a>
 </>:<>
 <a className="returnPath" href="/calendar">← Change training type</a>
 <h1>{pt?"Personal training":"Group training"}</h1>
 {pt?<p>PT times are flexible. Include your preferred days and times below.</p>:<p>Enquire about small group training and Peter will be in touch to arrange a suitable session.</p>}
 {choice&&<form id="request" onSubmit={submit}>
 {pt&&<div className="ptFields"><label>Session<select name="session"><option>One-to-one</option><option>Joint</option></select></label><label>Preferred days and times<input name="time" maxLength={200} placeholder="e.g. Tuesday evenings" required/></label></div>}
 {!pt&&<label>Availability (optional)<input name="time" maxLength={200} placeholder="Tell Peter what suits you"/></label>}
 <label>Name<input autoComplete="name" required name="name" maxLength={100}/></label>
 <div className="contactFields"><label>Phone<input autoComplete="tel" required type="tel" name="phone" minLength={7} maxLength={30}/></label><label>Email<input autoComplete="email" required type="email" name="email" maxLength={254}/></label></div>
 <details><summary>Add a training goal (optional)</summary><input aria-label="Training goals" name="goals" maxLength={500}/></details>
 <button className="farmBtn" disabled={busy}>{busy?"Sending…":"Send enquiry"}</button>
 <p className="confirmNote">Please wait for Peter to confirm your place before paying.</p>
 {sent==="failed"&&<p role="alert">Delivery couldn’t be confirmed. <a className="farmText" href="https://wa.me/447376246998">Message Peter on WhatsApp</a>.</p>}
 </form>}
 </>}
 </div>
}
function Detail({page}:{page:string}){
 if(page==="/groups")return <div className="bookingFlow groupSummary">
 <div className="kicker">WrayFitness · Stapleford</div>
 <h1>Small group training</h1>
 <p>Strength and conditioning in a private gym, with up to six people per session.</p>

 <dl>{groupPacks.map(n=><div key={n}><dt>{n===1?"Single session":n+" sessions"}</dt><dd>£{groupPrice(1200,n)/100}</dd></div>)}</dl>
 <a className="farmBtn" href="/calendar?session=groups">Enquire about group training <span aria-hidden="true">→</span></a>
 <a className="farmText" href="/shop?section=wrayfitness">Buy group sessions</a>
 <p className="confirmNote">Please confirm your session with Peter before paying.</p>
 </div>

 return <div className="joinGuide">
  <div className="joinIntro">
   <h1>Join Hall Farm Gym</h1>
   <p>Enjoy private access to our strength and cardio rooms, on your own or with a training partner. Choose your membership and book your sessions through the GYMPOD UK app.</p>
   <div className="joinPlans">
    <div><h2>Individual</h2><strong>£40<span>/month</span></strong><p>10 booking credits each month for individual access.</p></div>
    <div><h2>Joint</h2><strong>£60<span>/month</span></strong><p>For two people who want to train together.</p></div>
   </div>
  </div>
  <div className="joinSteps" aria-labelledby="join-steps-title">
   <h2 id="join-steps-title">How to sign up</h2>
   <ol>
    <li><h3>Download the GYMPOD UK app</h3><p>Search for <b>GYMPOD UK</b> by TeamUp Sports, or use the link for your phone below.</p>
     <div className="joinDownloads">
      <a className="farmBtn" href="https://apps.apple.com/gb/app/gympod-uk/id6758379877" target="_blank" rel="noopener noreferrer">iPhone · App Store <span aria-hidden="true">↗</span></a>
      <a className="farmBtn" href="https://play.google.com/store/apps/details?hl=en_GB&amp;id=com.goteamup.app.gympoduk" target="_blank" rel="noopener noreferrer">Android · Google Play <span aria-hidden="true">↗</span></a>
     </div></li>
    <li><h3>Create your account</h3><p>Open the app and sign up using your email address. Follow the prompts to enter your details and set up your account. If you already have a GymPod account, simply sign in.</p></li>
    <li><h3>Choose the correct membership</h3><p>Tap <b>Memberships</b> at the bottom of the app.</p>
      <p><b>Individual:</b> find <b>Stapleford – Hall Farm Gym</b> under Monthly Memberships and select the £40/month option.</p>
      <p><b>Joint:</b> scroll down to Joint Memberships and choose the Stapleford / Hall Farm Gym option at £60/month. Make sure you select our location, not the All Sites membership.</p></li>
    <li><h3>Complete your membership</h3><p>Review the membership details, complete any required forms and follow the payment prompts in the app. Once confirmed, your membership is ready to use.</p></li>
    <li><h3>Book your first visit</h3><p>Go to <b>Appointments</b> in the app, find Hall Farm Gym in Stapleford and select an available session. Use your membership credits to confirm your booking. Contact Peter to arrange your free gym induction.</p>
      <a className="farmText" href="https://wa.me/447376246998">Message Peter on WhatsApp →</a></li>
   </ol>
  </div>
  <div className="joinVisuals">
   <h2>App screenshots and joining guide</h2>
   <p>Our original joining posters show you where to find Hall Farm Gym and the Memberships tab. The screenshots were taken before opening; use the current membership details above.</p>
   <div className="joinPosters">
    <a className="posterLink" href="/training/join-overview.webp" target="_blank" rel="noopener noreferrer"><img src="/training/join-overview.webp" alt="Hall Farm Gym original GymPod membership announcement and app location screenshot" loading="lazy"/></a>
    <a className="posterLink" href="/training/join-selection.webp" target="_blank" rel="noopener noreferrer"><img src="/training/join-selection.webp" alt="How to find Stapleford Hall Farm Gym in the Memberships tab" loading="lazy"/></a>
   </div>
  </div>
  <div className="joinHelp"><h2>Need a hand joining?</h2><p>Contact Peter if you have any questions about memberships, signing up or booking your first session.</p><a className="farmBtn" href="https://wa.me/447376246998">Message Peter <span aria-hidden="true">→</span></a></div>
 </div>
}
export default function Hub({page,children}:{page:string,children?:React.ReactNode}){
 const [menu,open]=useState(false)
 return <div className="farm"><div className="farmTop"><a href="/" aria-label="Hall Farm Gym home">{["/personal-training","/groups","/calendar"].includes(page)?<TrainingLogos/>:<img src="/hall-farm-gym-logo.webp" alt="Hall Farm Gym"/>}</a>
 <div className={'farmLinks '+(menu?'expanded':'')}>{links.map(([href,name])=><a key={href} aria-current={page===href?"page":undefined} href={href} onClick={()=>open(false)}>{name}</a>)}</div>
 <Link className="farmShop" href="/shop?section=wrayfitness" target="_self" prefetch={false}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 8h16l1 13H3zM8 10V6a4 4 0 018 0v4"/></svg>PT Shop</Link><button className="farmMenu" aria-expanded={menu} onClick={()=>open(!menu)}>{menu?"Close":"Menu"}</button></div>
 {page==="/"?<><Home/><WorkoutGallery/></>:page==="/calendar"?<Planner/>:children??<Detail page={page}/>}
 <div className="farmBottom"><a href="https://wa.me/447376246998">Message Peter · 07376 246998</a><a href="mailto:wrayfitness04@gmail.com">wrayfitness04@gmail.com</a></div></div>
}
