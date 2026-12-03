import * as React from "react"
import {useState,useEffect,useRef} from "react"
import {ssClient} from "./SmokeSeshConnection"

const gold="#E7BD75"
const panel: React.CSSProperties={background:"linear-gradient(140deg,#1C140B,#080808 72%)",border:"1px solid #80602F",borderRadius:13,padding:17,color:"#F8EDDA"}
const field: React.CSSProperties={width:"100%",boxSizing:"border-box",background:"#14110D",border:"1px solid #866337",color:"#F8EAD5",padding:12,borderRadius:8,fontSize:13}
const button: React.CSSProperties={background:"linear-gradient(120deg,#FFE0A4,#B8832D)",border:"1px solid #EBC480",borderRadius:9,padding:"11px 14px",color:"#1A1208",fontSize:12,fontWeight:780,cursor:"pointer"}
const muted:React.CSSProperties={fontSize:12,color:"#BCA88B",lineHeight:1.6}
type Room={id:string;slug:string;name:string;description:string;visibility:string}
type Msg={id:string;room_id:string;author_id:string;body:string;created_at:string}
type SessionUser={id:string;email?:string}
type UserSession={user:SessionUser;access_token:string}
function messageName(id:string,names:Record<string,string>,userId?:string){return id===userId?"You":names[id]||"Member "+id.slice(0,6)}
function errorText(e:any){return e?.message||"Please try again."}
/**
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 */
export default function SmokeSeshLiveRooms(props:{style?:React.CSSProperties}){
 const [session,setSession]=useState<UserSession|null>(null)
 const [loading,setLoading]=useState(true)
 const [email,setEmail]=useState("")
 const [password,setPassword]=useState("")
 const [notice,setNotice]=useState("")
 const [rooms,setRooms]=useState<Room[]>([])
 const [selected,setSelected]=useState("")
 const [messages,setMessages]=useState<Msg[]>([])
 const [nameMap,setNameMap]=useState<Record<string,string>>({})
 const [myName,setMyName]=useState("")
 const [draft,setDraft]=useState("")
 const [submitting,setSubmitting]=useState(false)
 const [online,setOnline]=useState<number|null>(null)
 const [isConnected,setIsConnected]=useState(false)
 const [presenceStatus,setPresenceStatus]=useState("Connecting")
 const endRef=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  let mounted=true
  ssClient.auth.getSession().then(({data})=>{if(mounted){setSession(data.session as UserSession|null);setLoading(false)}}).catch(()=>{if(mounted)setLoading(false)})
  const {data:{subscription}}=ssClient.auth.onAuthStateChange((_event,s)=>{if(mounted)setSession(s as UserSession|null)})
  return()=>{mounted=false;subscription.unsubscribe()}
 },[])
 useEffect(()=>{
  if(!session){setRooms([]);setMessages([]);setOnline(null);setPresenceStatus("Signed out");setIsConnected(false);return}
  let dead=false
  ;(async()=>{
   const {data:existing}=await ssClient.from("ss_profiles").select("display_name").eq("user_id",session.user.id).maybeSingle()
   if(!existing){
    const handle="sesh_"+session.user.id.replace(/-/g,"").slice(0,16)
    await ssClient.from("ss_profiles").insert({user_id:session.user.id,username:handle,display_name:"SmokeSesh Member"})
   }
   const {data:profile}=await ssClient.from("ss_profiles").select("display_name").eq("user_id",session.user.id).maybeSingle()
   if(!dead)setMyName(profile?.display_name||"SmokeSesh Member")
   const {data:roomData,error}=await ssClient.from("ss_rooms").select("id,slug,name,description,visibility").eq("visibility","public").order("name")
   if(!dead){if(error)setNotice("Room listing: "+errorText(error));else{setRooms((roomData||[]) as Room[]);setSelected(v=>v||(roomData?.[0]?.id||""))}}
  })()
  return()=>{dead=true}
 },[session?.user?.id])
 useEffect(()=>{
  if(!session?.user?.id)return
  let live=true
  let c:any
  ;(async()=>{
   try{
    await ssClient.realtime.setAuth(session.access_token)
    if(!live)return
    c=ssClient.channel("smokesesh:presence",{config:{private:true,presence:{key:session.user.id}}})
    .on("presence",{event:"sync"},()=>{
     const state=c.presenceState()
     const keys=new Set(Object.values(state).flatMap((arr:any)=>Array.isArray(arr)?arr.map((v:any)=>v.user_id).filter(Boolean):[]))
     setOnline(keys.size)
    })
    .subscribe(async(status:string)=>{
     if(status==="SUBSCRIBED"){setPresenceStatus("Connected");setIsConnected(true);await c.track({user_id:session.user.id,display_name:myName||"Member"})}
     if(status==="CHANNEL_ERROR"||status==="TIMED_OUT"){setPresenceStatus("Presence unavailable");setIsConnected(false);setOnline(null)}
    })
   }catch(e){setPresenceStatus("Presence unavailable");setOnline(null)}
  })()
  return()=>{live=false;if(c)ssClient.removeChannel(c)}
 },[session?.user?.id,myName])
 useEffect(()=>{
  if(!selected||!session)return
  let active=true
  const load=async()=>{
   const {data,error}=await ssClient.from("ss_messages").select("id,room_id,author_id,body,created_at").eq("room_id",selected).order("created_at",{ascending:false}).limit(60)
   if(!active)return
   if(error){setNotice("Messages: "+errorText(error));return}
   const next=[...(data||[])].reverse() as Msg[]
   setMessages(next)
   const ids=[...new Set(next.map(x=>x.author_id))]
   if(ids.length){
    const {data:profiles}=await ssClient.from("ss_profiles").select("user_id,display_name").in("user_id",ids)
    if(active)setNameMap(Object.fromEntries((profiles||[]).map((x:any)=>[x.user_id,x.display_name])))
   }
  }
  load()
  const channel=ssClient.channel("smokesesh-room-"+selected)
   .on("postgres_changes",{event:"INSERT",schema:"public",table:"ss_messages",filter:"room_id=eq."+selected},(payload:any)=>{
     if(!active)return
     const item=payload.new as Msg
     setMessages(cur=>cur.some(v=>v.id===item.id)?cur:[...cur,item].slice(-100))
   })
   .subscribe()
  return()=>{active=false;ssClient.removeChannel(channel)}
 },[selected,session?.user?.id])
 useEffect(()=>{endRef.current?.scrollIntoView({behavior:"smooth",block:"nearest"})},[messages.length])
 async function authenticate(mode:"login"|"register"){
  if(!email.trim()||!password){setNotice("Enter your email and password.");return}
  setSubmitting(true);setNotice("")
  try{
   const creds={email:email.trim(),password}
   const result=mode==="login"?await ssClient.auth.signInWithPassword(creds):await ssClient.auth.signUp({ ...creds, options:{emailRedirectTo:window.location.origin+window.location.pathname+"?ssPage=Community"} })
   if(result.error)throw result.error
   setNotice(result.data.session?"Signed in successfully.":"Account created. Check your email if confirmation is required. SmokeSesh redirects must be allowed in Supabase Auth settings.")
   if(result.data.session)setPassword("")
  }catch(e){setNotice(errorText(e))}finally{setSubmitting(false)}
 }
 async function send(e:React.FormEvent){
  e.preventDefault()
  if(!session||!selected||!draft.trim()||submitting)return
  setSubmitting(true)
  const body=draft.trim().slice(0,2000)
  const {error}=await ssClient.from("ss_messages").insert({room_id:selected,author_id:session.user.id,body})
  setSubmitting(false)
  if(error){setNotice("Could not send: "+errorText(error));return}
  setDraft("")
  // Reload once in case the realtime subscription is delayed.
  const {data}=await ssClient.from("ss_messages").select("id,room_id,author_id,body,created_at").eq("room_id",selected).order("created_at",{ascending:false}).limit(60)
  if(data)setMessages([...data].reverse() as Msg[])
 }
 const selectedRoom=rooms.find(r=>r.id===selected)
 return <section style={{...props.style,display:"grid",gap:15,color:"#F8EDDA",fontFamily:"Inter,-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif"}}>
  <div style={{...panel,background:"linear-gradient(110deg,#1C1409,#080808 75%)",borderColor:"#B3873E",display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
   <div><div style={{fontSize:10,color:gold,fontWeight:800,letterSpacing:".14em"}}>SMOKESESH • REAL COMMUNITY</div><h2 style={{fontSize:21,margin:"6px 0 4px",letterSpacing:"-.03em"}}>Live member chat</h2><p style={{...muted,margin:0}}>Authentic signed-in users only. Bot demonstrations stay in separate labeled rooms.</p></div>
   <div style={{textAlign:"right",border:"1px solid #7D5D2C",padding:"9px 12px",borderRadius:9,background:"#17130E"}}>
    <div style={{color:gold,fontWeight:800,fontSize:19}}>{online===null?"—":online}</div><span style={{fontSize:10,color:"#BBA47F"}}>{presenceStatus==="Connected"?"Connected member sessions":"Online count unavailable"}</span>
   </div>
  </div>
  {loading?<div style={panel}>Checking login…</div>:!session?<div style={{...panel,maxWidth:530,boxSizing:"border-box"}}>
   <h3 style={{margin:"0 0 10px",fontSize:17}}>Sign in to chat with real members</h3>
   <p style={muted}>SmokeSesh uses its own profile and room tables within the shared Supabase project. You need an authenticated account to post or appear in online presence.</p>
   <form onSubmit={e=>{e.preventDefault();authenticate("login")}} style={{display:"grid",gap:10}}>
    <label style={{fontSize:12,color:"#D9C6A5"}}>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required style={{...field,marginTop:6}} autoComplete="email"/></label>
    <label style={{fontSize:12,color:"#D9C6A5"}}>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={6} style={{...field,marginTop:6}} autoComplete="current-password"/></label>
    <div style={{display:"flex",gap:9,flexWrap:"wrap"}}><button style={button} type="submit" disabled={submitting}>{submitting?"Working…":"Sign in"}</button><button style={{...button,background:"#21180E",color:gold}} type="button" disabled={submitting} onClick={()=>authenticate("register")}>Create account</button></div>
   </form>
   <p style={{fontSize:11,color:"#C6B18F",lineHeight:1.6}}>New accounts may require email confirmation. The SmokeSesh Framer address must be on the shared project's Auth redirect allowlist. A unique email is required for each separate login.</p>
  </div>:<div style={{display:"grid",gap:12}}>
   <div style={{...panel,display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
    <div style={{fontSize:12}}>Signed in as <strong style={{color:gold}}>{myName}</strong> <span style={{color:"#B4A387"}}>({session.user.email||"verified member"})</span></div>
    <button style={{...button,padding:"8px 12px",background:"#261B10",color:"#F6D397"}} onClick={()=>ssClient.auth.signOut()}>Sign out</button>
   </div>
   <div style={{display:"grid",gridTemplateColumns:"minmax(0,1fr)",gap:12,...panel}}>
    <label style={{fontSize:12,color:"#E2C596"}}>Choose a room<select value={selected} onChange={e=>setSelected(e.target.value)} style={{...field,marginTop:7}}>{rooms.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
    {selectedRoom&&<p style={{...muted,margin:0}}>{selectedRoom.description}</p>}
    <div aria-live="polite" style={{height:325,overflowY:"auto",background:"#090807",border:"1px solid #51371F",borderRadius:11,padding:13}}>
     {messages.length===0?<p style={muted}>No real messages in this room yet. Be the first to start the conversation.</p>:messages.map(m=><div key={m.id} style={{display:"flex",gap:9,marginBottom:13,alignItems:"start"}}><span style={{width:30,height:30,borderRadius:"50%",background:"#3E2D17",display:"grid",placeItems:"center",flexShrink:0,color:gold,fontWeight:750,fontSize:11}}>{messageName(m.author_id,nameMap,session.user.id).slice(0,2).toUpperCase()}</span><div style={{minWidth:0}}><div style={{fontSize:12,color:gold,fontWeight:750}}>{messageName(m.author_id,nameMap,session.user.id)} <span style={{color:"#887D6F",fontWeight:400,fontSize:10}}>{new Date(m.created_at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}</span></div><p style={{fontSize:12,whiteSpace:"pre-wrap",overflowWrap:"anywhere",lineHeight:1.6,margin:"5px 0"}}>{m.body}</p></div></div>)}
     <div ref={endRef}/>
    </div>
    <form onSubmit={send} style={{display:"flex",gap:8}}><input aria-label="Real message" maxLength={2000} required value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Message the room…" style={{...field,flex:1,minWidth:0}}/><button type="submit" style={button} disabled={!selected||submitting}>{submitting?"…":"Send"}</button></form>
   </div>
  </div>}
  {notice&&<div role="status" style={{...panel,fontSize:12,color:"#F3D4A5",borderColor:"#B4813A"}}>{notice}</div>}
  <p style={{...muted,fontSize:10,margin:0}}>Your message is posted as your verified Supabase user, not as a bot. Live counts represent authenticated presence sessions while connected; errors or offline sessions are never filled with estimates.</p>
 </section>

}