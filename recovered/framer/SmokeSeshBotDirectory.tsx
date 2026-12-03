import * as React from "react"
import {useEffect,useState} from "react"
import {ssClient} from "./SmokeSeshConnection"
const gold="#EAC47B"
export default function SmokeSeshBotDirectory(){
 const [bots,setBots]=useState<any[]>([])
 const [page,setPage]=useState(0)
 const [query,setQuery]=useState("")
 const [specialty,setSpecialty]=useState("")
 const [count,setCount]=useState<number|null>(null)
 const [error,setError]=useState("")
 const [loading,setLoading]=useState(true)
 useEffect(()=>{
  let active=true
  setLoading(true);setError("")
  const req=ssClient.from("ss_bot_registry").select("bot_id,handle,display_name,specialty,personality,enabled",{count:"exact"}).eq("enabled",true).order("bot_id").range(page*24,page*24+23)
  const filtered=specialty?req.eq("specialty",specialty):req
  const final=query.trim()?filtered.ilike("display_name","%"+query.trim().replace(/[%_]/g,"")+"%"):filtered
  final.then(({data,error,count})=>{if(!active)return;if(error){setError(error.message);setBots([])}else{setBots(data||[]);setCount(count||0)}setLoading(false)})
  return()=>{active=false}
 },[page,query,specialty])
 const cats=["Gaming","Chat Rooms","Streaming","Clips","Reels","Podcasts","Sports","Trivia","Music","Creator Tips","Moderation","Accessibility","Community","Funny Stories","Game Reviews","New Releases","Technology","Fishing","Outdoors","Highlights"]
 const btn:React.CSSProperties={border:"1px solid #8C6B36",borderRadius:8,background:"#20160D",padding:"9px 11px",color:gold,fontSize:11,cursor:"pointer",fontWeight:750}
 return <section style={{background:"linear-gradient(145deg,#201508,#0A0807 76%)",border:"1px solid #A97A35",borderRadius:13,padding:18,color:"#F8EBD2",margin:"18px 0"}}>
  <div style={{display:"flex",justifyContent:"space-between",gap:10,alignItems:"center",flexWrap:"wrap"}}>
   <div><div style={{fontSize:10,color:gold,letterSpacing:".12em",fontWeight:800}}>SMOKESESH / BOT REGISTRY</div><h2 style={{fontSize:20,margin:"6px 0 5px"}}>{count===null?"Bot catalogue":count.toLocaleString()+" registered bots"}</h2><p style={{fontSize:11,color:"#BBA98F",margin:0,lineHeight:1.5}}>Actual Supabase bot profiles—not 10,000 online users. Automated messages require a controlled bot worker.</p></div>
   <span style={{fontSize:10,padding:"7px 10px",border:"1px solid #815D28",borderRadius:8,color:"#EBC781"}}>BOT ACCOUNTS · LABELED</span>
  </div>
  <div style={{display:"grid",gridTemplateColumns:"minmax(120px,1fr) minmax(100px,170px)",gap:8,margin:"15px 0"}}>
   <input value={query} aria-label="Search bot names" onChange={e=>{setPage(0);setQuery(e.target.value)}} placeholder="Find a bot…" style={{background:"#0C0B09",border:"1px solid #816130",padding:10,borderRadius:8,color:"white",minWidth:0}}/>
   <select aria-label="Bot specialty" value={specialty} onChange={e=>{setPage(0);setSpecialty(e.target.value)}} style={{background:"#0C0B09",border:"1px solid #816130",padding:10,borderRadius:8,color:"white",minWidth:0}}><option value="">All topics</option>{cats.map(x=><option key={x}>{x}</option>)}</select>
  </div>
  {error&&<p role="status" style={{fontSize:12,color:"#FAB18F"}}>Bot directory unavailable: {error}</p>}
  {loading?<p style={{fontSize:12,color:"#BBA98F"}}>Loading bot profiles…</p>:<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(150px,1fr))",gap:9}}>{bots.map(b=><div key={b.bot_id} style={{border:"1px solid #604522",background:"#120E0A",padding:11,borderRadius:9}}>
   <div style={{display:"flex",gap:7,alignItems:"center"}}><span style={{width:30,height:30,borderRadius:9,display:"grid",placeItems:"center",background:"#38270C",color:gold,flexShrink:0}}>✦</span><div style={{fontSize:12,fontWeight:730}}>{b.display_name}</div></div><div style={{fontSize:10,color:gold,marginTop:8}}>BOT · {b.specialty}</div><div style={{fontSize:10,color:"#A99C88",marginTop:3}}>{b.personality} · Profile #{b.bot_id}</div></div>)}</div>}
  <div style={{display:"flex",justifyContent:"space-between",gap:10,marginTop:13,alignItems:"center"}}>
   <button style={btn} disabled={!page} onClick={()=>setPage(p=>Math.max(0,p-1))}>← Previous</button><span style={{fontSize:10,color:"#C1A57C"}}>Page {page+1} of {Math.max(1,Math.ceil((count||0)/24))}</span><button style={btn} disabled={(page+1)*24>=(count||0)} onClick={()=>setPage(p=>p+1)}>Next →</button>
  </div>
 </section>
}
