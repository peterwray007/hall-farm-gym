import {NextRequest, NextResponse} from "next/server"
import {allowRequest} from "../../../lib/rate-limit"
import {adminClient} from "../../../lib/supabase-server"
import {sendEmail} from "../../../lib/email"
import {mornings,times} from "../../../lib/morning-pass"

const fail=(status:number)=>NextResponse.json({ok:false},{status})
const escapeText=(str:string)=>str.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
export async function POST(req:NextRequest){
 if(!req.headers.get("content-type")?.startsWith("application/json")||Number(req.headers.get("content-length"))>8192)return fail(400)
 const data=await req.json().catch(()=>null)
 if(!data||typeof data!=="object")return fail(400)
 const field=(name:string)=>typeof data[name]==="string"?data[name].trim():""
 const name=field("name"),phone=field("phone"),email=field("email"),goals=field("goals"),choice=field("choice"),time=field("time"),session=field("session")
 if(!name||name.length>100||!/^[-+() 0-9]{7,30}$/.test(phone)||email.length>254||!/^\S+@[^@\s]+\.\S+$/.test(email)||goals.length>500)return fail(400)
 const pt=choice==="PT"
 const group=choice==="GROUP"
 const legacyGroup=mornings.some(day=>times.some(t=>choice===day+" at "+t))
 if(data.pass)return fail(400)
 if(pt?(!["One-to-one","Joint"].includes(session)||!time||time.length>200):(!group&&!legacyGroup)||time.length>200)return fail(400)
 const preference=pt?time:group?(time||"To be arranged"):choice
 const type=pt?session+" PT":"Group training"
 const rows=[["Request",type],["Availability",preference],["Name",name],["Phone",phone],["Email",email],["Goals",goals]]
 try{
  if(!await allowRequest(req,"training-enquiry",5,600))return fail(429)
  // Keep the inbox and email independent so a delivery outage never loses a saved request.
  const [saved,delivery]=await Promise.allSettled([
   adminClient().from("wf_requests").insert({name,phone,email:email.toLowerCase(),preference,kind:pt?(session==="Joint"?"joint":"solo"):"group"}),
   sendEmail("wrayfitness04@gmail.com","Hall Farm Gym enquiry – "+type,rows.map(([key,value])=>"<p><b>"+key+"</b> "+escapeText(value)+"</p>").join(""))
  ])
  const stored=saved.status==="fulfilled"&&!saved.value.error
  const emailed=delivery.status==="fulfilled"&&delivery.value.ok
  if(!stored||!emailed)console.warn("Enquiry delivery",{stored,emailed})
  if(stored||emailed)return NextResponse.json({ok:true})
 }catch{}
 return fail(503)
}
