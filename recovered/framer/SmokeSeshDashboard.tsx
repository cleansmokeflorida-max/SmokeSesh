import * as React from "react"
import { useState, useEffect, useRef } from "react"

const SS_URL="__REDACTED_CLEAN_SOCIAL_SUPABASE_URL__";
const SS_PUBLIC_KEY="__REDACTED_CLEAN_SOCIAL_PUBLISHABLE_KEY__";
const gold="#E2B565",muted="#B5AAA0",ink="#F9F5EC",line="#352C21",surface="#11100F",bg="#060606";
const art=[
 "https://images.unsplash.com/photo-1694881227511-ca3b9f69ea91?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85&w=1400",
 "https://images.unsplash.com/photo-1542751371-adc38448a05e?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85&w=1100",
 "https://images.unsplash.com/photo-1574793954837-b7938eb5a662?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85&w=1100",
 "https://images.unsplash.com/photo-1559036211-aac71e257f9c?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85&w=1100",
 "https://images.unsplash.com/photo-1559523161-0fc0d8b38a7a?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85&w=1100",
 "https://images.unsplash.com/photo-1590461283969-47fedf408cfd?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85&w=1100",
 "https://images.unsplash.com/photo-1616588589676-62b3bd4ff6d2?crop=entropy&cs=srgb&fm=jpg&ixlib=rb-4.1.0&q=85&w=1100"
]


const assistantTopics=["Getting Started","Rooms","Streamers","Gaming","Clips","Reels","Video Upload","Collections","Podcasts","Funny Moments","Voice Chat","Party Games","Trivia","Accessibility","Profile","Safety","Moderation","Sports","Music","Outdoors","News","Creator Tools","Community","Friends","Discover"]
const assistantRoles=["Guide","Scout","Host","Coach","Helper","Concierge","Navigator","Curator","Mentor","Captain","Producer","Connector","Analyst","Explorer","Advisor","Tutor","Planner","Specialist","Companion","Support"]
const assistantRoster=assistantRoles.flatMap((role,r)=>assistantTopics.map((topic,t)=>({id:r*25+t+1,name:topic+" "+role,topic,role})))
function scriptedBotAnswer(message:string,topic:string){
 const q=message.toLowerCase()
 if(/(save|clip|reel|upload|video|category|collection|folder)/.test(q))return "Go to My Clips & Reels. Select + Add Clip to save a YouTube/Twitch link or choose your own video. Add a category, collection and caption. Your collection currently stays on this device, not in a shared account."
 if(/(create|join|new|find).*(room|community)|rooms?/.test(q))return "Open Rooms. Pick a room by topic or use + Create a room. For now, rooms and chat are local previews; invite-only access and real multi-user chat still need the SmokeSesh backend."
 if(/(stream|live|broadcast|camera|screen)/.test(q))return "Open Live for official Twitch channel players, or Studio to preview your camera and screen. Studio doesn't yet broadcast to other people—live ingest and viewer chat will be added later."
 if(/(game|trivia|party|play|quiz)/.test(q))return "Start with the Games Lounge. Try Would You Rather, Gaming Trivia, Guess the Game, Hot Take or Caption Clash. Use Discuss in Chat to share your prompt in a room."
 if(/(podcast|funny|conversation|chat|talk)/.test(q))return "I would check Feed → Convos for funny group prompts, or Feed → Clips for podcasts and stream highlights. Save a favorite video to My Clips so you can find it again."
 if(/(report|block|harass|spam|safe|moderate)/.test(q))return "For now, avoid sharing personal information in public chats. The production app needs user reports, blocking, moderation tools and spam limits before broad launch."
 if(/(profile|account|sign|name|avatar)/.test(q))return "Open Profile to update your local display name. A production account system with shared identity and photo uploads is still being built."
 if(/(where|how|help|start|recommend|suggest)/.test(q))return "A good first route is Discover → Feed for gaming clips → Rooms for conversation → Games for a group challenge. Want to save content? Open My Clips & Reels."
 const mappings:any={"Gaming":"Gaming Central","Music":"Afterhours Radio","Community":"The Lounge","Friends":"The Lounge","Outdoors":"Sports & Culture","Sports":"Sports & Culture","Party Games":"Party Games Lounge"}
 return "For "+topic.toLowerCase()+", I'd start with "+(mappings[topic]||"the Discover feed")+". Browse videos, save interesting clips, and try a party game with friends. Ask me about rooms, streaming, clips or navigation and I'll guide you."
}

const clipCategories=["Gaming","Streams","Podcasts","Funny Moments","Sports","Other"]
const clipFeatured=[
 {title:"17 minutes of Modern Warfare 4 gameplay",creator:"IGN",category:"Gaming",url:"https://www.youtube.com/watch?v=lQrK6A1Ta-w",detail:"Verified gameplay footage · Aug 21, 2026"},
 {title:"Modern Warfare 4 official reveal",creator:"GameSpot",category:"Gaming",url:"https://www.youtube.com/watch?v=Aj1RQW7phc0",detail:"Official reveal trailer · May 28, 2026"},
 {title:"This Past Weekend #654 — Something New",creator:"Theo Von",category:"Podcasts",url:"https://www.youtube.com/watch?v=CihTN2GQymc",detail:"Creator podcast episode · Apr 20, 2026"},
 {title:"IShowSpeed — World Cup final IRL broadcast",creator:"IShowSpeed",category:"Streams",url:"https://www.youtube.com/watch?v=4GcCFZs9ZrA",detail:"Official stream archive · Jul 19, 2026"}
]
function parseClipSource(input:string){
 try{
  const u=new URL(input.trim())
  if(u.protocol!=="https:")return null
  const host=u.hostname.toLowerCase().replace(/^www\./,"")
  let videoId=""
  if(host==="youtu.be")videoId=u.pathname.split("/")[1]
  else if(["youtube.com","m.youtube.com","youtube-nocookie.com"].includes(host)){
   if(u.pathname==="/watch")videoId=u.searchParams.get("v")||""
   else if(/^\/(shorts|live|embed)\//.test(u.pathname))videoId=u.pathname.split("/")[2]
  }
  if(/^[\w-]{11}$/.test(videoId))return {kind:"youtube",videoId,source:u.href}
  if(host==="clips.twitch.tv"){const slug=u.pathname.slice(1).split("/")[0];if(/^[\w-]{4,100}$/.test(slug))return {kind:"twitchClip",slug,source:u.href}}
  if(host==="twitch.tv"||host==="m.twitch.tv"){
   const match=u.pathname.match(/^\/[^/]+\/clip\/([\w-]{4,100})/)
   if(match)return {kind:"twitchClip",slug:match[1],source:u.href}
   const vod=u.pathname.match(/^\/videos\/(\d+)$/)
   if(vod)return {kind:"twitchVod",vod:vod[1],source:u.href}
  }
  if(/\.(mp4|webm|ogg|mov)$/i.test(u.pathname))return {kind:"direct",source:u.href}
  return {kind:"link",source:u.href}
 }catch(e){return null}
}
function clipDb():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  if(typeof indexedDB==="undefined"){reject(new Error("Storage unavailable"));return}
  const request=indexedDB.open("smokesesh_local_media_v1",1)
  request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains("clips"))db.createObjectStore("clips")}
  request.onerror=()=>reject(request.error||new Error("Database unavailable"))
  request.onsuccess=()=>resolve(request.result)
 })
}
async function clipDbPut(id:string,data:File){
 const db=await clipDb()
 try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction("clips","readwrite");tx.objectStore("clips").put(data,id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)})}finally{db.close()}
}
async function clipDbRead(id:string):Promise<Blob|null>{
 const db=await clipDb()
 try{return await new Promise<Blob|null>((resolve,reject)=>{const tx=db.transaction("clips","readonly");const req=tx.objectStore("clips").get(id);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error)})}finally{db.close()}
}
async function clipDbRemove(id:string){
 const db=await clipDb()
 try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction("clips","readwrite");tx.objectStore("clips").delete(id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)})}finally{db.close()}
}


const ORIGINAL_SCS_HERO_LOGO = "data:image/webp;base64,UklGRrAHAABXRUJQVlA4IKQHAADwMQCdASq+AGgAPulmqk8pJaOjLDSMISAdCUAZmRxxqOWUd8jjOqgYnS/zy/WeiMeW8W1YUcT9LQ9LKqiybCR0O2qqPNG51Y5Fq05vlNwNw2SUTsgA5dwPCUcpyTdQmlI6tzzmZeqJnUkvxNY8nFQNGuUPNEVK9IHU8QkaeZBYGJu6s7cT55aiUnNzxWQAKgXMDDhONpv8PSEZtS3DNfPRo/PSCbCYWs5gzRJYspUaJEFw/URbRNxeS9Tupd3EZDLHtpiN2VO1S1RCIeBBzARq2VSC5X3G9lt9cDE6rmZUDXY03ZeHQ1sXAIaku2l1c1wtmbWw+r25b6FAW07jm3ZaAN+9jr+evvoqIQm1+WE3m+Rs633eO/Azq9491wZpGzE+WUl0wnzk6bUhBD3tfhUmhx5bI25xjn+QK65HwS5bp60iIUQG+8EwL+zlOi2FBpmFG1d6CY0gMxMlT+D9wTw4+vaKGlLGAtgxiGs7f+H/5Peq9CmsyQtjTwFmwwrW3aLzZH+t5rh4Fvvx3JcJfUbYvKEwhRFRCwAA/vkgo1MriZEbkX5FODRF+/9zNW6rWhJ5Vb9h7QVFirKT1rlvXOE+p09d+8WSCs2drwe0WrhHbideL5Zr6tmh05fy0NX4dyikuBu7Lh3At1KZqIksmfRTvNtlDtPUJ4+gUFwgQj7VmVOHAL4zyHRVfEoVV7DspLIeTV6vWdImppE/4KHJ/n7DsCD1sMFDD2m0+VKKdJg75Qt5ow2k+mPg76W4g+tg7SaDEWyuvJrkmor+uLSETO4TNJi5jY/4NKDzbOJMiQHdzfc99nT2Js42CbwCa1QZse4LdNeDHPXVkcdBIo9emW8FfKfDC0oBuoAV+zOjAHFS0tS2TrvG2vc5Z98ldJN8xU5ADn/GSz7Aazsrx4sEiYPdWioBXiYeYCiuwY+kUgZztN3CXgeXixOg/a8HISMix0deIKc74+aHc53VVVE7kjZtsIJWfRhcb/sOIh+GJ2qLSv/jfy83JFdwrvMA/eSXXfRc6sEm5H3xtVXtCIwgFhsa0E+qahdyaV8yqtoc8JN5jMNRkZXEsgae3k8B6+ciG4twDa9ey5frQWMTdZtfkf+7O1XXMfU8ElotVMAHRhODbcXVKn6rkiNk+Zo7Mw3WfiykWqomvP7C/qouqs8v3tbK6STUdSrbvwq8dYr8Dep88hPNyRkjZKJtN2XGLMBa0l0CS1sjUW0RdWdRljP7P9yA0IbJWWopi36bG5AA3HFuYkLQtn29hCWdLzoRdwwdwOKNPx/+5wdXmEnROEuQZ5+Q1B6KwmWXwCL8j20lu+F9xOvJbZZd9sL1GSusA6YTk+AzCT6KxD3h1bmoAaoHZZ/aY7kieIRg/P0f9kiZlBijDjzvQobGCnkkd/ve/ZrIrPqWr9hkXdRFgRtYeHaqj31RWe0EToikqsFHjbiza8SDEcIQbW/nCXHy0REuyf5nBJxVjx7XNo0np5sx8P778uN1sL/G7u9uj7iixIMOq1Ffbk+I2qGHb48nWG5R1i13U6EAJ5hlyYyX/K2ejmQiaZ/ZLtThKalaR0Yeq7mrbSW3hQihj8UdaZ2PntXmJqmudLSOChHnd/WwMeSGDjAv4aRXETp6FnbHtBPKrqRCDBXXSiMguKqExLrinMuQ5EM6Y4LTB199PPA4iQ4xjvuHt1pLjsD3T3ypV9v0fSGIHY+gqJqOrSj5uSE39aC3MuokvNQdi+0GajvdhClUqTwYH9dIt9OiuEYcdAluetD1wTZFOtNAEC/a1vhkyrSVN87/3wUKsScGBmJA+1+SlQ0uVM1sdXjGhDjHoj7z0T1NNG1KyRzjrE8jIRJLS4bxsFC7MUBY04476lyn4/C7LNYrCR2a4oCfR/FNpi1UU337rGGSBMVCMYuaPImt6GssCDD9QGwmZvQXbOr2yJ2SCR8j8dV/72jvJmizpWJeEvz703RJd1wwDTYNG+5u7ZJ3Ue+1J0g/RYDe5tq6WxhO3F6blqlEv1rAGpvdsDNMzYOBHtImj5gt6Ne87nTVPq+ZHfWEod2L5eZWRDGkwldffvmlvYnZjMJM+wlka7yFLNU2W47OtDc0GBLP8mk83pl3yF3vHLm7lhdZIjTh+6IycyCTYzU3YIZQhmDb9NDqKYIJ+3j1T/ItAsGJNcEgYlABRGF4XErXujLcCsqrOphIPRhdKyKuRMzmxx0M+fKiHE6ICUYXM4sykIY+powtCDvkQBrKn8KiN4796qt+97Mke7FJiCdsdeXOnk4wuuir7OB6fZal2BOOCM1tLpaOlYRE6H55c/PPrABEldtuUndPIMHYTYG3Qj45pEmZBSVQj7lUjbRL434STvOboqDU3f0GtUyX6rMbInX7Wb1+AXGGUNrN15CzQHSNB03ecnTQWuzzDMxU9NLS55wmQvBpklL1lrp1OSSH2skpQUA7yM4nY6j82TqPtR5E4hun3pMdR589x2aSvuC9I2aEBvqBtidpOCUD+C+9sgIQBH3KCYPuKURj3wX740Ip8mDz7tnK2Js0LE3wQJG6mvj5qAlO7fKNfNphxsgwqGjs2ai20MwVlVAmlsuXDzeDUR5pm0SJdfGLFobj3LBAAAA=";

const ORIGINAL_SCS_HEADER_LOGO = "data:image/webp;base64,UklGRhoFAABXRUJQVlA4IA4FAAAQHgCdASrSACwAPtFco0uoJaMhqfO/KQAaCUAZdEgLgsPg7RyT6stSPtff9mnbWr9LQBanNNwflWulN/dtIcqGUtsqrNwG4MPMupEBwdJ+HFNj44qM6N5yy2GNjhKEQO0zqHwCz3MjlXSlrqLM8MDyjcoDcDBDiqNieVyqvChZGJcJ4LGSlJdlg8lq6W44+k2rmTpKCl1wDd8qtHm/lOE29/PPqcRI4xJAP1NExuFXjxf5CIinVkigc3nUn2ugV+D/mpbmF2JkQ/C7MM7V9Eiw8tPXTIGBqJpK7AncrCtVGT8eHuQ2xb1BclrXElpAow5sxont+eZNUwAA/vh5OdfJYt5xNDxPqt6VeFtOKEZ+5BvxcmAL1ewUvXM33BSvfOK0kxFLNrZTLkeg2aThx3CD6o1qmTFUoo3KBzJs0HZNDRBAl1ns4H9rRFFo83PpCFMSGdkFZfKKL2RSmtoNHAn/z/noh+aEkjQ+DzBc64BOfx2Brc2swZS7Za25T58PLt7cvyK1L/ukQOQo/sUT5kDmpA6+0BzQ53WVOdQfWauoLuzy1/cMjqkl7Ker6rdIuH7VDgbhj5EvoH/OWfSNlFIo3kY5xCwtzXZcKxP1W70WFCg9ftCo+RW0vRxUQJfOc0HC4/+YzePG1gDMe/aWDAWXuewnlJRfDCydzM31o5tS5+aslmxodGCDQzDpdomsOb8P78vNEjqK6K/RbDNj2rTWj59JYCRCYbU4WMbmc5A+RaGB9FnEMtrFvMrhZOK+0H3ac0FvaX7+eT1O3CsVSWIdo3q7B1bHE11ZSGw7RUsbXRMjU2RqvZhoRSJNctSTovgYU97B9i/ZF75tMRTLQ04c7CLFjVbjX3cPsflVk319PZHbcp0/Vg1Aob/Xu3UOcwBYQ94r6StSM+4nRKFiz6B4IOyHEE/fIUfSe7IckV2RiOxmLRGG2QXfKs7wyG8hIPa/MnnGZU1fzF9Y4pEyHBZ86zvFp6VzpaerK3agxSfFNZI5Q0Hhe4+TYVu9ezuISC/BWjjbrhRX8OnB969YeNZySQR1dKvFf/azSavRMnVzbti/AXwukuaNmYi+bLqlbosj5WbnvSbo3J4CXfTTMGfw1kxMlIqDfjNiHAgi1LrCN0vC2GFjx7kcpM+jgr2AHRcJJuTWz10p6he/Uzfeob9YTygG7ucoT9UXM5AAEi2KFXPV02ewNqIa/6lThzRQPmUQLSn2CM4MpeJT0jnisyMgl90lQfbEml63up2bSQYE1ArAcZEmgxhxzu9cRS4fV3l4qYSGJT4cDu9azlVuDtchEInGCidTcuuMJnz1rauxU6Fo6iUbyyGMDk3Mwo93YVUCp3xMy6ft4lYOhk0C3w1KnL8iYvjIGU8S4mtLm0f6tKbV3XMl9qzMCfKDQ4UHGxMdrsgje9i6HEZRuL3mJ1LSqd9TUSJsgiRN+LFiXBKU4A/tZqPOFjRyyFHq4wQOvQXOjrMfjA24jtO4qAQnfLABlphrL023awxC2kz2fDXxn7gAZLr/oiZbF6J3sHJysGm5CweGPOhAooM1MEZTLlVHXSeH03E1k5r48rYVLxfbK2MzSqBh0SmwQDWU/M3racIsbS5a9QpG1hl9vEixAYTyDkuze5zuk3ZgCFxIFQDrRw9KHarAGV+GSrkzFMUyQZ+QMLaa9zXXzOcl33HRPnaro23BsszHm17L54B1APBPcSz7Fv7iR4Do75IXYAAA";

const ownerPreviewClips=[{"id":"owner-football-1","title":"Street Football — Match Highlight 01","category":"Gaming","collection":"My Gameplay","creator":"Your clips","caption":"Original gameplay clip · SmokeSesh preview","thumb":"data:image/webp;base64,UklGRk4DAABXRUJQVlA4IEIDAABwGACdASqfAFoAP02cwlmwqyeqp5gMghApiWMG+IUENV/kArGJwSWESkh8jJ3TN5AcZ3Z0ZvDiJPkS4PdzHORA4Y06CPZeO13rQRZe3/52jez2iE9HPLm0kHcK5USnKv/tvaHtpmEzR2ONgJPv3Hi7YAAqNMpL3dorv4RZPnPovfvzPbV4Y9515CT++fiCTdqYAubrzUzyp3ns9jcKnGk3STpj5jYeyxBY00n4m54fsjXc3szRrVbNCICRutpeOqidbeOXRaV7BK2xEAAA53HzL/QhZ+PWQg7FZ3Iw7rbFmUMIracXYPYvTzoHKYevf5RveoAMsjCD14cRK2JOL/xCqHeCJbe0VUDDxwkBX1u5DxA3na5hJrYywP58I2Sf3JMq8kqGLJZ9POdx7hgGy3bAu2oz9z5gHuHUQYPCjkguTps0hwdzcxnSIhE5RCFFme4wcU/LECkTYs0oZjuMMWnGs0iFfXZ6oUSEmwwgSnPCiAgSoIHtct3gqMN95j17LhRyt/OOjLkWYpTyBzAOwvoOOgwmz6YOq9S23zRx19lnN1JDl8iRPJw9fV8iKhOCIVGZ18Mp+PTddWo3LTAzU3FX0OVIjxlsKZOGB7HfO7YWH+MD9acnechIJERvJmEXxTBQ/TV7+sjaBe2rzRbYYACEi7LpK/w+gLf9kvmBkUDIiGnhZ9fTpXkvoR4SEm5ND5BPlMncZSXAmkmWG2od9La4eNOZEZz4JZAHSV6nYhtjmBiyBO/HMgOIIggwkdjC/axLRjuvcdOXHySK64qtnAlUSt3jtFMrOGktx2e/AGPy/9qWRJUQurHhXvjTYDJWOVNWB9tKfqgg5eEkPzzmSaQtCNHWQIYL7551oiAKdVrDDbytRHhN3g74OsbsEEnPpmi5Kev3kuYJCqdKnwVoGlgasO1U74WQm4k0CgUtnjXSiH6zF3rrPHC94SYWFAf80O7OKwGUVnpt+cJUfghh/txPpf3RV47E7QvQ+zqZgNwLck+V+8wrVVRpzWWYgE6IWVAskwW4F7YDHstS4lmleAUzQkF/UAxdX7veazCARh744eGaFA3yiRo2jvv+r36rJ7A+n8cKYuZDfU2EPLhgcialaAA=","duration":32},{"id":"owner-football-2","title":"Street Football — Skill Run 02","category":"Gaming","collection":"My Gameplay","creator":"Your clips","caption":"Original gameplay clip · SmokeSesh preview","thumb":"data:image/webp;base64,UklGRowCAABXRUJQVlA4IIACAACQEACdASqfAFoAP02gx1wwq6gsJ5SZ6hApiWUIkLYF6P//njMD5cmulKkS0GUZxgRkV3yUS+/wA8V9qCd8Hi/SwLLWaucl/d6cODZKPi6lUa/AwidEhh3Aa+y8E6VOvdQiHbDGAM3jthNOC0nvwNKmIUJMlIao5CvmI2aIWqIkQECli28eBuPKvCiHvgAA+PU+ILC5JGs7hrefXbyCrzi2sXCQu3wFTYa9zYyvwjaCewvE+Fhvewrx45mKQYKa4Ve9r3QTov6VEyReDJSABgXuUSpQrFMNbuH9WWr6+O9KZOuKZE7NWr77nkGc8Qr6+X6rsUO1v5iuWvAMKrSiDpDSS6GTCAezxOd1S/XZ4KGnJe8N5TLyhPZfxFJhlZPEUsNxOSB5s7pR1/CGmgDZKvNEkxCBlyA6LlN4o86tktZ/a2R6afKIsho468eGF0UBEL3ktdilDKnakabuawn/guXW6BaHptH+SSUgBhxXWmA91rK13SHT0HVAOlmq3ujzrrgg1VCYncjjrRxCffxgtuFq5TDh2DoO+Kf/8aKP40PEHLwPX6kQYKbUndvPr/MRmolVqSgT5W42GfJCicS0/Lti88seVLoggxSKTrzLUmlgh3CIjdEjZhhth6Nq/9WGzYFL3kGidiXdEToy/rWc4KkGVUjylkv4yx9cru37h1I/G8Uqry2+LufZG0Y/8a+6kiNg01KjjgPJvT59Y/ypUOwWH2zTaPQI/S1UM+LEzL8kSmQ/c/pO96W9+zdaXJB4+WNjNz2HRm12mFxkUTDTmwqRsb7aNX0BBG5mDrNDr0prEvD6tfR3QfNAbb85Dyd6c09vPlluO2m1ig1Vp9DwAAAA","duration":32},{"id":"owner-football-3","title":"Street Football — Match Highlight 03","category":"Gaming","collection":"My Gameplay","creator":"Your clips","caption":"Original gameplay clip · SmokeSesh preview","thumb":"data:image/webp;base64,UklGRpIDAABXRUJQVlA4IIYDAABQFgCdASqfAFoAP02WvlkwqqYqLNVbGhApiWNtMR17QOVTP+pHUzFqh5wxOoRUUnZS+n3phfZjzoRXghhIdoPxG67fPaneOFSBU1tv1PdaF+8Nwrux8IP7n2CIQ+E8szfcmpOLgg326RzJ9H/FxXfgU0wGRD50grf0cYA2Niu7xhjq0iiPOKmVX6sGUyWkDBQ2lHRqzxon3Tw3uklLMGPDHifrmYB/Ka6GkiMbW1jrw+PAeMywne+gYgAAAP7qdMr1RI5alPa4FWj55A6DT84f/kn89ERzxJEFk44tJz0PfzQgI+ykB+v5vN9uoftCItCiL0W7AGQ1O2Bx18bpJlpr95/urRwWoWIwUUDDT+sjg5z4tXc8uFXMVyfrWIU1IUCDZhfX7zF0L7OIZi4Xq5/I1U1pJSYn5rxMIMi1tBA8b3tB4iaVApUepCmdB6qiofYNUijJ2Vz/C+3DMnmsCSUK4DDeYMm1s/O2JU4ynv1ymjUr4lZAsXcEHzxw+gllsEAF6xR+g+mAR//oeY5G0J9t96pyG/3uk5lpGiJXguHg0Y0NA5ijmlQ4yWwLLDJ5y6NphFZFgXZxXOOxLeadlytWoV9kjRhwBxUp9QSSyDJmnNitAMMoKauE4KfikN5gM7+o8qUZGHc+20GaaGw3ixUa1vOnFuQRmnYuO8e68ir9CHc9LBKcie2RbPAduSz7RAmkdZ2q/C0PIiDCpAyjNJ7kUyqvhhXr+5chf94xSZRQsNCzdKNUitZedXwmFmqK8p59NGv38weuyuDANrYsJbMv4atwWJHVfgH2fx1HdBCiN1W06PKnD20NTZAYjF4dzHvYL1p9E0V80BvC5Zb4uhWzYfFcVykZ1Fb+CHOCUuqNQm2Z4ReA2sTGf/YnNBRCLsawo+EGoUwB+YvQUwJjvMIx1RbwDtetx6MakWtX9fDvH+eLwyyqi89kFcX/FWXIrPnOLcqQZUZESR3hN6j08DVuMJAqQ0B2kiSTrlyn6nEcgIRy2tz4r2MYOcXv/rxU1yWWscQ0WohKNK38NXdqVULtSp/P+jy14nWG+har+CGAX1RVxCp5a7YvdcZRc7lgpzP9Lejws3bLloQlGkwIE+cUYfb2YbaNEDKFjZnxosFPZ33LnZTZk841i0e/3TaFmXd+BAUe8I4MfB+FSyfeLx5bfKj38k9pgc/Ar1j2iw/O8gt6qDAAAA==","duration":32}];

const smokeseshUploadedMedia=[{"id":"lv-guns","title":"LV.DON — Loadout Gallery","creator":"LV.DON","slug":"lvdon","group":"Gaming","image":"https://framerusercontent.com/images/JGV0TbxlH5lbbNDlgIGSZjEyBWg.jpg","kind":"image","caption":"Weapon customization gallery from the submitted community screenshot."},{"id":"community-gameplay","title":"Call of Duty — Shared Gameplay","creator":"Community Clip","slug":"","group":"Gaming","image":"https://framerusercontent.com/images/EFfnE85GukGtk6ZRPMC9cLTyClk.jpg","kind":"video","caption":"Uploaded screen recording. This card shows a gameplay still while video hosting is prepared."},{"id":"ek-fishing","title":"Sunset Bass Fishing","creator":"EKOM$ Artwork","slug":"","group":"Outdoors","image":"https://framerusercontent.com/images/os6vZbQ6drcVGIGLkPqFbEt51gE.jpg","kind":"image","caption":"User-provided fishing artwork."},{"id":"ek-basketball","title":"Basketball at Sunset","creator":"EKOM$ Artwork","slug":"","group":"Sports","image":"https://framerusercontent.com/images/DmpIsGhjs3WkPZz7xLcZiic8AxY.jpg","kind":"image","caption":"User-provided street basketball artwork."},{"id":"ek-waterski","title":"Water Sports — Miami","creator":"EKOM$ Artwork","slug":"","group":"Sports","image":"https://framerusercontent.com/images/etHRSrXzlWWldT9CNGH7OEnCY.jpg","kind":"image","caption":"User-provided waterskiing artwork."},{"id":"ek-football","title":"Football Under the Lights","creator":"EKOM$ Artwork","slug":"","group":"Sports","image":"https://framerusercontent.com/images/zWdpdSUFtzjuU8h2jAQhkDTyAQw.jpg","kind":"image","caption":"User-provided stadium artwork."},{"id":"ek-merch","title":"Creator Merch Night Market","creator":"EKOM$ Artwork","slug":"","group":"Culture","image":"https://framerusercontent.com/images/RSfNeSmnBh3YAzqhhd1vE9lxec.jpg","kind":"image","caption":"User-provided merchandise booth artwork."},{"id":"ek-skyline","title":"Neon Skyline — Creator Art","creator":"EKOM$ Artwork","slug":"","group":"Culture","image":"https://framerusercontent.com/images/bh54ynXZOMMd5KaATv9eQT4.jpg","kind":"image","caption":"User-provided neon skyline design."}];
const seshCreatorProfiles=[{"slug":"lvdon","display":"LV.DON","title":"Gaming Creator","topic":"Loadouts · Multiplayer · Clips","bio":"Creator profile preview for gameplay, weapon builds, and community highlights. Details can be customized when the account is claimed.","banner":"https://framerusercontent.com/images/JGV0TbxlH5lbbNDlgIGSZjEyBWg.jpg","initials":"LV","tag":"GAMING / COMMUNITY"},{"slug":"buddah","display":"BUDDAH","title":"Creator & Community Member","topic":"Streaming · Community · Highlights","bio":"Reserved SmokeSesh creator profile. The owner can add clips, rooms, stream links, music, and a personalized bio after verification.","banner":"","initials":"BD","tag":"STREAMING / COMMUNITY"}];

const SS_SMOKENTELL_FX = `
@keyframes ss-smokentell-breathe {0%,100%{transform:scale(1);box-shadow:0 0 16px #30fa7766,0 0 35px #17ab4d34,inset 0 0 18px #1bfc6244}50%{transform:scale(1.035);box-shadow:0 0 26px #2fff8b99,0 0 65px #20f77666,inset 0 0 30px #32ffa455}}
@keyframes ss-smokentell-laser {0%{transform:rotate(-35deg) translateX(-40%);opacity:0}20%{opacity:.8}65%{opacity:.7}100%{transform:rotate(25deg) translateX(50%);opacity:0}}
@keyframes ss-smokentell-smoke {0%{transform:translate3d(0,12px,0) scale(.55) rotate(-10deg);opacity:0}20%{opacity:.62}70%{opacity:.45}100%{transform:translate3d(35px,-100px,0) scale(1.5) rotate(18deg);opacity:0}}
@keyframes ss-smokentell-ring {0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}
@keyframes ss-smokentell-pop {0%{opacity:0;transform:translateY(15px) scale(.93)}100%{opacity:1;transform:translateY(0) scale(1)}}
.ss-st-active {animation:ss-smokentell-breathe 3s ease-in-out infinite}
.ss-st-ring{animation:ss-smokentell-ring 12s linear infinite;transform-origin:center}
.ss-st-laser{animation:ss-smokentell-laser 3.7s ease-in-out infinite}
.ss-st-smoke{position:absolute;pointer-events:none;user-select:none;filter:drop-shadow(0 0 9px #6dfa9a);animation:ss-smokentell-smoke 5.8s linear infinite}
.ss-st-popup{animation:ss-smokentell-pop .26s ease-out both}
@media(prefers-reduced-motion:reduce){.ss-st-active,.ss-st-ring,.ss-st-laser,.ss-st-smoke,.ss-st-popup{animation:none!important;transition:none!important}}
`;

const homeMedia=[
 {id:"mw4gameplay",title:"Modern Warfare 4 — Campaign Gameplay",creator:"IGN",tag:"GAMEPLAY",category:"Gaming",video:"lQrK6A1Ta-w",source:"https://www.youtube.com/watch?v=lQrK6A1Ta-w",desc:"Real gameplay footage · official video source",pic:"https://i.ytimg.com/vi/lQrK6A1Ta-w/hqdefault.jpg"},
 {id:"jrepodcast",title:"The Joe Rogan Experience — Official Podcast",creator:"PowerfulJRE",tag:"PODCAST SOURCE",category:"Podcasts",video:"",source:"https://www.youtube.com/@joerogan",desc:"Open the official Joe Rogan channel",pic:"https://cloudfront-us-east-1.images.arcpublishing.com/gray/WUS6ESAOTJHR5P2SGAXQJZSVMY.jpg"},
 {id:"gta6trailer",title:"GTA VI — Rockstar Trailer 2",creator:"Rockstar Games",tag:"GTA VI",category:"Gaming",video:"VQRLujxTm3c",source:"https://www.youtube.com/watch?v=VQRLujxTm3c",desc:"Official in-game trailer",pic:"https://i.ytimg.com/vi/VQRLujxTm3c/hqdefault.jpg"},
 {id:"speedshow",title:"IShowSpeed — World Cup IRL Stream",creator:"IShowSpeed",tag:"STREAM REPLAY",category:"IRL",video:"4GcCFZs9ZrA",source:"https://www.youtube.com/watch?v=4GcCFZs9ZrA",desc:"Creator's official broadcast archive",pic:"https://i.ytimg.com/vi/4GcCFZs9ZrA/hqdefault.jpg"},
 {id:"xgames",title:"X Games — Extreme Sports Channel",creator:"X Games",tag:"SPORTS",category:"Sports",video:"",source:"https://www.youtube.com/@XGames",desc:"Official action-sports channel",pic:"https://images.unsplash.com/photo-1590461283969-47fedf408cfd?crop=entropy&cs=srgb&fm=jpg&q=85&w=1000"},
 {id:"rogue",title:"Inside the Gaming Stream",creator:"Twitch Gaming",tag:"STREAM CHANNEL",category:"Streams",video:"",source:"https://www.twitch.tv/directory/category/just-chatting",desc:"Browse real streams on Twitch",pic:"https://images.unsplash.com/photo-1542751371-adc38448a05e?crop=entropy&cs=srgb&fm=jpg&q=85&w=1000"},
 {id:"podcast2",title:"Conversations Worth Sharing",creator:"This Past Weekend",tag:"PODCASTS",category:"Podcasts",video:"",source:"https://www.theovon.com/podcast",desc:"More podcast episodes",pic:"https://images.unsplash.com/photo-1559523161-0fc0d8b38a7a?crop=entropy&cs=srgb&fm=jpg&q=85&w=1000"}
]
const homeCreators=[
 {name:"Kai Cenat",pic:"https://commons.wikimedia.org/wiki/Special:FilePath/Kai_Cenat_2023.jpg?width=240",url:"https://www.twitch.tv/kaicenat",type:"Twitch"},
 {name:"CaseOh",pic:"",url:"https://www.twitch.tv/caseoh_",type:"Twitch"},
 {name:"xQc",pic:"https://commons.wikimedia.org/wiki/Special:FilePath/Felix_Lengyel.png?width=240",url:"https://www.twitch.tv/xqc",type:"Twitch"},
 {name:"IShowSpeed",pic:"https://commons.wikimedia.org/wiki/Special:FilePath/IShowSpeed_at_Chinatown_(Portrait)_01.jpg?width=240",url:"https://www.youtube.com/@IShowSpeed",type:"YouTube"},
 {name:"FaZe",pic:"https://commons.wikimedia.org/wiki/Special:FilePath/FaZe_Clan_2025_logo.jpg?width=240",url:"https://www.youtube.com/@FaZeClan",type:"YouTube"},
 {name:"Theo Von",pic:"https://commons.wikimedia.org/wiki/Special:FilePath/Theo_Von_Comedian.jpg?width=240",url:"https://www.youtube.com/@TheoVon",type:"Podcast"},
 {name:"Nelk Boys",pic:"",url:"https://www.youtube.com/@NELK",type:"YouTube"},
 {name:"SteveWillDoIt",pic:"",url:"https://www.youtube.com/@SteveWillDoIt",type:"Creator"},
 {name:"JRE",pic:"https://cloudfront-us-east-1.images.arcpublishing.com/gray/WUS6ESAOTJHR5P2SGAXQJZSVMY.jpg",url:"https://www.youtube.com/@joerogan",type:"Podcast"},
 {name:"MrBeast",pic:"",url:"https://www.youtube.com/@MrBeast",type:"YouTube"}
]


const seshDemoBots=[
 {id:"scout",name:"SeshScout",topic:"Gaming"},
 {id:"clip",name:"ClipCritic",topic:"Clips"},
 {id:"host",name:"RoomHost",topic:"Community"},
 {id:"podcast",name:"PodcastPal",topic:"Podcasts"},
 {id:"trivia",name:"TriviaBuddy",topic:"Games"},
 {id:"stream",name:"StreamFinder",topic:"Streaming"},
 {id:"setup",name:"SetupGuide",topic:"Help"},
 {id:"friendly",name:"SeshSidekick",topic:"Conversations"}
]
const seshDemoRoomPosts:any={
 lounge:[
  "What is everyone watching or playing tonight?",
  "Best open-mic moment you ever heard in a group chat?",
  "Tip: You can save a clip directly into My Clips from the homepage.",
  "Would your squad rather play trivia or Guess the Game?",
  "Anyone got a favorite podcast episode to recommend?",
  "If you could have one creator join a group call, who would it be?"
 ],
 gaming:[
  "What game has the best multiplayer right now?",
  "Controllers or keyboard and mouse for competitive matches?",
  "Drop your favorite loadout discussions here.",
  "Anybody want to try a gaming trivia round?",
  "What's your funniest accidental team wipe?"
 ],
 clips:[
  "Funny clips deserve captions. What's your best one-liner?",
  "You can save official video links in My Clips & Reels.",
  "Choose one: reaction highlights, game fails, or podcast moments?",
  "What's the best unexpected gaming reaction you've ever seen?"
 ],
 party:[
  "Party games are in the Games tab. Would You Rather is a good opener.",
  "Today's debate: co-op or competitive games?",
  "What's your most controversial harmless gaming hot take?",
  "Try starting a caption battle with a clip from the feed."
 ],
 music:[
  "Who has the best stream soundtrack?",
  "If you had a DJ room, which song would you open with?"
 ],
 sports:[
  "Biggest sports-game comeback you've ever pulled off?",
  "Football game clips or real match highlights tonight?"
 ]
}
const seshDemoComments:any={
 mw4gameplay:["This clip makes a solid loadout debate. Which setup would you test first?","That opening looks chaotic—in a good way.","Game footage always starts a conversation about tactics."],
 theopodcast:["Podcast clips really need context. What would you ask the guest?","This is the sort of conversation I'd save for later.","A funny one-liner can launch a whole chat room."],
 gta6trailer:["The details in this trailer give everyone something to debate.","Trailer reactions would make a great group watch.","Who else wants to discuss what changed from the first reveal?"],
 speedshow:["This is the kind of energy that makes an IRL stream unpredictable.","I'd save the best reaction from a full stream as a short clip.","Great topic for a creator chat room."],
 xgames:["That is a perfect start for an extreme-sports discussion.","Which sport should get its own channel?"],
 rogue:["What makes a stream worth staying for—gameplay or chat?","Best way to discover a new creator is a good clip."],
 podcast2:["This could launch a really funny conversation in The Lounge.","Podcast highlights deserve their own collection."]
}
function demoBotAnswer(text:string){
 const q=text.toLowerCase()
 if(/clip|reel|video|highlight|short/i.test(q))return "Save that video in My Clips, then tag it Gaming, Funny Moments or Podcasts so you can find it again."
 if(/room|join|invite|friend|chat/i.test(q))return "Open Rooms and jump into a conversation, or create a local test room. Real shared rooms are still being connected."
 if(/game|trivia|play|squad/i.test(q))return "My vote: start with Guess the Game, then challenge everyone to Would You Rather."
 if(/stream|live|kick|twitch|podcast/i.test(q))return "Suggestion: check the Live tab for official channel players. We won't claim a creator is live without a real source status."
 return "Good topic. What's the funniest version of that story, or what should the group debate next?"
}
function demoBotFor(index:number){const seed=seshDemoBots[index%seshDemoBots.length];const id=((index*7919)%10000)+1;return {...seed,id,name:seed.name+" · "+String(id).padStart(5,"0")}}

const initialRooms=[
 {id:"lounge",name:"The Lounge",desc:"Late nights and good conversations",members:22,privacy:"Public",symbol:"◌"},
 {id:"gaming",name:"Gaming Central",desc:"Squads, ranked matches, new releases",members:18,privacy:"Public",symbol:"⌘"},
 {id:"music",name:"Afterhours Radio",desc:"Music, DJs, live listening",members:14,privacy:"Public",symbol:"♫"},
 {id:"sports",name:"Sports & Culture",desc:"Games, highlights and debates",members:9,privacy:"Public",symbol:"◈"},
 {id:"creators",name:"Creator Corner",desc:"Go live, collaborate, build",members:7,privacy:"Public",symbol:"✳"},
 {id:"party",name:"Party Games Lounge",desc:"Play together and vote on wild prompts",members:1,privacy:"Public",symbol:"✦"},
 {id:"clips",name:"Clip Reactions",desc:"Share and debate hilarious stream moments",members:1,privacy:"Public",symbol:"◉"}
]
const creators=[
 {name:"JAYSTREAMZ",title:"Late night sessions & real talk",tag:"Just Chatting",photo:art[0]},
 {name:"ROGUEFPS",title:"Ranked night with the squad",tag:"Gaming",photo:art[1]},
 {name:"PRODBYECHO",title:"Inside the DJ booth",tag:"Music",photo:art[2]},
 {name:"SKYLINE",title:"Studio conversations",tag:"Podcasts",photo:art[4]},
 {name:"NORTHSHORE",title:"Weekend on the water",tag:"Outdoors",photo:art[3]},
 {name:"SNOWLINE",title:"Mountain sessions",tag:"Sports",photo:art[5]}
]
const featuredCreators=[
 {id:"kai",name:"Kai Cenat",source:"Twitch",channel:"kaicenat",url:"https://www.twitch.tv/kaicenat",description:"Just Chatting, creator events and community streams",badge:"CREATOR CHANNEL"},
 {id:"caseoh",name:"CaseOh",source:"Twitch",channel:"caseoh_",url:"https://www.twitch.tv/caseoh_",description:"Variety gaming and comedic live reactions",badge:"CREATOR CHANNEL"},
 {id:"xqc",name:"xQc",source:"Twitch",channel:"xqc",url:"https://www.twitch.tv/xqc",description:"Gaming, reactions and long-form streams",badge:"CREATOR CHANNEL"},
 {id:"speed",name:"IShowSpeed",source:"YouTube",channel:null,url:"https://www.youtube.com/@IShowSpeed",description:"High-energy gaming and entertainment",badge:"CREATOR CHANNEL"},
 {id:"jgod",name:"JGOD",source:"YouTube",channel:null,url:"https://www.youtube.com/@JGOD",description:"Call of Duty guides, gameplay and breakdowns",badge:"CREATOR CHANNEL"}
]
const currentGaming=[
 {id:"mw4",date:"Oct 28, 2026",category:"COD",title:"Modern Warfare 4 Season 1 arrives November 6",summary:"New multiplayer maps, modes and DMZ updates announced.",source:"PlayStation / Activision",url:"https://blog.playstation.com/2026/10/28/modern-warfare-4-season-1-everything-you-need-to-know-for-november-6-launch/"},
 {id:"xbnov",date:"Oct 30, 2026",category:"NEW RELEASES",title:"Xbox releases for November 2–6",summary:"This week's announced releases and Game Pass updates.",source:"Xbox Wire",url:"https://news.xbox.com/en-us/2026/10/30/next-week-on-xbox-new-games-for-november-2-to-6/"},
 {id:"psvote",date:"Nov 2, 2026",category:"COMMUNITY",title:"PlayStation opens October's Players' Choice",summary:"Vote for your favorite new game released last month.",source:"PlayStation Blog",url:"https://blog.playstation.com/2026/11/02/players-choice-vote-for-octobers-best-new-game-4/"},
 {id:"psstore",date:"Nov 2, 2026",category:"FEATURE",title:"20 years of PlayStation Store",summary:"Developers remember the games that surprised them.",source:"PlayStation Blog",url:"https://blog.playstation.com/2026/11/02/20-years-of-playstation-store-devs-share-the-great-games-that-surprised-them-most/"}
]
const creatorClips=[
 {id:"casevod",title:"CaseOh — recent full stream replay",category:"TWITCH VOD",creator:"CaseOh",summary:"Open an authentic recent Twitch broadcast; not a copied upload.",url:"https://www.twitch.tv/videos/2915402542",video:"2915402542"},
 {id:"kaiclips",title:"Kai Cenat — clip collection",category:"HIGHLIGHTS",creator:"Kai Cenat",summary:"Browse fan-favorite moments on his Twitch channel.",url:"https://www.twitch.tv/kaicenat/clips"},
 {id:"speedshorts",title:"IShowSpeed — official Shorts",category:"SHORT CLIPS",creator:"IShowSpeed",summary:"Go directly to videos from the creator's official channel.",url:"https://www.youtube.com/@IShowSpeed/shorts"},
 {id:"xqcclips",title:"xQc — Twitch clip collection",category:"HIGHLIGHTS",creator:"xQc",summary:"Jump to source clips and stream highlights.",url:"https://www.twitch.tv/xqc/clips"}
]
const partyRounds:any={
 "Would You Rather":[{q:"Would you rather have a game-changing aim assist OR perfect ping forever?",options:["Perfect ping","Better aim"]},{q:"Would you rather narrate your life like a streamer OR have an audience laugh track?",options:["Narrate everything","Live laugh track"]},{q:"Would you rather play only co-op games OR only competitive games for a year?",options:["Co-op only","Competitive only"]},{q:"Would you rather be famous for the worst clutch ever OR an accidental world record?",options:["Worst clutch","Accidental record"]}],
 "Gaming Trivia":[{q:"Which game's original mascot is a blue hedgehog?",options:["Sonic the Hedgehog","Crash Bandicoot","Rayman"],answer:0},{q:"Which game is famous for Creepers?",options:["Terraria","Minecraft","Fortnite"],answer:1},{q:"Which studio created the original Halo: Combat Evolved?",options:["Bungie","Valve","Naughty Dog"],answer:0},{q:"What is a 'GG' commonly short for?",options:["Go get","Good game","Great gear"],answer:1}],
 "Guess the Game":[{q:"Blocky world. Crafting. Green exploding enemies. Name the game.",options:["Minecraft","Roblox","Terraria"],answer:0},{q:"One player is secretly an impostor aboard a spaceship.",options:["Fall Guys","Among Us","Overcooked"],answer:1},{q:"You race through colorful tracks and throw blue shells.",options:["Forza","Mario Kart","Gran Turismo"],answer:1},{q:"You land on an island, collect loot, and try to be the last one standing.",options:["Fortnite","The Sims","Stardew Valley"],answer:0}],
 "Hot Take":[{q:"A great co-op game is more fun than winning a competitive match.",options:["Agree","Disagree"]},{q:"The funniest stream moments are always unplanned.",options:["Agree","Disagree"]},{q:"Chatting with random people can beat a perfectly planned event.",options:["Agree","Disagree"]},{q:"Old multiplayer games were better with smaller lobbies.",options:["Agree","Disagree"]}],
 "Caption Clash":[{q:"A friend says 'one more game' at 3:47 a.m. Give this moment a caption.",options:["Caption in chat","Next prompt"]},{q:"Your teammate's microphone is on and their dog starts calling the shots.",options:["Caption in chat","Next prompt"]},{q:"The whole squad is loading in but one friend is still updating the game.",options:["Caption in chat","Next prompt"]},{q:"Your friend tries to sound calm right after losing a 1v1.",options:["Caption in chat","Next prompt"]}]
}
const smokePrompts=[
 "What's the funniest thing somebody accidentally said on an open mic?",
 "What game had you laughing so hard you couldn't play?",
 "Which celebrity would survive one night in your gaming squad?",
 "Your group has to pick one theme song forever. What is it?",
 "What's the most ridiculous excuse for losing a match?",
 "One unpopular gaming opinion you will defend all night?",
 "What's the most embarrassing thing that happened during a group call?",
 "If you could invite any three creators into one voice room, who would it be?"
]

const seeds={lounge:[{id:"room-welcome",by:"SmokeSesh",kind:"system",text:"Welcome to The Lounge. This is a local preview. Messages are saved in this browser. Real accounts and cross-user chat have not been connected.",when:"Guide"},{id:"bot-sample-1",by:"SeshScout",kind:"sim_bot",bot:true,text:"BOT DEMO: What is everyone playing tonight? I can recommend a room or a party game.",when:"Demo"},{id:"bot-sample-2",by:"ClipCritic",kind:"sim_bot",bot:true,text:"BOT DEMO: Post a YouTube Short in chat and a preview card appears. What clip should we react to?",when:"Demo"},{"id":"bot-seed-3","by":"TriviaBuddy","kind":"sim_bot","bot":true,"text":"BOT DEMO: Anyone up for a quick Would You Rather round? Games are in the lounge.","when":"Demo"},{"id":"bot-seed-4","by":"PodcastPal","kind":"sim_bot","bot":true,"text":"BOT DEMO: Joe Rogan or Theo Von—what podcast moment had you laughing?","when":"Demo"},{"id":"bot-seed-5","by":"StreamFinder","kind":"sim_bot","bot":true,"text":"BOT DEMO: Looking for a creator? Open Live for official Twitch players.","when":"Demo"},{"id":"bot-seed-6","by":"RoomHost","kind":"sim_bot","bot":true,"text":"BOT DEMO: New here? Start in Gaming Central or create your own room.","when":"Demo"},{"id":"bot-seed-7","by":"SeshSidekick","kind":"sim_bot","bot":true,"text":"BOT DEMO: What's the most ridiculous thing your squad has said on mic?","when":"Demo"},{"id":"bot-seed-8","by":"SetupGuide","kind":"sim_bot","bot":true,"text":"BOT DEMO: My Clips lets you save and organize videos into categories.","when":"Demo"}],gaming:[{id:"game-welcome",by:"SmokeSesh",kind:"system",text:"Welcome to Gaming Central. Try /guide for help or open Games for local party rounds.",when:"Guide"}]}
const initialState={rooms:initialRooms,messages:seeds,following:[],name:"Guest",posts:0}
const iconStyle={fontSize:15,display:"inline-flex",width:22,justifyContent:"center",color:gold}
const btnBase={fontFamily:"inherit",cursor:"pointer",border:"1px solid #393832",borderRadius:9,padding:"10px 14px",background:"#171919",color:ink,fontWeight:650,fontSize:12,letterSpacing:".01em"}
const goldBtn={...btnBase,background:"linear-gradient(135deg,#F7DF9F 0%,#D49D40 55%,#A66D26 100%)",color:"#1C140A",border:"1px solid #F0C77C",boxShadow:"inset 0 1px 0 #FFF7D9AA, 0 2px 14px #A86B202D"}
const shellPanel={background:"linear-gradient(145deg,#171411,#0A0B0C 70%)",border:"1px solid #51412B",borderRadius:14,boxShadow:"inset 0 1px 0 #D8AD4A10,0 8px 26px #0007"}
const sub={fontSize:11,textTransform:"uppercase" as const,letterSpacing:".15em",fontWeight:740,color:"#8F918F"}
const titleStyle={fontSize:26,letterSpacing:"-.045em",fontWeight:760,lineHeight:1.1,margin:0}
function getSaved(){try{const v=localStorage.getItem("smokesesh_framer_preview_v1");if(v)return JSON.parse(v)}catch(e){}return initialState}

function BrandEmblem({size=37}:{size?:number}){
 return <svg width={size} height={size} viewBox="0 0 68 72" role="img" aria-label="SmokeSesh original gold smoke emblem" style={{flexShrink:0,overflow:"visible",filter:"drop-shadow(0 1px 5px #F9C55B88)"}}>
  <defs>
   <linearGradient id="smokeseshFlameGold" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#FFF6CC"/><stop offset=".31" stopColor="#FFC952"/><stop offset=".55" stopColor="#E4A73B"/><stop offset=".8" stopColor="#FFF2B0"/><stop offset="1" stopColor="#A15F14"/></linearGradient>
  </defs>
  <path d="M43 3C28 11 35 21 45 28c8 5 5 12-4 16 18-5 24-19 12-28-6-5-10-7-10-13Z" fill="url(#smokeseshFlameGold)"/>
  <path d="M31 7c5 10-5 14-10 23-5 9 2 14 11 17-3-9 5-15 8-21C43 19 35 13 31 7Z" fill="url(#smokeseshFlameGold)"/>
  <path d="M31 27c-16 9-20 22-8 29 8 5 18 2 29-7C36 55 19 48 32 36c5-5 5-7-1-9Z" fill="url(#smokeseshFlameGold)"/>
  <path d="M13 46C5 58 19 68 34 67c11-1 21-7 25-16-16 9-30 12-40 6-5-3-7-7-6-11Z" fill="url(#smokeseshFlameGold)"/>
  <path d="M38 8c-2 8 4 12 10 17M20 41c-7 9-1 13 7 16" stroke="#FFF7D5" strokeWidth="2.1" fill="none" strokeLinecap="round" opacity=".75"/>
 </svg>
}
function SeshRobot({size=48}:{size?:number}){
 return <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="SmokeSesh gold robot guide" style={{filter:"drop-shadow(0 0 5px #ECB34988)",flexShrink:0}}>
  <defs><linearGradient id="ssRobotGold" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#FFF8D4"/><stop offset=".35" stopColor="#EEC56D"/><stop offset=".8" stopColor="#A86D1D"/><stop offset="1" stopColor="#FFD889"/></linearGradient></defs>
  <path d="M32 3v7" stroke="#FFDB87" strokeWidth="3" strokeLinecap="round"/><circle cx="32" cy="5" r="4" fill="#FFE498"/>
  <path d="M12 23C12 11 22 9 32 9s20 2 20 14v17c0 11-9 16-20 16S12 51 12 40Z" fill="url(#ssRobotGold)" stroke="#FFF1BE" strokeWidth="2"/>
  <path d="M18 23h28c4 0 6 3 6 7v10c0 5-4 8-8 8H20c-5 0-8-3-8-8V30c0-4 2-7 6-7Z" fill="#080D17"/>
  <rect x="18" y="30" width="11" height="8" rx="4" fill="#31E4FF" stroke="#B8FBFF" strokeWidth="1.5"/><rect x="35" y="30" width="11" height="8" rx="4" fill="#31E4FF" stroke="#B8FBFF" strokeWidth="1.5"/>
  <path d="M28 44h8" stroke="#8DA7BC" strokeWidth="1.8" strokeLinecap="round"/>
  <path d="M10 32H5M54 32h5" stroke="#F9D88B" strokeWidth="5" strokeLinecap="round"/>
  <path d="M25 57h14" stroke="#F8D794" strokeWidth="4" strokeLinecap="round"/>
 </svg>
}
function RoomEmblem({type,size=28}:{type:string,size?:number}){let n=type.toLowerCase(),key=n.includes("gam")?"game":n.includes("music")?"music":n.includes("sport")?"sports":n.includes("creator")?"studio":n.includes("fish")?"fish":"chat";const shapes:any={game:<><path d="M6 9H5c-2 0-3 2-3 5l-1 4c0 2 3 3 5 1l4-3h4l4 3c2 2 5 1 5-1l-1-4c0-3-1-5-3-5z"/><path d="M7 11v6M4 14h6M16 13h1M19 16h1"/></>,music:<><path d="M9 17V4l12-2v13M9 7l12-2"/><ellipse cx="6" cy="18" rx="3.5" ry="2"/><ellipse cx="18" cy="16" rx="3.5" ry="2"/></>,sports:<><ellipse cx="12" cy="12" rx="10" ry="7" transform="rotate(-30 12 12)"/><path d="m9 9 6 6m-3-6 3 3m-9 0 3 3m7-6 3 3"/></>,studio:<><rect x="2" y="5" width="14" height="14" rx="3"/><path d="m16 10 6-4v12l-6-4zM9 8v8M5 12h8"/></>,fish:<><path d="M2 12c5-9 15-9 19 0-4 9-14 9-19 0zM21 12l2-4v8z"/><circle cx="7" cy="11" r="1"/></>,chat:<><path d="M3 4h18v13H9l-6 4z"/><path d="M7 9h10M7 13h6"/></>};return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#F0C579" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[key]}</svg>}


function ChatMediaItem({mediaId,mediaType,mediaName}:{mediaId:string,mediaType?:string,mediaName?:string}){
 const [src,setSrc]=React.useState("")
 React.useEffect(()=>{
  let disposed=false;let url=""
  clipDbRead(mediaId).then(blob=>{if(!disposed&&blob){url=URL.createObjectURL(blob);setSrc(url)}}).catch(()=>setSrc(""))
  return()=>{disposed=true;if(url)URL.revokeObjectURL(url)}
 },[mediaId])
 if(!src)return <p style={{fontSize:11,color:"#B9AD9C"}}>Loading your device-only attachment…</p>
 return <div style={{maxWidth:480,margin:"9px 0 12px",border:"1px solid #533A30",borderRadius:12,overflow:"hidden",background:"#0B0909"}}>
  {mediaType?.startsWith("image/")?<img loading="lazy" src={src} alt={mediaName||"Chat image attachment"} style={{width:"100%",display:"block",objectFit:"contain",maxHeight:320}}/>:<video src={src} controls playsInline preload="metadata" style={{width:"100%",display:"block",maxHeight:330}}/>}
  <div style={{fontSize:10,padding:"8px 10px",color:"#E0C8B4"}}>{mediaName||"Local media"} · Visible only in this browser</div>
 </div>
}
function ChatSourcePreview({text}:{text:string}){
 const token=text.match(/https?:\/\/[^\s<>"]+/i)?.[0]
 if(!token)return null
 const cleaned=token.replace(/[),.!?]+$/,"")
 const source=parseClipSource(cleaned)
 if(!source)return null
 if(source.kind==="youtube"&&"videoId" in source)return <a href={source.source} target="_blank" rel="noopener noreferrer" style={{display:"block",maxWidth:460,textDecoration:"none",borderRadius:12,overflow:"hidden",border:"1px solid #754D3E",background:"#1B1111",margin:"10px 0 13px"}}>
  <div style={{position:"relative",height:185,overflow:"hidden"}}><img loading="lazy" src={"https://i.ytimg.com/vi/"+source.videoId+"/hqdefault.jpg"} alt="Thumbnail of linked YouTube video" style={{width:"100%",height:"100%",objectFit:"cover"}}/><span style={{position:"absolute",top:"44%",left:"47%",color:"white",fontSize:27,textShadow:"0 0 8px #000"}}>▶</span></div>
  <div style={{padding:"10px 12px",color:"#E6D8C4",fontSize:11}}>YouTube video or Short · Open at source ↗</div>
 </a>
 return <a href={source.source} target="_blank" rel="noopener noreferrer" style={{display:"inline-flex",margin:"6px 0 12px",fontSize:11,padding:"9px 10px",border:"1px solid #704B36",borderRadius:8,color:"#F1CA92",textDecoration:"none",background:"#1F1712"}}>Open linked media ↗</a>
}

function Avatar({name,size=32}:{name:string,size?:number}){const palette=["#584A38","#30494C","#5D4345","#50563D"];let n=(name||"A").split("").reduce((a,c)=>a+c.charCodeAt(0),0);return <span style={{width:size,height:size,flexShrink:0,display:"grid",placeItems:"center",borderRadius:"50%",background:palette[n%4],border:"1px solid #66645B",color:"#F5E6D0",fontSize:size*.34,fontWeight:720}}>{(name||"A").slice(0,2).toUpperCase()}</span>}
function Section({title,right,children}:{title:string,right?:React.ReactNode,children:React.ReactNode}){return <section style={{marginTop:30}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:15}}><h2 style={{fontSize:17,fontWeight:720,letterSpacing:"-.02em",margin:0}}>{title}</h2>{right}</div>{children}</section>}

/**
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 */
export default function SmokeSeshDashboard(props:{style?:React.CSSProperties}){
 const [store,setStore]=useState<any>(initialState)


 const [botSearch,setBotSearch]=useState("")
 const [botCategory,setBotCategory]=useState("All")
 const [botResultPage,setBotResultPage]=useState(0)
 const [selectedAssistant,setSelectedAssistant]=useState(assistantRoster[0])
 const [assistantText,setAssistantText]=useState("")
 const [assistantHistory,setAssistantHistory]=useState<any[]>([])


 const [ownClipOpen,setOwnClipOpen]=useState("")
 const [ownClipComment,setOwnClipComment]=useState("")

 const [clips,setClips]=useState<any[]>([])
 const [clipsLoaded,setClipsLoaded]=useState(false)
 const [clipPanel,setClipPanel]=useState(false)
 const [clipEditId,setClipEditId]=useState("")
 const [clipMode,setClipMode]=useState("link")
 const [clipTitle,setClipTitle]=useState("")
 const [clipUrl,setClipUrl]=useState("")
 const [clipFile,setClipFile]=useState<File|null>(null)
 const [clipCategory,setClipCategory]=useState("Gaming")
 const [clipCollection,setClipCollection]=useState("Favorites")
 const [clipCaption,setClipCaption]=useState("")
 const [clipCrop,setClipCrop]=useState("cover")
 const [clipFilter,setClipFilter]=useState("All")
 const [clipCollectionFilter,setClipCollectionFilter]=useState("All collections")
 const [clipSearch,setClipSearch]=useState("")
 const [clipFavoritesOnly,setClipFavoritesOnly]=useState(false)
 const [activeClipId,setActiveClipId]=useState("")
 const [activeClipBlob,setActiveClipBlob]=useState("")
 const clipTouch=useRef(0)


 const [botDemoEnabled,setBotDemoEnabled]=useState(true)
 const [videoCommentDraft,setVideoCommentDraft]=useState("")
 const botTick=useRef(0)
 const videoBotTick=useRef(0)

 const [cNastyInviteOpen,setCNastyInviteOpen]=useState(false)

 const [ssSession,setSSSession]=useState<any>(null)
 const [ssEmail,setSSEmail]=useState("")
 const [ssPassword,setSSPassword]=useState("")
 const [ssNotice,setSSNotice]=useState("")
 const [ssBusy,setSSBusy]=useState(false)
 const [ssRooms,setSSRooms]=useState<any[]>([])
 const [ssRoom,setSSRoom]=useState("")
 const [ssMessages,setSSMessages]=useState<any[]>([])
 const [ssNames,setSSNames]=useState<Record<string,string>>({})
 const [ssDraft,setSSDraft]=useState("")

 const [ssPublicPosts,setSSPublicPosts]=useState<any[]>([])
 const [ssPostDraft,setSSPostDraft]=useState("")
 const [ssPostMedia,setSSPostMedia]=useState("")
 const [ssFeedError,setSSFeedError]=useState("")

 const [ssOnline,setSSOnline]=useState<number|null>(null)
 const [ssPresenceStatus,setSSPresenceStatus]=useState("Signed out")
 const [ssBotRows,setSSBotRows]=useState<any[]>([{"bot_id":1,"display_name":"Gaming Bot #00001","specialty":"Gaming","personality":"Helpful"},{"bot_id":2,"display_name":"Chat Rooms Bot #00002","specialty":"Chat Rooms","personality":"Helpful"},{"bot_id":3,"display_name":"Streaming Bot #00003","specialty":"Streaming","personality":"Helpful"},{"bot_id":4,"display_name":"Clips Bot #00004","specialty":"Clips","personality":"Helpful"},{"bot_id":5,"display_name":"Reels Bot #00005","specialty":"Reels","personality":"Helpful"},{"bot_id":6,"display_name":"Podcasts Bot #00006","specialty":"Podcasts","personality":"Helpful"},{"bot_id":7,"display_name":"Sports Bot #00007","specialty":"Sports","personality":"Helpful"},{"bot_id":8,"display_name":"Trivia Bot #00008","specialty":"Trivia","personality":"Helpful"},{"bot_id":9,"display_name":"Music Bot #00009","specialty":"Music","personality":"Helpful"},{"bot_id":10,"display_name":"Creator Tips Bot #00010","specialty":"Creator Tips","personality":"Helpful"},{"bot_id":11,"display_name":"Moderation Bot #00011","specialty":"Moderation","personality":"Helpful"},{"bot_id":12,"display_name":"Accessibility Bot #00012","specialty":"Accessibility","personality":"Helpful"},{"bot_id":13,"display_name":"Community Bot #00013","specialty":"Community","personality":"Helpful"},{"bot_id":14,"display_name":"Funny Stories Bot #00014","specialty":"Funny Stories","personality":"Helpful"},{"bot_id":15,"display_name":"Game Reviews Bot #00015","specialty":"Game Reviews","personality":"Helpful"},{"bot_id":16,"display_name":"New Releases Bot #00016","specialty":"New Releases","personality":"Helpful"},{"bot_id":17,"display_name":"Technology Bot #00017","specialty":"Technology","personality":"Helpful"},{"bot_id":18,"display_name":"Fishing Bot #00018","specialty":"Fishing","personality":"Helpful"},{"bot_id":19,"display_name":"Outdoors Bot #00019","specialty":"Outdoors","personality":"Helpful"},{"bot_id":20,"display_name":"Highlights Bot #00020","specialty":"Highlights","personality":"Helpful"},{"bot_id":21,"display_name":"Gaming Bot #00021","specialty":"Gaming","personality":"Playful"},{"bot_id":22,"display_name":"Chat Rooms Bot #00022","specialty":"Chat Rooms","personality":"Playful"},{"bot_id":23,"display_name":"Streaming Bot #00023","specialty":"Streaming","personality":"Playful"},{"bot_id":24,"display_name":"Clips Bot #00024","specialty":"Clips","personality":"Playful"}])
 const [ssBotCount,setSSBotCount]=useState<number|null>(10000)
 const [ssBotPage,setSSBotPage]=useState(0)
 const [ssBotFilter,setSSBotFilter]=useState("")
 const [ssBotError,setSSBotError]=useState("")


 const [ssTriviaRound,setSSTriviaRound]=useState<any>(null)
 const [ssTriviaBoard,setSSTriviaBoard]=useState<any[]>([])
 const [ssTriviaSeconds,setSSTriviaSeconds]=useState(180)
 const [ssTriviaOpen,setSSTriviaOpen]=useState(false)
 const [ssTriviaVoteChoice,setSSTriviaVoteChoice]=useState<number|null>(null)
 const [ssTriviaMessage,setSSTriviaMessage]=useState("")
 const [ssTriviaSubmitting,setSSTriviaSubmitting]=useState(false)
 const [ssTopicMoreOpen,setSSTopicMoreOpen]=useState(false)
 const ssTriviaBucket=useRef(-1)

 const [homeCategory,setHomeCategory]=useState("For You")
 const [activeShowcase,setActiveShowcase]=useState("")
 const [page,setPage]=useState("Discover")

 const [communityUploadOpen,setCommunityUploadOpen]=useState("")
 const [communityUploadComment,setCommunityUploadComment]=useState("")
 const [communityUploadFilter,setCommunityUploadFilter]=useState("All")
 const [creatorTarget,setCreatorTarget]=useState("lvdon")
 const [ssInviteTarget,setSSInviteTarget]=useState("")
 const [ssClaimStatus,setSSClaimStatus]=useState("")

 const [feedCategory,setFeedCategory]=useState("All")
 const [watchCreator,setWatchCreator]=useState("kai")
 const [iframeHost,setIframeHost]=useState("")
 const [clipOpen,setClipOpen]=useState("")
 const [gameType,setGameType]=useState("Would You Rather")
 const [round,setRound]=useState(0)
 const [gameChoice,setGameChoice]=useState("")
 const [gameScore,setGameScore]=useState(0)


 const chatMediaInput=useRef<HTMLInputElement>(null)
 async function sendMediaToRoom(file?:File){
  if(!file)return
  if(!(file.type.startsWith("image/")||file.type.startsWith("video/"))){notify("Select an image or video file.");return}
  if(file.size>30*1024*1024){notify("Choose an attachment under 30 MB for this local preview.");return}
  const id="room_media_"+Date.now()+"_"+Math.random().toString(36).slice(2)
  try{await clipDbPut(id,file)}catch(e){notify("Couldn't save media on this device.");return}
  const msg={id:"post_"+Date.now(),by:store.name||"Guest",mine:true,kind:"user",text:draft.trim().slice(0,700),mediaId:id,mediaType:file.type,mediaName:file.name.slice(0,90),when:new Date().toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}
  setStore((s:any)=>({...s,posts:(s.posts||0)+1,messages:{...s.messages,[active.id]:[...(s.messages?.[active.id]||[]),msg].slice(-200)}}))
  setDraft("");notify("Attachment saved locally. Other visitors cannot see it yet.")
 }

 const [roomMode,setRoomMode]=useState("Chat")
 const [roomSearch,setRoomSearch]=useState("")
 const [replyTo,setReplyTo]=useState<any>(null)
 const [editingMessageId,setEditingMessageId]=useState("")
 const [roomPollOpen,setRoomPollOpen]=useState(false)
 const [pollQuestion,setPollQuestion]=useState("")
 const [pollChoices,setPollChoices]=useState("")
 const [roomGuideOpen,setRoomGuideOpen]=useState(false)
 const [roomSettingsOpen,setRoomSettingsOpen]=useState(false)
 const [roomNameEdit,setRoomNameEdit]=useState("")
 const [roomDescEdit,setRoomDescEdit]=useState("")
 const messageScrollRef=useRef<HTMLDivElement>(null)

 const [room,setRoom]=useState("lounge")
 const [stream,setStream]=useState(0)
 const [period,setPeriod]=useState("Week")
 const [search,setSearch]=useState("")
 const [draft,setDraft]=useState("")
 const [newRoom,setNewRoom]=useState(false)
 const [newName,setNewName]=useState("")
 const [newDesc,setNewDesc]=useState("")
 const [newPrivacy,setNewPrivacy]=useState("Public")
 const [toast,setToast]=useState("")
 const [size,setSize]=useState(1360)
 const [capturing,setCapturing]=useState("")
 const [contrast,setContrast]=useState(false)
 const [profileName,setProfileName]=useState("")
 const root=useRef<HTMLDivElement>(null)
 const video=useRef<HTMLVideoElement>(null)
 const tracks=useRef<MediaStream|null>(null)
 useEffect(()=>{const st=getSaved();const messages:any={...(st.messages||{})};for(const key of Object.keys(messages)){messages[key]=(messages[key]||[]).filter((m:any)=>!(m.by==="Maya"&&m.text==="This is the kind of place I've been looking for.")&&!(m.by==="Rogue"&&(m.text==="Anybody working on something tonight?"||m.text==="What is everyone playing this week?"))).map((m:any,i:number)=>m.id?m:{...m,id:"legacy_"+key+"_"+i,mine:m.by===st.name})}for(const key of Object.keys(seeds)){if(!messages[key]?.length)messages[key]=(seeds as any)[key]}setStore({...st,messages,rooms:[...initialRooms.filter(r=>!(st.rooms||[]).some((x:any)=>x.id===r.id)),...(st.rooms||[])]});if(typeof window!=="undefined"){setIframeHost(window.location.hostname);const params=new URLSearchParams(window.location.search);const requested=params.get("ssPage");const ssTopic=params.get("ssTopic");if(["For You","Rooms","SmokenTell","Founding Father","Guides","Members"].includes(ssTopic||""))setHomeCategory(ssTopic as string);if(["Feed","Games","Live","Rooms","Room","Leaderboard","Studio","Reels","Bots","CNasty","Community","Store","Creator","Creators"].includes(requested||""))setPage(requested as string);const join=params.get("join");if(["lvdon","buddah"].includes(join||""))setSSInviteTarget(join||"");const creator=params.get("creator");if(["lvdon","buddah"].includes(creator||""))setCreatorTarget(creator||"lvdon")}},[])

 useEffect(()=>{try{const data=JSON.parse(localStorage.getItem("smokesesh_clip_library_v1")||"[]");if(Array.isArray(data))setClips(data.slice(0,1000))}catch(e){}setClipsLoaded(true)},[])
 useEffect(()=>{if(!clipsLoaded)return;try{localStorage.setItem("smokesesh_clip_library_v1",JSON.stringify(clips))}catch(e){notify("Browser storage is full. Export or remove clips.")}},[clips,clipsLoaded])
 useEffect(()=>{let disposed=false;let objectUrl="";const current=clips.find(c=>c.id===activeClipId);if(current?.kind==="file"){clipDbRead(current.id).then(blob=>{if(blob&&!disposed){objectUrl=URL.createObjectURL(blob);setActiveClipBlob(objectUrl)}else if(!disposed)setActiveClipBlob("")}).catch(()=>{if(!disposed)setActiveClipBlob("")})}else setActiveClipBlob("");return()=>{disposed=true;if(objectUrl)URL.revokeObjectURL(objectUrl)}},[activeClipId,clips])

 useEffect(()=>{try{localStorage.setItem("smokesesh_framer_preview_v1",JSON.stringify(store))}catch(e){}},[store])

 useEffect(()=>{
  if(!botDemoEnabled)return
  const emit=()=>{
   if(typeof document!=="undefined"&&document.visibilityState==="hidden")return
   botTick.current+=1
   const step=botTick.current
   const channels=["lounge","gaming","lounge","clips","lounge","party","lounge","music","lounge","sports"]
   const channel=channels[(step-1)%channels.length]
   const bot=demoBotFor(step-1)
   const lines=seshDemoRoomPosts[channel]||seshDemoRoomPosts.lounge
   const text=lines[Math.floor((step-1)/channels.length+step)%lines.length]
   const msg={id:"demo_bot_"+Date.now()+"_"+step,by:bot.name,bot:true,kind:"sim_bot",text,when:new Date().toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}
   setStore((s:any)=>({...s,messages:{...s.messages,[channel]:[...(s.messages?.[channel]||[]),msg].slice(-150)}}))
  }
  const first=window.setTimeout(emit,4500)
  const interval=window.setInterval(emit,17000)
  return()=>{window.clearTimeout(first);window.clearInterval(interval)}
 },[botDemoEnabled])
 useEffect(()=>{
  if(!activeShowcase||!botDemoEnabled)return
  const add=()=>{
   if(typeof document!=="undefined"&&document.visibilityState==="hidden")return
   videoBotTick.current+=1
   const bot=demoBotFor(videoBotTick.current+1)
   const phrases=seshDemoComments[activeShowcase]||seshDemoComments.mw4gameplay
   const text=phrases[(videoBotTick.current-1)%phrases.length]
   const msg={id:"video_bot_"+Date.now(),by:bot.name,bot:true,kind:"sim_bot",text,when:new Date().toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}
   setStore((s:any)=>({...s,videoComments:{...s.videoComments,[activeShowcase]:[...(s.videoComments?.[activeShowcase]||[]),msg].slice(-40)}}))
  }
  const first=window.setTimeout(add,5000)
  const interval=window.setInterval(add,20000)
  return()=>{clearTimeout(first);clearInterval(interval)}
 },[activeShowcase,botDemoEnabled])


 useEffect(()=>{
  if(page!=="Bots")return
  let active=true
  const url=SS_URL+"/rest/v1/ss_bot_registry?select=bot_id,handle,display_name,specialty,personality&enabled=eq.true&order=bot_id.asc&limit=24&offset="+(ssBotPage*24)+(ssBotFilter?"&specialty=eq."+encodeURIComponent(ssBotFilter):"")
  fetch(url,{headers:{apikey:SS_PUBLIC_KEY,Prefer:"count=exact"}})
   .then(async r=>{if(!r.ok)throw new Error("Registry HTTP "+r.status);const countText=r.headers.get("content-range")||"0/0";return {rows:await r.json(),count:parseInt(countText.split("/")[1]||"0",10)}})
   .then(data=>{if(active){setSSBotRows(Array.isArray(data.rows)?data.rows:[]);setSSBotCount(data.count||0);setSSBotError("")}})
   .catch(e=>{if(active){setSSBotRows([]);setSSBotError(e.message||"Bot registry unavailable")}})
  return()=>{active=false}
 },[page,ssBotPage,ssBotFilter])


 useEffect(()=>{
  try{
   const s=JSON.parse(sessionStorage.getItem("smokesesh_live_session")||"null")
   if(s?.access_token&&s?.user?.id&&s?.expires_at>Date.now()/1000+30)setSSSession(s)
  }catch(e){}
 },[])
 useEffect(()=>{
  if(!ssSession?.access_token){setSSRooms([]);setSSMessages([]);setSSOnline(null);return}
  let active=true
  ;(async()=>{
   const auth=ssHeaders(ssSession.access_token)
   const id=ssSession.user.id
   const p=await fetch(SS_URL+"/rest/v1/ss_profiles?select=user_id&user_id=eq."+encodeURIComponent(id),{headers:auth})
   if(p.ok){const rows=await p.json();if(!rows.length)await fetch(SS_URL+"/rest/v1/ss_profiles",{method:"POST",headers:auth,body:JSON.stringify({user_id:id,username:"sesh_"+id.replace(/-/g,"").slice(0,16),display_name:"SmokeSesh Member"})})}
   const r=await fetch(SS_URL+"/rest/v1/ss_rooms?select=id,slug,name,description,visibility&visibility=eq.public&order=name.asc",{headers:auth})
   if(!active)return
   if(r.ok){const data=await r.json();setSSRooms(data);setSSRoom(old=>old||(data[0]?.id||""))}
   else setSSNotice("Unable to load real chat rooms.")
  })().catch(()=>{if(active)setSSNotice("Supabase connection unavailable.")})
  return()=>{active=false}
 },[ssSession?.user?.id,ssSession?.access_token])
 useEffect(()=>{
  if(page!=="Community"||!ssSession?.access_token||!ssRoom)return
  ssRefreshMessages()
  const interval=window.setInterval(()=>{ssRefreshMessages()},4500)
  return()=>clearInterval(interval)
 },[page,ssSession?.access_token,ssRoom])
 useEffect(()=>{
  if(!ssSession?.access_token)return
  ssHeartbeat()
  const interval=window.setInterval(()=>{ssHeartbeat()},25000)
  return()=>clearInterval(interval)
 },[ssSession?.access_token])
 useEffect(()=>{
  if(!ssSession?.refresh_token)return
  const interval=window.setInterval(async()=>{
   if(!ssSession?.refresh_token||ssSession.expires_at>Date.now()/1000+240)return
   try{
    const r=await fetch(SS_URL+"/auth/v1/token?grant_type=refresh_token",{method:"POST",headers:ssHeaders(),body:JSON.stringify({refresh_token:ssSession.refresh_token})})
    if(!r.ok){setSSNotice("Login expired. Please sign in again.");return}
    const d=await r.json()
    const renewed={...d,expires_at:d.expires_at||Math.floor(Date.now()/1000)+(d.expires_in||3600)}
    sessionStorage.setItem("smokesesh_live_session",JSON.stringify(renewed))
    setSSSession(renewed)
   }catch(e){}
  },30000)
  return()=>clearInterval(interval)
 },[ssSession?.refresh_token,ssSession?.expires_at])


 useEffect(()=>{
  if(page!=="Feed")return
  let active=true
  const load=async()=>{
   try{
    const r=await fetch(SS_URL+"/rest/v1/ss_user_posts?select=id,author_id,body,media_url,created_at&order=created_at.desc&limit=30",{headers:{apikey:SS_PUBLIC_KEY}})
    if(!r.ok)throw new Error("Community feed HTTP "+r.status)
    const data=await r.json()
    if(active){setSSPublicPosts(Array.isArray(data)?data:[]);setSSFeedError("")}
   }catch(e:any){if(active)setSSFeedError(e?.message||"Could not load member posts")}
  }
  load()
  const interval=window.setInterval(load,15000)
  return()=>{active=false;clearInterval(interval)}
 },[page])


 useEffect(()=>{
  let active=true
  const sync=()=>{
   if(!active)return
   const bucket=Math.floor(Date.now()/180000)
   setSSTriviaSeconds(Math.max(0,Math.ceil(((bucket+1)*180000-Date.now())/1000)))
   if(bucket!==ssTriviaBucket.current){ssTriviaBucket.current=bucket;void ssTriviaRefresh()}
  }
  sync()
  const clock=window.setInterval(sync,1000)
  const poll=window.setInterval(()=>{if(active)void ssTriviaRefresh()},30000)
  return()=>{active=false;window.clearInterval(clock);window.clearInterval(poll)}
 },[])

 useEffect(()=>{if(!root.current)return;const ro=new ResizeObserver(entries=>setSize(entries[0].contentRect.width));ro.observe(root.current);return()=>ro.disconnect()},[])
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(""),2900);return()=>clearTimeout(t)},[toast])
 useEffect(()=>()=>{tracks.current?.getTracks().forEach(t=>t.stop())},[])
 const narrow=size<1220,mobile=size<710,sideWidth=narrow?0:210,rightWidth=narrow?0:270
 const rooms=store.rooms||initialRooms
 const active=rooms.find((r:any)=>r.id===room)||rooms[0]
 const msgs=store.messages?.[active.id]||[]
 function stopPreview(){tracks.current?.getTracks().forEach(t=>t.stop());tracks.current=null;if(video.current)video.current.srcObject=null;setCapturing("")}
 function goto(p:string){if(page==="Studio"&&p!=="Studio")stopPreview();setPage(p);setSearch("")}
 function openRoom(id:string){setRoom(id);setRoomMode("Chat");setRoomSearch("");setReplyTo(null);setEditingMessageId("");setRoomSettingsOpen(false);setRoomPollOpen(false);goto("Room")}
 function notify(t:string){setToast(t)}

 const ssHeaders=(token?:string,prefer?:string)=>{
  const h:Record<string,string>={apikey:SS_PUBLIC_KEY,"Content-Type":"application/json"}
  if(token)h.Authorization="Bearer "+token
  if(prefer)h.Prefer=prefer
  return h
 }
 const ssError=(v:any)=>v?.msg||v?.error_description||v?.message||v?.error||"Request failed"
 async function ssAuthenticate(mode:"signin"|"signup"){
  const email=ssEmail.trim().toLowerCase()
  if(!email||ssPassword.length<6){setSSNotice("Enter a valid email and a password of at least 6 characters.");return}
  setSSBusy(true);setSSNotice("")
  const route=mode==="signin"?"/auth/v1/token?grant_type=password":"/auth/v1/signup?redirect_to="+encodeURIComponent(window.location.origin+window.location.pathname+"?ssPage=Community"+(ssInviteTarget?"&join="+encodeURIComponent(ssInviteTarget):""))
  try{
   const r=await fetch(SS_URL+route,{method:"POST",headers:ssHeaders(),body:JSON.stringify({email,password:ssPassword})})
   const data=await r.json()
   if(!r.ok){setSSNotice(ssError(data));return}
   if(data.access_token&&data.user){
    const session={access_token:data.access_token,refresh_token:data.refresh_token,user:data.user,expires_at:data.expires_at||Math.floor(Date.now()/1000)+(data.expires_in||3600)}
    sessionStorage.setItem("smokesesh_live_session",JSON.stringify(session))
    setSSSession(session);setSSPassword("")
    setSSNotice("Signed in. Real member chat is enabled.")
   }else setSSNotice("Check your email to verify the account. This site's URL must be allowed in the shared Supabase Auth redirect settings.")
  }catch(e:any){setSSNotice(e?.message||"Could not reach the authentication server.")}
  finally{setSSBusy(false)}
 }

 async function ssRequestCreatorClaim(){
  if(!ssSession?.access_token||!ssSession.user?.id||!["lvdon","buddah"].includes(ssInviteTarget)){
   setSSClaimStatus("Sign in with your own verified account first.");return
  }
  try{
   const request=await fetch(SS_URL+"/rest/v1/ss_creator_claim_requests",{method:"POST",headers:ssHeaders(ssSession.access_token,"return=minimal"),body:JSON.stringify({creator_slug:ssInviteTarget,applicant_id:ssSession.user.id})})
   if(request.ok){setSSClaimStatus("Creator ownership request sent for review. No profile permissions have been granted yet.");return}
   const error=await request.json().catch(()=>({}))
   if(request.status===409){setSSClaimStatus("You've already requested this creator name. Approval is still pending.");return}
   setSSClaimStatus(ssError(error))
  }catch(e:any){setSSClaimStatus(e?.message||"Could not submit ownership request.")}
 }

 async function ssSignOut(){
  try{if(ssSession?.access_token)await fetch(SS_URL+"/auth/v1/logout",{method:"POST",headers:ssHeaders(ssSession.access_token)})}catch(e){}
  try{sessionStorage.removeItem("smokesesh_live_session")}catch(e){}
  setSSSession(null);setSSOnline(null);setSSNotice("Signed out.")
 }
 async function ssSendMessage(e?:React.FormEvent){
  if(e)e.preventDefault()
  if(!ssSession?.access_token||!ssRoom||!ssDraft.trim()||ssBusy)return
  setSSBusy(true);setSSNotice("")
  try{
   const r=await fetch(SS_URL+"/rest/v1/ss_messages",{method:"POST",headers:ssHeaders(ssSession.access_token,"return=minimal"),body:JSON.stringify({room_id:ssRoom,author_id:ssSession.user.id,body:ssDraft.trim().slice(0,2000)})})
   if(!r.ok){const d=await r.json();setSSNotice(ssError(d));return}
   setSSDraft("");await ssRefreshMessages()
  }catch(e:any){setSSNotice(e?.message||"Could not send message")}
  finally{setSSBusy(false)}
 }
 async function ssRefreshMessages(){
  if(!ssSession?.access_token||!ssRoom)return
  try{
   const r=await fetch(SS_URL+"/rest/v1/ss_messages?select=id,room_id,author_id,body,created_at&room_id=eq."+encodeURIComponent(ssRoom)+"&order=created_at.desc&limit=75",{headers:ssHeaders(ssSession.access_token)})
   if(!r.ok){setSSNotice("Message feed unavailable ("+r.status+").");return}
   const data=await r.json()
   if(!Array.isArray(data))return
   const ordered=[...data].reverse()
   setSSMessages(ordered)
   const ids=[...new Set(ordered.map((m:any)=>m.author_id))].filter(Boolean)
   if(ids.length){
    const p=await fetch(SS_URL+"/rest/v1/ss_profiles?select=user_id,display_name&user_id=in.("+ids.join(",")+")",{headers:ssHeaders(ssSession.access_token)})
    if(p.ok){const names=await p.json();if(Array.isArray(names))setSSNames(Object.fromEntries(names.map((x:any)=>[x.user_id,x.display_name])))}
   }
  }catch(e:any){setSSNotice("Chat connection unavailable.")}
 }
 async function ssHeartbeat(){
  if(!ssSession?.access_token)return
  const auth=ssSession.access_token,id=ssSession.user.id
  try{
   const patch=await fetch(SS_URL+"/rest/v1/ss_presence_sessions?user_id=eq."+encodeURIComponent(id),{method:"PATCH",headers:ssHeaders(auth,"return=representation"),body:JSON.stringify({last_seen_at:new Date().toISOString()})})
   if(!patch.ok)throw new Error("Heartbeat update failed.")
   const rows=await patch.json()
   if(Array.isArray(rows)&&!rows.length){
    const create=await fetch(SS_URL+"/rest/v1/ss_presence_sessions",{method:"POST",headers:ssHeaders(auth),body:JSON.stringify({user_id:id})})
    if(!create.ok)throw new Error("Heartbeat registration failed.")
   }
   setSSPresenceStatus("Connected")
   const cutoff=encodeURIComponent(new Date(Date.now()-90000).toISOString())
   const count=await fetch(SS_URL+"/rest/v1/ss_presence_sessions?select=user_id&last_seen_at=gte."+cutoff+"&limit=1",{headers:ssHeaders(auth,"count=exact")})
   if(count.ok){const info=(count.headers.get("content-range")||"").split("/").pop();const n=Number(info);setSSOnline(Number.isFinite(n)?n:null)}else setSSOnline(null)
  }catch(e){setSSPresenceStatus("Unavailable");setSSOnline(null)}
 }


 async function ssSubmitPost(e:React.FormEvent){
  e.preventDefault()
  if(!ssSession?.access_token){setSSFeedError("Sign in on the Live Members page to publish a real post.");return}
  const body=ssPostDraft.trim().slice(0,1200)
  if(!body)return
  let media_url:string|null=null
  if(ssPostMedia.trim()){
   try{
    const url=new URL(ssPostMedia.trim())
    if(url.protocol!=="https:")throw new Error("HTTPS required")
    media_url=url.href
   }catch(e){setSSFeedError("Enter a valid HTTPS media link.");return}
  }
  try{
   const r=await fetch(SS_URL+"/rest/v1/ss_user_posts",{method:"POST",headers:ssHeaders(ssSession.access_token,"return=minimal"),body:JSON.stringify({author_id:ssSession.user.id,body,media_url})})
   if(!r.ok){const d=await r.json();setSSFeedError(ssError(d));return}
   setSSPostDraft("");setSSPostMedia("");setSSFeedError("");notify("Your post was published to the SmokeSesh member feed.")
   const latest=await fetch(SS_URL+"/rest/v1/ss_user_posts?select=id,author_id,body,media_url,created_at&order=created_at.desc&limit=30",{headers:{apikey:SS_PUBLIC_KEY}})
   if(latest.ok)setSSPublicPosts(await latest.json())
  }catch(e:any){setSSFeedError(e?.message||"Could not publish post")}
 }


 async function ssTriviaRefresh(){
  const h={apikey:SS_PUBLIC_KEY,"Content-Type":"application/json"}
  try{
   const [roundResponse,boardResponse]=await Promise.all([
    fetch(SS_URL+"/rest/v1/rpc/ss_smokentell_current",{method:"POST",headers:h,body:"{}"}),
    fetch(SS_URL+"/rest/v1/rpc/ss_smokentell_round_board",{method:"POST",headers:h,body:"{}"})
   ])
   if(!roundResponse.ok)throw new Error("Question service unavailable")
   const rounds=await roundResponse.json()
   if(Array.isArray(rounds)&&rounds[0]){
    const fresh=rounds[0]
    setSSTriviaRound((old:any)=>{
     if(old?.round_key!==fresh.round_key){setSSTriviaVoteChoice(null);setSSTriviaMessage("")}
     return fresh
    })
   }
   if(boardResponse.ok){
    const board=await boardResponse.json()
    if(Array.isArray(board))setSSTriviaBoard(board.sort((a:any,b:any)=>b.points-a.points).slice(0,12))
   }
  }catch(e:any){setSSTriviaMessage(m=>m||(e?.message||"SmokenTell is currently unavailable"))}
 }
 async function ssTriviaSubmit(choice:number){
  if(ssTriviaSubmitting||ssTriviaVoteChoice!==null||!ssTriviaRound)return
  if(!ssSession?.access_token){setSSTriviaMessage("Sign in on the Members page to submit a real scored answer.");return}
  setSSTriviaSubmitting(true);setSSTriviaMessage("")
  try{
   const r=await fetch(SS_URL+"/rest/v1/rpc/ss_smokentell_vote",{
    method:"POST",headers:ssHeaders(ssSession.access_token),
    body:JSON.stringify({p_question_id:ssTriviaRound.question_id,p_choice_index:choice})
   })
   const body=await r.json()
   if(!r.ok){setSSTriviaMessage(body?.message||"Could not record your answer.");return}
   const score=Array.isArray(body)?body[0]:body
   setSSTriviaVoteChoice(choice)
   setSSTriviaMessage(score?.is_correct?"✓ Correct! +100 points":score?.awarded_points>0?"Close guess! +"+score.awarded_points+" points":"Answer recorded · 0 points this round")
  }catch(e:any){setSSTriviaMessage(e?.message||"Connection problem. Try again.")}
  finally{setSSTriviaSubmitting(false)}
 }

 function postText(channel:string,text:string,replyId?:string){
 const value=text.trim().slice(0,700);if(!value)return;
 const timestamp=new Date().toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})
 const makeId=()=>"msg_"+Date.now()+"_"+Math.random().toString(36).slice(2,9)
 const isGuide=value.toLowerCase().startsWith("/guide ")||value.toLowerCase()==="/guide"
 const isHelp=value.toLowerCase()==="/help"
 const actualText=isGuide?value.replace(/^\/guide\s*/i,"").trim():value
 const answer=isGuide?scriptedBotAnswer(actualText||"How do I use the chat rooms?","Rooms"):isHelp?"Commands: /guide <question> for a scripted SmokeSesh assistant. Use the Polls tab for voting, Games for party games, and My Clips for saved media.":""
 setStore((s:any)=>{
  const mine={id:makeId(),by:s.name||"Guest",mine:true,kind:"user",text:value,when:timestamp,replyId:replyId||null}
  const guide=answer?{id:makeId(),by:"Sesh Guide",mine:false,kind:"guide",text:answer,when:timestamp}:null
  return {...s,posts:s.posts+1,messages:{...s.messages,[channel]:[...(s.messages?.[channel]||[]),mine,...(guide?[guide]:[])].slice(-200)}}
 })
 if(botDemoEnabled&&!isGuide&&!isHelp){const reply=demoBotAnswer(value);const bot=demoBotFor(value.length%8);window.setTimeout(()=>{setStore((s:any)=>({...s,messages:{...s.messages,[channel]:[...(s.messages?.[channel]||[]),{id:"bot_reply_"+Date.now(),by:bot.name,bot:true,kind:"sim_bot",text:reply,when:new Date().toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}].slice(-150)}}))},3200)}
 setDraft("");setReplyTo(null);setRoomGuideOpen(false)
}

 function toggleReaction(channel:string,id:string,emoji:string){
  setStore((s:any)=>{const rooms=s.reactions||{},all=rooms[channel]||{},reaction=all[id]||{};return {...s,reactions:{...rooms,[channel]:{...all,[id]:{...reaction,[emoji]:!reaction[emoji]}}}}})
 }
 function togglePin(channel:string,id:string){
  setStore((s:any)=>{const pins=s.roomPins||{},list=pins[channel]||[];return {...s,roomPins:{...pins,[channel]:list.includes(id)?list.filter((x:string)=>x!==id):[...list,id]}}})
 }
 function editMessage(channel:string,id:string,newText:string){
  const val=newText.trim()
  if(!val)return
  setStore((s:any)=>({...s,messages:{...s.messages,[channel]:(s.messages?.[channel]||[]).map((m:any)=>m.id===id&&m.mine?{...m,text:val,edited:true}:m)}}))
  setEditingMessageId("");setDraft("");notify("Edited your local message.")
 }
 function deleteMessage(channel:string,id:string){
  setStore((s:any)=>({...s,messages:{...s.messages,[channel]:(s.messages?.[channel]||[]).filter((m:any)=>m.id!==id||!m.mine)},roomPins:{...s.roomPins,[channel]:(s.roomPins?.[channel]||[]).filter((x:string)=>x!==id)}}))
  notify("Removed your local message.")
 }
 function addPoll(channel:string){
  const question=pollQuestion.trim().slice(0,160)
  const choices=pollChoices.split("|").map(v=>v.trim()).filter(Boolean).slice(0,5)
  if(!question||choices.length<2){notify("Add a question and at least two options separated by |.");return}
  const poll={id:"poll_"+Date.now(),question,options:choices,votes:{},createdAt:Date.now()}
  setStore((s:any)=>({...s,polls:{...s.polls,[channel]:[...(s.polls?.[channel]||[]),poll]}}))
  setRoomMode("Polls");setRoomPollOpen(false);setPollQuestion("");setPollChoices("");notify("Poll created in this browser.")
 }
 function votePoll(channel:string,id:string,choice:number){
  setStore((s:any)=>({...s,polls:{...s.polls,[channel]:(s.polls?.[channel]||[]).map((p:any)=>p.id===id?{...p,votes:{...p.votes,local:choice}}:p)}}))
 }

 function sendVideoComment(id:string,text:string){
  const clean=text.trim().slice(0,350)
  if(!clean)return
  const comment={id:"viewer_"+Date.now(),by:store.name||"Guest",mine:true,text:clean,kind:"user",when:new Date().toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}
  setStore((s:any)=>({...s,videoComments:{...s.videoComments,[id]:[...(s.videoComments?.[id]||[]),comment].slice(-80)}}))
  setVideoCommentDraft("")
 }

 function saveRoomSettings(){
  if(!active.id.startsWith("room_")){notify("Built-in example rooms are read-only.");return}
  if(!roomNameEdit.trim()){notify("Enter a room name.");return}
  setStore((s:any)=>({...s,rooms:s.rooms.map((r:any)=>r.id===active.id?{...r,name:roomNameEdit.trim().slice(0,44),desc:roomDescEdit.trim().slice(0,120)}:r)}))
  setRoomSettingsOpen(false);notify("Local room details saved.")
 }

 async function startPreview(mode:"camera"|"screen"){stopPreview();try{const m=mode==="camera"?await navigator.mediaDevices.getUserMedia({video:true,audio:false}):await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});tracks.current=m;if(video.current){video.current.srcObject=m;video.current.play().catch(()=>{})}m.getVideoTracks()[0]?.addEventListener("ended",stopPreview);setCapturing(mode);notify("Local "+mode+" preview started — no one else can see it.")}catch(e){notify("Camera or screen access was not granted.")}}
 async function testMic(){try{const s=await navigator.mediaDevices.getUserMedia({audio:true});s.getTracks().forEach(t=>t.stop());notify("Microphone test successful. Voice rooms aren't connected yet.")}catch(e){notify("Microphone permission unavailable.")}}
 const points=(store.posts||0)*10
 const rankNames=[{name:"JayStreamz",value:4328},{name:"LunaRae",value:3894},{name:"RogueFPS",value:3617},{name:"KozuVT",value:3189},{name:"ProdByEcho",value:2952},{name:store.name||"Guest",value:points}]
 const factor=period==="Week"?1:period==="Month"?3:8
 const ranks=rankNames.map((r,i)=>({...r,value:i===5?r.value:r.value*factor})).sort((a,b)=>b.value-a.value)
 const matched=rooms.filter((r:any)=>(r.name+" "+r.desc).toLowerCase().includes(search.toLowerCase()))
 const action=(text:string,fn:()=>void,filled=false,disabled=false)=><button disabled={disabled} onClick={fn} style={filled?goldBtn:btnBase}>{text}</button>


 function askAssistant(text:string){
  const q=text.trim();if(!q)return
  const bot=selectedAssistant
  const reply=scriptedBotAnswer(q,bot.topic)
  setAssistantHistory(h=>[...h,{who:"You",text:q},{who:bot.name,text:reply}].slice(-32))
  setAssistantText("")
 }
 function chooseAssistant(b:any){setSelectedAssistant(b);setAssistantHistory([{who:b.name,text:"I'm the "+b.topic.toLowerCase()+" "+b.role.toLowerCase()+". Ask me for recommendations, room ideas, or help using SmokeSesh. I'm a scripted preview assistant."}])}


 function ownerLike(id:string){setStore((s:any)=>({...s,ownerLikes:{...(s.ownerLikes||{}),[id]:!s.ownerLikes?.[id]}}))}
 function ownerComment(id:string){
  const value=ownClipComment.trim().slice(0,280)
  if(!value)return
  const entry={id:"preview_comment_"+Date.now(),by:store.name||"You",text:value,createdAt:Date.now()}
  setStore((s:any)=>({...s,ownerComments:{...(s.ownerComments||{}),[id]:[...(s.ownerComments?.[id]||[]),entry]}}))
  setOwnClipComment("")
 }
 function ownerSave(id:string){
  const source=ownerPreviewClips.find(c=>c.id===id)
  if(!source)return
  const clip={...source,kind:"preview",source:"",favorite:true,createdAt:Date.now(),crop:"contain"}
  setClips(c=>c.some(x=>x.id===clip.id)?c:[clip,...c])
  setActiveClipId(id);goto("Reels");notify("Saved to your My Gameplay collection.")
 }


 function uploadReaction(id:string){
  setStore((s:any)=>({...s,communityMediaLikes:{...(s.communityMediaLikes||{}),[id]:!s.communityMediaLikes?.[id]}}))
 }
 function uploadComment(id:string){
  const content=communityUploadComment.trim().slice(0,400)
  if(!content)return
  setStore((s:any)=>({...s,communityMediaComments:{...(s.communityMediaComments||{}),[id]:[...(s.communityMediaComments?.[id]||[]),{id:"local_"+Date.now(),by:s.name||"Guest",text:content}]}}))
  setCommunityUploadComment("")
 }
 function uploadBookmark(id:string){
  setStore((s:any)=>({...s,communityMediaSaves:{...(s.communityMediaSaves||{}),[id]:!s.communityMediaSaves?.[id]}}))
  notify("Saved to your local SmokeSesh preview collection.")
 }
 function openCreator(slug:string){
  if(!["lvdon","buddah"].includes(slug))return
  setCreatorTarget(slug)
  goto("Creator")
 }

 function loadClipForm(item?:any){
  setClipEditId(item?.id||"");setClipMode(item?.kind==="file"?"file":"link");setClipTitle(item?.title||"");setClipUrl(item?.source||"");setClipFile(null);setClipCategory(item?.category||"Gaming");setClipCollection(item?.collection||"Favorites");setClipCaption(item?.caption||"");setClipCrop(item?.crop||"cover");setClipPanel(true)
 }
 function closeClipForm(){setClipPanel(false);setClipEditId("");setClipFile(null)}
 function saveCuratedClip(info:any){
  const parsed=parseClipSource(info.url);if(!parsed){notify("Unsupported clip source.");return}
  const matching=clips.find(c=>c.source===parsed.source)
  if(matching){setActiveClipId(matching.id);goto("Reels");notify("Already in My Clips.");return}
  const id="clip_"+Date.now()+"_"+Math.random().toString(36).slice(2,7)
  const item={id,...parsed,title:info.title,category:info.category||"Streams",collection:"Saved from Feed",caption:info.creator+" · "+(info.detail||"Source clip"),crop:"contain",favorite:false,createdAt:Date.now()}
  setClips(prev=>[item,...prev]);setActiveClipId(id);notify("Saved to My Clips.")
 }
 async function submitClip(e:React.FormEvent){
  e.preventDefault()
  const title=clipTitle.trim().slice(0,100);if(!title){notify("Give the clip a title.");return}
  const collection=clipCollection.trim().slice(0,42)||"Unsorted"
  if(clipEditId){
   setClips(prev=>prev.map(c=>c.id===clipEditId?{...c,title,category:clipCategory,collection,caption:clipCaption.trim().slice(0,260),crop:clipCrop}:c))
   closeClipForm();notify("Clip details saved.");return
  }
  const id="clip_"+Date.now()+"_"+Math.random().toString(36).slice(2,7)
  let source:any
  if(clipMode==="file"){
   if(!clipFile){notify("Choose a video file.");return}
   if(clipFile.size>250*1024*1024){notify("For this prototype, choose a video under 250 MB.");return}
   if(!clipFile.type.startsWith("video/")){notify("Choose a supported video file.");return}
   try{await clipDbPut(id,clipFile)}catch(err){notify("Could not store this video on your device.");return}
   source={kind:"file",source:"",filename:clipFile.name}
  }else{
   source=parseClipSource(clipUrl)
   if(!source){notify("Paste a valid HTTPS video or source link.");return}
  }
  const item={...source,id,title,category:clipCategory,collection,caption:clipCaption.trim().slice(0,260),crop:clipCrop,favorite:false,createdAt:Date.now()}
  setClips(prev=>[item,...prev]);setActiveClipId(id);closeClipForm();goto("Reels");notify("Clip added to your local library.")
 }
 function removeClip(item:any){
  if(typeof window!=="undefined"&&!window.confirm("Delete this saved clip from SmokeSesh?"))return
  setClips(prev=>prev.filter(c=>c.id!==item.id))
  if(item.kind==="file")clipDbRemove(item.id).catch(()=>{})
  if(activeClipId===item.id)setActiveClipId("")
  notify("Clip removed.")
 }
 function toggleClipFavorite(item:any){setClips(prev=>prev.map(c=>c.id===item.id?{...c,favorite:!c.favorite}:c))}

 const navItems=[["▦","Discover"],["●","Community"],["◉","Live"],["▥","Feed"],["▣","Reels"],["✦","Bots"],["▤","Rooms"],["✦","Games"],["♜","Leaderboard"],["▣","Studio"],["◌","Profile"]]
 const area=mobile?{display:"block"}:{display:"grid",gridTemplateColumns:narrow?"minmax(0,1fr)":"210px minmax(0,1fr) 270px"}
 const roomButton=(r:any)=><button key={r.id} onClick={()=>openRoom(r.id)} style={{...shellPanel,color:ink,padding:0,overflow:"hidden",textAlign:"left",fontFamily:"inherit",cursor:"pointer",minWidth:0,width:"100%"}}>
  <div style={{height:94,position:"relative",overflow:"hidden",background:"#201B16"}}>
  <img src={r.id.includes("gaming")?art[1]:r.id.includes("music")?art[2]:r.id.includes("sports")?art[5]:r.id.includes("creator")?art[4]:art[6]} alt={"Photography for "+r.name} style={{width:"100%",height:"100%",objectFit:"cover",filter:"brightness(.55) saturate(.8)"}}/>
  <span style={{position:"absolute",left:12,bottom:10,width:38,height:38,borderRadius:10,background:"#090909DD",border:"1px solid #BD904B",display:"grid",placeItems:"center"}}><RoomEmblem type={r.id} size={23}/></span></div>
 <div style={{padding:"13px 14px"}}><div style={{fontSize:14,fontWeight:750}}>{r.name}</div><div style={{color:muted,fontSize:11,marginTop:4}}>{r.desc}</div><div style={{display:"flex",justifyContent:"space-between",fontSize:11,color:"#BEAD95",marginTop:15,paddingTop:11,borderTop:"1px solid #473923"}}><span>{r.privacy==="Private"?"Private demo":"Enter room →"}</span><span>{r.id.startsWith("room_")?"Your device":"Sample · "+r.members}</span></div></div></button>
 const streamCard=(c:any,i:number)=><button key={c.name} onClick={()=>{setStream(i);goto("Watch")}} style={{border:"1px solid #594528",padding:0,borderRadius:13,background:"#0F1010",color:ink,textAlign:"left",cursor:"pointer",fontFamily:"inherit",minWidth:0,overflow:"hidden",boxShadow:"0 12px 28px #0009"}}>
 <div style={{height:mobile?185:170,position:"relative",overflow:"hidden",background:"#242424"}}><img src={c.photo} alt={"Real demo photography: "+c.tag} style={{width:"100%",height:"100%",objectFit:"cover",filter:"brightness(.83) contrast(1.04)"}}/><div style={{position:"absolute",inset:0,background:"linear-gradient(0deg,#0008,transparent 60%)"}}/><span style={{position:"absolute",top:11,left:11,fontSize:10,letterSpacing:".09em",fontWeight:800,background:"#A52A27",color:"#FFF",borderRadius:4,padding:"6px 8px"}}>● CONCEPT</span><span style={{position:"absolute",bottom:10,left:11,fontSize:10,background:"#070707CC",padding:"4px 7px",borderRadius:5,color:"#F3D499"}}>{c.tag.toUpperCase()}</span></div>
 <div style={{display:"flex",gap:9,alignItems:"center",padding:"12px 11px"}}><Avatar name={c.name} size={34}/><div style={{minWidth:0}}><strong style={{display:"block",fontSize:12,fontWeight:750}}>{c.title}</strong><span style={{fontSize:11,color:muted}}>{c.name.toLowerCase()} · Sample channel</span></div></div></button>
 const periodPicker=<div style={{display:"flex",gap:5,background:"#1A1C1C",padding:4,borderRadius:8}}>{["Week","Month","All"].map(p=><button key={p} onClick={()=>setPeriod(p)} style={{border:0,borderRadius:6,padding:"7px 11px",background:period===p?gold:"transparent",color:period===p?"#15120C":muted,fontSize:11,fontWeight:720,cursor:"pointer"}}>{p}</button>)}</div>
 const rankings=<div>{ranks.map((r,i)=><div key={r.name} style={{display:"flex",alignItems:"center",gap:10,padding:"12px 0",borderBottom:i<ranks.length-1?"1px solid "+line:"none"}}><span style={{color:i===0?gold:muted,fontSize:12,fontWeight:760,width:20,textAlign:"center"}}>{String(i+1).padStart(2,"0")}</span><Avatar name={r.name} size={30}/><div style={{flex:1,fontSize:12,fontWeight:650}}>{r.name}</div><div style={{fontSize:12,fontWeight:690,color:gold}}>{r.value.toLocaleString()} <span style={{fontSize:10,color:muted,fontWeight:500}}>pts</span></div></div>)}</div>
 const chat=<div style={{...shellPanel,padding:15,marginTop:17}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><b style={{fontSize:14}}>Community chat</b><span style={{color:muted,fontSize:10}}>LOCAL DEMO</span></div><div aria-live="polite" style={{height:225,overflowY:"auto",padding:"8px 0 10px"}}>{(store.messages?.lounge||[]).map((m:any,i:number)=><div key={i} style={{fontSize:12,lineHeight:1.5,margin:"12px 0",overflowWrap:"anywhere"}}><span style={{color:gold,fontWeight:680,marginRight:7}}>{m.by}</span><span style={{color:"#6E7472",fontSize:10}}>{m.when} </span><div style={{color:"#D2D0CB",marginTop:3}}>{m.text}</div></div>)}</div><form onSubmit={e=>{e.preventDefault();postText("lounge",draft)}} style={{display:"flex",gap:6}}><input value={draft} onChange={e=>setDraft(e.target.value)} maxLength={350} placeholder="Send a message" aria-label="Local chat message" style={{flex:1,minWidth:0,background:"#1A1B1B",color:ink,border:"1px solid #373737",borderRadius:7,padding:10,fontFamily:"inherit",fontSize:12}}/><button type="submit" style={{...goldBtn,padding:"8px 12px"}}>➤</button></form></div>

 const pinnedIds=store.roomPins?.[active.id]||[]
 const roomPolls=store.polls?.[active.id]||[]
 const visibleRoomMessages=(roomMode==="Pins"?msgs.filter((m:any)=>pinnedIds.includes(m.id)):msgs).filter((m:any)=>!roomSearch||((m.text||"")+" "+(m.by||"")).toLowerCase().includes(roomSearch.toLowerCase()))
 const messageRow=(m:any,i:number)=><div key={m.id||i} style={{display:"flex",gap:11,marginBottom:18,alignItems:"flex-start",padding:"10px 8px",borderRadius:10,background:m.kind==="guide"?"#241F16":m.kind==="system"?"#1B1A16":m.kind==="sim_bot"?"#20180D":"transparent",border:m.kind==="guide"?"1px solid #554028":m.kind==="system"?"1px dashed #55462D":m.kind==="sim_bot"?"1px solid #57411F":"1px solid transparent"}}>
  <Avatar name={m.by||"Guest"} size={34}/>
  <div style={{flex:1,minWidth:0}}>
   <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
    <b style={{fontSize:12,color:m.kind==="guide"?gold:m.mine?"#F5F0E5":"#D7C4A7"}}>{m.by||"Guest"}</b>
    {m.kind==="guide"&&<span style={{fontSize:9,color:gold,border:"1px solid #6D502C",padding:"3px 5px",borderRadius:5}}>SCRIPTED BOT</span>}
    {m.bot&&<span style={{fontSize:9,color:"#F8CB7A",border:"1px solid #6B4B26",padding:"3px 6px",borderRadius:5}}>BOT · DEMO</span>}
    {m.kind==="system"&&<span style={{fontSize:9,color:gold}}>SYSTEM / DEMO</span>}
    {m.mine&&<span style={{fontSize:9,color:"#B0A79A"}}>YOU</span>}
    <span style={{fontSize:10,color:"#958A7D"}}>{m.when||""}{m.edited?" · edited":""}{pinnedIds.includes(m.id)?" · 📌 pinned":""}</span>
   </div>
   {m.replyId&&<div style={{fontSize:11,padding:"5px 8px",borderLeft:"2px solid "+gold,background:"#242019",color:"#D1C2AF",margin:"8px 0",maxWidth:400}}>↳ {(msgs.find((x:any)=>x.id===m.replyId)?.text||"Original message unavailable").slice(0,110)}</div>}
   <p style={{margin:"7px 0 10px",color:ink,fontSize:13,lineHeight:1.65,whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{m.text}</p>
   {m.mediaId&&<ChatMediaItem mediaId={m.mediaId} mediaType={m.mediaType} mediaName={m.mediaName}/>}
   {m.text&&<ChatSourcePreview text={m.text}/>}
   <div style={{display:"flex",gap:5,alignItems:"center",flexWrap:"wrap"}}>
    {m.kind!=="system"&&["👍","😂","🔥","💛"].map(emoji=><button key={emoji} onClick={()=>toggleReaction(active.id,m.id||String(i),emoji)} aria-label={"React "+emoji+" to message"} aria-pressed={!!store.reactions?.[active.id]?.[m.id]?.[emoji]} style={{border:"1px solid "+(store.reactions?.[active.id]?.[m.id]?.[emoji]?gold:"#3B3327"),borderRadius:7,padding:"4px 7px",fontSize:11,background:store.reactions?.[active.id]?.[m.id]?.[emoji]?"#34271A":"#191715",color:ink,cursor:"pointer"}}>{emoji}{store.reactions?.[active.id]?.[m.id]?.[emoji]?" 1":""}</button>)}
    <button onClick={()=>{setReplyTo(m);setRoomMode("Chat");setEditingMessageId("")}} style={{...btnBase,padding:"5px 8px",fontSize:10}}>↳ Reply</button>
    <button onClick={()=>togglePin(active.id,m.id)} style={{...btnBase,padding:"5px 8px",fontSize:10}}>{pinnedIds.includes(m.id)?"Unpin":"Pin"}</button>
    {m.mine&&<><button onClick={()=>{setEditingMessageId(m.id);setReplyTo(null);setDraft(m.text)}} style={{...btnBase,padding:"5px 8px",fontSize:10}}>Edit</button><button onClick={()=>deleteMessage(active.id,m.id)} style={{...btnBase,padding:"5px 8px",fontSize:10,color:"#D7A88A"}}>Delete</button></>}
    {!m.mine&&!m.bot&&m.kind!=="system"&&m.kind!=="guide"&&<button onClick={()=>notify("Real reports will be enabled with moderation backend.")} style={{...btnBase,padding:"5px 8px",fontSize:10}}>Report</button>}
   </div>
  </div>
 </div>
 const pollPanel=<div style={{padding:16}}>
  {roomPolls.length===0&&<div style={{padding:20,textAlign:"center",color:muted,fontSize:12}}>No polls yet. Create one to invite votes locally.</div>}
  {roomPolls.map((poll:any)=><div key={poll.id} style={{...shellPanel,padding:16,marginBottom:12}}>
   <div style={{fontSize:10,color:gold,fontWeight:780,letterSpacing:".12em",marginBottom:8}}>ROOM POLL · LOCAL DEMO</div>
   <h3 style={{fontSize:14,margin:"0 0 15px"}}>{poll.question}</h3>
   <div style={{display:"grid",gap:7}}>{poll.options.map((choice:string,index:number)=>{
    const count=Object.values(poll.votes||{}).filter(v=>v===index).length
    const chosen=poll.votes?.local===index
    return <button key={index} onClick={()=>votePoll(active.id,poll.id,index)} style={{...btnBase,textAlign:"left",display:"flex",justifyContent:"space-between",borderColor:chosen?gold:"#4D4234",background:chosen?"#392B1B":"#1C1B19"}}><span>{choice}</span><span style={{color:chosen?gold:muted}}>{count} vote{count===1?"":"s"}</span></button>})}</div>
   <p style={{fontSize:10,color:muted,margin:"12px 0 0"}}>Votes here only represent this browser. No other users' votes are collected yet.</p>
  </div>)}
  {roomPollOpen?<form onSubmit={e=>{e.preventDefault();addPoll(active.id)}} style={{...shellPanel,padding:14,display:"grid",gap:9}}>
   <label style={{fontSize:11,color:muted}}>Question<input required value={pollQuestion} onChange={e=>setPollQuestion(e.target.value)} maxLength={160} placeholder="What's the best multiplayer game?" style={{display:"block",marginTop:6,width:"100%",boxSizing:"border-box",background:"#1A1917",color:ink,padding:10,border:"1px solid #55442C",borderRadius:8}}/></label>
   <label style={{fontSize:11,color:muted}}>Answer options — separate with |<input required value={pollChoices} onChange={e=>setPollChoices(e.target.value)} placeholder="Option 1 | Option 2 | Option 3" style={{display:"block",marginTop:6,width:"100%",boxSizing:"border-box",background:"#1A1917",color:ink,padding:10,border:"1px solid #55442C",borderRadius:8}}/></label>
   <div style={{display:"flex",gap:8}}><button style={goldBtn} type="submit">Create poll</button><button style={btnBase} type="button" onClick={()=>setRoomPollOpen(false)}>Cancel</button></div>
  </form>:<button style={goldBtn} onClick={()=>setRoomPollOpen(true)}>＋ Create poll</button>}
 </div>
 const roomView=<>
  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:15,flexWrap:"wrap",marginBottom:15}}>
   <div style={{display:"flex",alignItems:"center",gap:13}}><span style={{width:56,height:56,borderRadius:14,border:"1px solid #A7834D",background:"#211A13",display:"grid",placeItems:"center",boxShadow:"inset 0 0 18px #B2812430"}}><RoomEmblem type={active.id} size={31}/></span><div><div style={{...sub,color:gold}}>SMOKESESH / CHAT ROOM</div><h1 style={{...titleStyle,fontSize:23,marginTop:3}}>{active.name}</h1><div style={{fontSize:11,color:muted,marginTop:5}}>{active.privacy==="Private"?"Private preview — access not enforced":"Public room preview"} · Demo chat only; see Live Members for real account chat</div></div></div>
   <div style={{display:"flex",gap:7,flexWrap:"wrap"}}><button style={{...btnBase,borderColor:botDemoEnabled?"#8D6833":"#4D3824",color:botDemoEnabled?gold:muted}} onClick={()=>setBotDemoEnabled(v=>!v)} aria-pressed={botDemoEnabled}>{botDemoEnabled?"● Demo bots: On":"○ Demo bots: Paused"}</button><button style={btnBase} onClick={()=>goto("Rooms")}>← All rooms</button>{active.id.startsWith("room_")&&<button style={btnBase} onClick={()=>{setRoomNameEdit(active.name);setRoomDescEdit(active.desc);setRoomSettingsOpen(v=>!v)}}>⚙ Settings</button>}</div>
  </div>
  {roomSettingsOpen&&<form onSubmit={e=>{e.preventDefault();saveRoomSettings()}} style={{...shellPanel,padding:16,display:"grid",gap:9,marginBottom:14}}>
   <label style={{fontSize:11,color:muted}}>Room name<input value={roomNameEdit} onChange={e=>setRoomNameEdit(e.target.value)} maxLength={44} required style={{display:"block",width:"100%",boxSizing:"border-box",marginTop:5,padding:9,background:"#1A1917",color:ink,border:"1px solid #52432E",borderRadius:8}}/></label>
   <label style={{fontSize:11,color:muted}}>Description<input value={roomDescEdit} onChange={e=>setRoomDescEdit(e.target.value)} maxLength={120} style={{display:"block",width:"100%",boxSizing:"border-box",marginTop:5,padding:9,background:"#1A1917",color:ink,border:"1px solid #52432E",borderRadius:8}}/></label>
   <p style={{color:muted,fontSize:10,margin:0}}>This only changes a room on your device. Private mode is not an authorization mechanism.</p><div style={{display:"flex",gap:7}}><button style={goldBtn} type="submit">Save room</button><button style={btnBase} type="button" onClick={()=>setRoomSettingsOpen(false)}>Cancel</button></div>
  </form>}
  <div style={{display:"grid",gridTemplateColumns:size>1300?"minmax(0,1fr) 220px":"1fr",gap:13,alignItems:"start"}}>
   <div style={{...shellPanel,overflow:"hidden"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"12px 13px",gap:9,flexWrap:"wrap",borderBottom:"1px solid #514029",background:"#15120E"}}>
     <div role="tablist" aria-label="Chat room panels" style={{display:"flex",gap:6}}>{["Chat","Pins","Polls"].map(tab=><button key={tab} role="tab" aria-selected={roomMode===tab} onClick={()=>setRoomMode(tab)} style={{...btnBase,padding:"8px 12px",fontSize:11,background:roomMode===tab?"#57401E":"#1B1916",color:roomMode===tab?"#FFE1A4":ink,borderColor:roomMode===tab?gold:"#3C3226"}}>{tab}{tab==="Pins"&&pinnedIds.length?" · "+pinnedIds.length:""}</button>)}</div>
     {roomMode!=="Polls"&&<input value={roomSearch} onChange={e=>setRoomSearch(e.target.value)} aria-label="Search room messages" placeholder="Search messages" style={{width:180,maxWidth:"100%",padding:"9px 10px",borderRadius:8,background:"#1C1B19",border:"1px solid #4B3D2D",color:ink,fontSize:11}}/>}
    </div>
    {roomMode==="Polls"?pollPanel:<>
     <div ref={messageScrollRef} aria-live="polite" style={{height:440,overflowY:"auto",padding:mobile?11:19}}>
      {roomMode==="Chat"&&<div style={{marginBottom:20,padding:13,background:"#211B12",border:"1px solid #574128",borderRadius:10,display:"flex",gap:10,alignItems:"start"}}><span style={{color:gold,fontSize:20}}>✦</span><div><b style={{fontSize:12,color:"#F5C976"}}>Room preview · Local chat</b><p style={{fontSize:11,lineHeight:1.5,color:"#D4C7B2",margin:"5px 0"}}>Messages, pins, polls and reactions work in this browser. Other people cannot join this conversation yet. Ask <b>Sesh Guide</b> for assistance with <code>/guide</code>.</p></div></div>}
      {visibleRoomMessages.length?visibleRoomMessages.map(messageRow):<div style={{textAlign:"center",padding:"55px 10px",fontSize:12,color:muted}}>{roomMode==="Pins"?"Nothing pinned in this room yet.":"No messages match. Try another search or start the conversation."}</div>}
     </div>
     {roomMode==="Chat"&&<div style={{padding:13,borderTop:"1px solid #463723",background:"#12110F"}}>
      {(replyTo||editingMessageId)&&<div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"center",marginBottom:10,padding:9,borderRadius:7,background:"#292118",borderLeft:"2px solid "+gold}}><span style={{fontSize:11,color:"#E0CBAA"}}>{editingMessageId?"Editing your message":"Replying to "+replyTo.by+": "+(replyTo.text||"").slice(0,70)}</span><button type="button" style={{...btnBase,padding:"4px 8px"}} onClick={()=>{setReplyTo(null);setEditingMessageId("");setDraft("")}}>✕</button></div>}
      <form onSubmit={e=>{e.preventDefault();if(editingMessageId)editMessage(active.id,editingMessageId,draft);else postText(active.id,draft,replyTo?.id)}} style={{display:"flex",alignItems:"end",gap:8}}>
       <textarea rows={2} value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();if(editingMessageId)editMessage(active.id,editingMessageId,draft);else postText(active.id,draft,replyTo?.id)}}} maxLength={700} aria-label={"Message "+active.name} placeholder="Write a message… (Enter sends, Shift+Enter adds a line)" style={{flex:1,resize:"vertical",minWidth:0,background:"#1D1C19",color:ink,border:"1px solid #665036",borderRadius:9,padding:11,fontFamily:"inherit",fontSize:12,lineHeight:1.55}}/>
       <button type="submit" style={{...goldBtn,padding:"14px 16px"}}>{editingMessageId?"Save":"Send"}</button>
      </form>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginTop:8,flexWrap:"wrap"}}><div style={{display:"flex",gap:6}}><input ref={chatMediaInput} type="file" accept="image/*,video/*" style={{display:"none"}} onChange={e=>{const file=e.target.files?.[0];if(file)sendMediaToRoom(file);e.target.value=""}}/><button style={{...btnBase,padding:"5px 8px",fontSize:10}} onClick={()=>chatMediaInput.current?.click()}>＋ Media</button><button style={{...btnBase,padding:"5px 8px",fontSize:10}} onClick={()=>setDraft(v=>v+" 😂")}>😂</button><button style={{...btnBase,padding:"5px 8px",fontSize:10}} onClick={()=>setDraft(v=>v+" 🔥")}>🔥</button><button style={{...btnBase,padding:"5px 8px",fontSize:10}} onClick={()=>{setRoomGuideOpen(true);setDraft("/guide ")}}>✦ Ask Sesh Guide</button></div><span style={{fontSize:10,color:muted}}>{draft.length}/700 · LOCAL DEMO</span></div>
      {roomGuideOpen&&<div style={{fontSize:11,color:muted,paddingTop:10}}>Try <b>/guide How do I join a game?</b> or <b>/guide Recommend a clip.</b> This produces a labeled scripted assistant response. <button onClick={()=>setRoomGuideOpen(false)} style={{border:0,background:"transparent",color:gold,cursor:"pointer",fontSize:10}}>Hide</button></div>}
     </div>}
     {roomMode==="Pins"&&<p style={{fontSize:11,color:muted,padding:"0 15px 12px"}}>Pinned messages are saved locally. Select Chat to reply or add messages.</p>}
    </>}
   </div>
   <aside style={{display:"grid",gap:11}}>
    <div style={{...shellPanel,padding:15}}>
     <h3 style={{fontSize:14,margin:"0 0 10px",color:gold}}>Room details</h3><p style={{fontSize:12,lineHeight:1.5,color:"#D6CABC",margin:"0 0 14px"}}>{active.desc||"A place to chat and share interests."}</p>
     <div style={{display:"grid",gap:8,borderTop:"1px solid #4C3C25",paddingTop:12,fontSize:11,color:muted}}><span>🌐 {active.privacy==="Private"?"Private setting (preview only)":"Public listing (demo)"}</span><span>👤 Your local display name: {store.name}</span><span>📌 {pinnedIds.length} pinned messages</span><span>🗳 {roomPolls.length} polls</span><span>🔒 No server-side access controls yet</span></div>
    </div>
    <div style={{...shellPanel,padding:15}}>
     <h3 style={{fontSize:13,margin:"0 0 10px"}}>Chat room activities</h3>
     <div style={{display:"grid",gap:8}}><button style={goldBtn} onClick={()=>goto("Games")}>🎮 Play a party game</button><button style={btnBase} onClick={()=>goto("Live")}>▶ Browse streams</button><button style={btnBase} onClick={()=>{setFeedCategory("Clips");goto("Feed")}}>▣ Share clip ideas</button><button style={btnBase} onClick={()=>goto("Bots")}>✦ Sesh Guide directory</button></div>
     <p style={{fontSize:10,color:muted,lineHeight:1.5,marginTop:10}}>These modules open separately until watch-together and synchronized game sessions are connected.</p>
    </div>
    <div style={{...shellPanel,padding:15}}>
     <h3 style={{fontSize:13,margin:"0 0 9px"}}>Room rules</h3><p style={{fontSize:11,color:muted,lineHeight:1.6,margin:0}}>Be respectful. No spam, impersonation or harassment. Do not share private information. Reporting and moderator enforcement need a real backend before public launch.</p>
    </div>
   </aside>
  </div>
 </>

 const browse=<><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><div><div style={sub}>COMMUNITY DIRECTORY</div><h1 style={{...titleStyle,marginTop:8}}>Find your room.</h1><p style={{color:muted,fontSize:13}}>Join conversations that feel like yours.</p></div>{action("+ Create room",()=>setNewRoom(true),true)}</div><div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"repeat(auto-fit,minmax(210px,1fr))",gap:12,marginTop:24}}>{matched.map(roomButton)}</div>{matched.length===0&&<p style={{color:muted}}>No rooms match that search.</p>}</>
 const live=<><div style={sub}>CREATOR CHANNELS / PREVIEW</div><h1 style={{...titleStyle,marginTop:8}}>Live, when you are.</h1><p style={{color:muted,fontSize:13}}>Explore channel concepts or test your own broadcast setup.</p><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:28,gap:12}}><h2 style={{fontSize:17,margin:0}}>Creator showcase</h2>{action("Open broadcast studio",()=>goto("Studio"),true)}</div><div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"repeat(2,minmax(0,1fr))",gap:20,marginTop:18}}>{creators.map(streamCard)}</div><p style={{color:muted,fontSize:11,marginTop:25}}>Sample creators and photographs. No public live broadcast is connected.</p></>
 const watch=<><div style={sub}>CHANNEL PREVIEW</div><h1 style={{...titleStyle,marginTop:8}}>{creators[stream].title}</h1><p style={{color:muted,fontSize:13}}>{creators[stream].name} · {creators[stream].tag}</p><div style={{...shellPanel,marginTop:20,position:"relative",height:mobile?240:360,overflow:"hidden",display:"grid",placeItems:"center"}}><img src={creators[stream].photo} alt="" style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover",filter:"brightness(.24)"}}/><div style={{position:"relative",textAlign:"center",padding:20}}><div style={{fontSize:38,color:gold}}>▸</div><h3 style={{margin:"8px 0",fontSize:17}}>Broadcast not connected</h3><p style={{color:"#C7C7C4",fontSize:12}}>This is a visual channel demonstration.</p></div></div><div style={{display:"flex",gap:10,marginTop:18}}>{action(store.following?.includes(creators[stream].name)?"Following ✓":"Follow creator",()=>{const name=creators[stream].name;setStore((s:any)=>({...s,following:s.following.includes(name)?s.following.filter((x:string)=>x!==name):[...s.following,name]}))},true)}{action("Back to streams",()=>goto("Live"))}</div></>
 const studio=<><div style={sub}>CREATOR TOOLS / DEVICE PREVIEW</div><h1 style={{...titleStyle,marginTop:8}}>Broadcast studio.</h1><p style={{color:muted,fontSize:13}}>Check your camera or screen before connecting a streaming provider.</p><div style={{...shellPanel,marginTop:23,overflow:"hidden",position:"relative",height:mobile?230:370,background:"#070807",display:"grid",placeItems:"center"}}><video ref={video} muted autoPlay playsInline style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"contain",display:capturing?"block":"none"}}/>{!capturing&&<div style={{textAlign:"center",padding:25}}><div style={{color:gold,fontSize:35,marginBottom:9}}>◎</div><h3 style={{margin:0,fontSize:18}}>Preview off</h3><p style={{fontSize:12,color:muted}}>Your camera and screen are not being shared.</p></div>}</div><div style={{display:"flex",flexWrap:"wrap",gap:8,marginTop:17}}>{action("Open camera",()=>startPreview("camera"),true)}{action("Preview screen",()=>startPreview("screen"))}{action("Stop preview",stopPreview)}</div><p style={{fontSize:11,color:muted,marginTop:18}}>Local capture only. No recording, audience, stream key, or video ingest is enabled.</p></>
 const leaders=<><div style={sub}>CREATOR RANKINGS / SAMPLE DATA</div><h1 style={{...titleStyle,marginTop:8}}>Leaderboard.</h1><p style={{color:muted,fontSize:13}}>Time filters work. Rankings are illustrative and not publicly verified.</p><div style={{...shellPanel,padding:20,marginTop:25}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",marginBottom:10}}><b style={{fontSize:16}}>Top community creators</b>{periodPicker}</div>{rankings}</div></>
 const profile=<><div style={sub}>YOUR ACCOUNT / LOCAL PREVIEW</div><h1 style={{...titleStyle,marginTop:8}}>Your profile.</h1><p style={{color:muted,fontSize:13}}>This demonstration only stores details on your device.</p><div style={{...shellPanel,padding:23,marginTop:22,maxWidth:500}}><div style={{display:"flex",gap:15,alignItems:"center",marginBottom:24}}><Avatar name={store.name||"Guest"} size={58}/><div><b style={{fontSize:17}}>{store.name}</b><div style={{fontSize:12,color:muted}}>{store.posts||0} messages · {points} sample points</div></div></div><form onSubmit={e=>{e.preventDefault();const name=profileName.trim();if(name)setStore((s:any)=>({...s,name}));notify("Display name updated locally.");setProfileName("")}}><label style={{display:"block",color:muted,fontSize:12,marginBottom:8}}>Display name</label><input placeholder={store.name} maxLength={24} value={profileName} onChange={e=>setProfileName(e.target.value)} style={{width:"100%",background:"#1C1E1D",border:"1px solid #3D4140",borderRadius:8,padding:13,color:ink,marginBottom:13}}/>{action("Save profile",()=>{},true)}</form></div></>

 const sourceTag=(t:string)=><span style={{fontSize:10,letterSpacing:".09em",fontWeight:770,color:"#F2C979",background:"#312717",padding:"5px 7px",borderRadius:5}}>{t}</span>
 const outsideLink=(url:string,label:string,filled=false)=><a href={url} target="_blank" rel="noopener noreferrer" style={{...(filled?goldBtn:btnBase),display:"inline-flex",textDecoration:"none",alignItems:"center",gap:7,whiteSpace:"nowrap"}}>{label} ↗</a>
 const creatorDirectory=<div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"repeat(auto-fit,minmax(185px,1fr))",gap:10}}>{featuredCreators.map(c=><div key={c.id} style={{...shellPanel,padding:14,display:"flex",flexDirection:"column",justifyContent:"space-between",gap:12}}>
    <div style={{display:"flex",gap:10,alignItems:"center"}}><Avatar name={c.name} size={38}/><div><div style={{fontSize:14,fontWeight:780}}>{c.name}</div><span style={{fontSize:10,color:muted}}>{c.source} · Official channel</span></div></div>
    <div style={{fontSize:11,lineHeight:1.5,color:"#D5CEC3",minHeight:32}}>{c.description}</div>
    <div style={{display:"flex",gap:7,flexWrap:"wrap"}}>{outsideLink(c.url,"Visit channel")}{c.channel&&<button style={goldBtn} onClick={()=>{setWatchCreator(c.id);goto("Live")}}>Watch player</button>}</div>
  </div>)}</div>
 const newsCards=(num=4)=><div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"repeat(2,minmax(0,1fr))",gap:12}}>{currentGaming.slice(0,num).map(n=><article key={n.id} style={{...shellPanel,padding:17,display:"flex",flexDirection:"column",gap:10}}>
  <div style={{display:"flex",gap:10,alignItems:"center",justifyContent:"space-between"}}>{sourceTag(n.category)}<span style={{fontSize:10,color:muted}}>{n.date}</span></div>
  <h3 style={{fontSize:15,margin:0,fontWeight:760,lineHeight:1.25}}>{n.title}</h3><p style={{fontSize:12,color:"#C2B9AA",lineHeight:1.55,margin:0}}>{n.summary}</p>
  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginTop:"auto",paddingTop:8,borderTop:"1px solid "+line}}><span style={{fontSize:10,color:muted}}>{n.source}</span><a href={n.url} target="_blank" rel="noopener noreferrer" style={{fontSize:12,color:gold,textDecoration:"none",fontWeight:730}}>Read source ↗</a></div>
 </article>)}</div>
 const clipCards=<div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"repeat(2,minmax(0,1fr))",gap:11}}>{creatorClips.map(c=><article key={c.id} style={{...shellPanel,padding:16,display:"flex",flexDirection:"column",gap:12}}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>{sourceTag(c.category)}<span style={{fontSize:11,color:muted}}>{c.creator}</span></div><h3 style={{fontSize:15,margin:0}}>{c.title}</h3><p style={{fontSize:12,color:muted,margin:0,lineHeight:1.5}}>{c.summary}</p><div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:"auto"}}>{outsideLink(c.url,"Open at source")}{c.video&&<button style={goldBtn} onClick={()=>{setClipOpen(c.video);setFeedCategory("Clips");goto("Feed")}}>Play replay here</button>}</div></article>)}</div>
 const talkCards=<div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"repeat(2,minmax(0,1fr))",gap:10}}>{smokePrompts.slice(0,6).map((q,i)=><div key={q} style={{...shellPanel,padding:16,display:"flex",flexDirection:"column",justifyContent:"space-between",gap:16}}><div><div style={{...sub,color:gold,marginBottom:8}}>AFTERHOURS QUESTION {i+1}</div><p style={{fontSize:14,lineHeight:1.5,margin:0}}>{q}</p></div><button style={{...btnBase,alignSelf:"flex-start"}} onClick={()=>{setDraft(q);openRoom("lounge")}}>Start this in chat →</button></div>)}</div>
 const sourcePlayer=mobile?<div style={{...shellPanel,padding:20}}><p style={{fontSize:12,color:muted}}>For reliable playback on smaller screens, open the official Twitch source.</p>{outsideLink(featuredCreators.find(c=>c.id===watchCreator)?.url||"https://www.twitch.tv","Watch on Twitch",true)}</div>:<div style={{...shellPanel,padding:10,marginTop:10}}>
  {iframeHost?<iframe key={watchCreator+"-"+iframeHost} title={"Official Twitch player for "+watchCreator} src={"https://player.twitch.tv/?channel="+encodeURIComponent(featuredCreators.find(c=>c.id===watchCreator)?.channel||"kaicenat")+"&parent="+encodeURIComponent(iframeHost)+"&autoplay=false&muted=true"} width="100%" height="360" style={{border:0,borderRadius:9,minWidth:400}} allowFullScreen allow="autoplay; fullscreen; picture-in-picture" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />:<div style={{color:muted,padding:30}}>Loading official player…</div>}
 </div>

 const myGameplaySection=<section style={{...shellPanel,marginTop:14,padding:mobile?12:17,borderColor:"#BB8740"}}>
  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:9,marginBottom:13,flexWrap:"wrap"}}><div><div style={{...sub,color:gold}}>YOUR ORIGINAL CONTENT</div><h2 style={{fontSize:17,margin:"5px 0 0"}}>My Gameplay · 3 Clips</h2></div><button onClick={()=>goto("Reels")} style={{...btnBase,borderColor:"#986A2F",color:gold,padding:"8px 10px"}}>My Clips & Reels →</button></div>
  <div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"repeat(3,minmax(0,1fr))",gap:11}}>{ownerPreviewClips.map(c=><article key={c.id} style={{overflow:"hidden",border:"1px solid #71502B",borderRadius:11,background:"#11100E",minWidth:0}}>
   <button onClick={()=>setOwnClipOpen(c.id)} style={{position:"relative",display:"block",width:"100%",border:0,background:"#090908",padding:0,cursor:"pointer"}}>
    <img src={c.thumb} alt={c.title+" thumbnail captured from your gameplay video"} style={{width:"100%",aspectRatio:"16 / 9",display:"block",objectFit:"cover"}}/>
    <span style={{position:"absolute",top:8,left:8,background:"#1A110ECC",color:"#F2CD83",padding:"4px 7px",fontSize:9,fontWeight:800,border:"1px solid #A98343",borderRadius:6}}>YOUR CLIP</span>
    <span style={{position:"absolute",bottom:8,right:8,background:"#090909B9",color:"#FFF",padding:"4px 6px",borderRadius:5,fontSize:11}}>▶ 0:32</span>
   </button>
   <div style={{padding:11}}><strong style={{fontSize:12,display:"block",lineHeight:1.4}}>{c.title}</strong><p style={{fontSize:10,color:muted,margin:"5px 0 11px"}}>Original upload · Video hosting pending</p>
    <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}><button aria-pressed={!!store.ownerLikes?.[c.id]} onClick={()=>ownerLike(c.id)} style={{...btnBase,padding:"6px 8px",fontSize:11,color:store.ownerLikes?.[c.id]?"#FFAAAD":gold}}>{store.ownerLikes?.[c.id]?"♥":"♡"} Like</button><button onClick={()=>setOwnClipOpen(c.id)} style={{...btnBase,padding:"6px 8px",fontSize:11}}>💬 {(store.ownerComments?.[c.id]||[]).length}</button><button onClick={()=>ownerSave(c.id)} style={{...btnBase,padding:"6px 8px",fontSize:11}}>☆ Save</button></div>
   </div>
  </article>)}</div>
  <p style={{fontSize:10,color:"#A58D6A",margin:"12px 0 0",lineHeight:1.5}}>Preview uses frames from your uploaded football gameplay clips. Reactions and comments stay in this browser. Video playback will work after the MP4 files are hosted.</p>
 </section>


 const uploadMediaPanel=<section style={{...shellPanel,borderColor:"#B98A3F",padding:mobile?13:19,margin:"16px 0",background:"linear-gradient(140deg,#17110B,#070707 70%)"}}>
  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:9,flexWrap:"wrap",marginBottom:12}}>
   <div><div style={{...sub,color:gold}}>COMMUNITY SHOWCASE / YOUR UPLOADS</div><h2 style={{fontSize:18,margin:"5px 0 4px"}}>Gaming, Sports & Creator Highlights</h2><p style={{fontSize:11,color:"#C5B69E",margin:0}}>8 preview posts from submitted screenshots and artwork. Reactions and comments are device-only until the public launch.</p></div>
   <button onClick={()=>goto("Community")} style={{...btnBase,borderColor:"#A47933",color:gold,fontSize:11}}>● Join the real community</button>
  </div>
  <div style={{display:"flex",gap:7,overflowX:"auto",paddingBottom:10}}>{["All","Gaming","Sports","Outdoors","Culture"].map(category=><button key={category} aria-pressed={communityUploadFilter===category} onClick={()=>setCommunityUploadFilter(category)} style={{...btnBase,borderRadius:22,padding:"7px 12px",flexShrink:0,fontSize:11,background:communityUploadFilter===category?"#9F7836":"#17120D",color:communityUploadFilter===category?"#0A0805":"#EED8B3",borderColor:communityUploadFilter===category?"#EFD08F":"#6B502F"}}>{category}</button>)}</div>
  <div style={{display:"grid",gridTemplateColumns:mobile?"repeat(2,minmax(0,1fr))":"repeat(3,minmax(0,1fr))",gap:mobile?8:11}}>
   {smokeseshUploadedMedia.filter(m=>communityUploadFilter==="All"||m.group===communityUploadFilter).map(m=><article key={m.id} style={{minWidth:0,overflow:"hidden",border:"1px solid #7E582D",borderRadius:11,background:"#0D0C0A",boxShadow:"0 0 13px #A8751B1C"}}>
    <button onClick={()=>setCommunityUploadOpen(m.id)} style={{position:"relative",width:"100%",padding:0,border:0,background:"#080807",display:"block",cursor:"pointer"}}>
     <img src={m.image} loading="lazy" alt={m.title} style={{width:"100%",aspectRatio:"16 / 9",objectFit:"cover",display:"block"}}/>
     <span style={{position:"absolute",left:7,top:7,background:"#171007DC",color:"#F5D18A",padding:"4px 6px",fontSize:9,fontWeight:850,border:"1px solid #947034",borderRadius:5}}>{m.kind==="video"?"VIDEO PREVIEW":"UPLOADED ART"}</span>
     {m.kind==="video"&&<span style={{position:"absolute",left:"45%",top:"40%",background:"#0009",color:"#F8D493",borderRadius:"50%",fontSize:23,padding:"4px 10px"}}>▷</span>}
    </button>
    <div style={{padding:mobile?8:11}}><div style={{fontSize:11,fontWeight:780,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{m.title}</div>
     <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:6,margin:"6px 0 9px"}}>{m.slug?<button style={{fontSize:10,color:gold,background:"transparent",border:0,cursor:"pointer",padding:0}} onClick={()=>openCreator(m.slug)}>@{m.creator} ↗</button>:<span style={{fontSize:10,color:muted}}>{m.creator}</span>}<span style={{fontSize:9,color:"#B8A47F"}}>{m.group}</span></div>
     <div style={{display:"flex",flexWrap:"wrap",gap:5}}><button onClick={()=>uploadReaction(m.id)} aria-pressed={!!store.communityMediaLikes?.[m.id]} style={{...btnBase,padding:"5px 7px",fontSize:10,color:store.communityMediaLikes?.[m.id]?"#F9A0A5":gold}}>{store.communityMediaLikes?.[m.id]?"♥":"♡"} {store.communityMediaLikes?.[m.id]?"1":"0"}</button><button onClick={()=>setCommunityUploadOpen(m.id)} style={{...btnBase,padding:"5px 7px",fontSize:10}}>💬 {(store.communityMediaComments?.[m.id]||[]).length}</button><button onClick={()=>uploadBookmark(m.id)} aria-label={"Save "+m.title} aria-pressed={!!store.communityMediaSaves?.[m.id]} style={{...btnBase,padding:"5px 7px",fontSize:10}}>{store.communityMediaSaves?.[m.id]?"★":"☆"}</button></div>
    </div>
   </article>)}
  </div>
  <p style={{fontSize:10,lineHeight:1.5,color:"#A78D68",margin:"13px 0 0"}}>Preview-only engagement; no invented likes, viewers, or comments. Full resolution media and shared reactions require production hosting and authenticated persistence.</p>
 </section>


 const creatorDirectoryPanel=<section style={{...shellPanel,borderColor:"#B9893C",padding:mobile?12:17,margin:"15px 0"}}>
  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:9,flexWrap:"wrap",marginBottom:13}}><div><div style={{...sub,color:gold}}>SMOKESESH / EARLY CREATOR PROFILES</div><h2 style={{fontSize:17,margin:"5px 0 0"}}>Creators to Follow</h2></div><span style={{fontSize:10,color:muted}}>Reserved profiles · Claim pending</span></div>
  <div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"repeat(2,minmax(0,1fr))",gap:10}}>{seshCreatorProfiles.map(c=><div key={c.slug} style={{...shellPanel,padding:0,overflow:"hidden",borderColor:"#7D5B2E"}}>
   <button onClick={()=>openCreator(c.slug)} style={{height:82,display:"block",position:"relative",width:"100%",border:0,background:"radial-gradient(circle at 30% 40%,#5C3611,#080706 75%)",cursor:"pointer",padding:0}}>
    {c.banner&&<img src={c.banner} alt={c.display+" creator banner"} style={{width:"100%",height:"100%",objectFit:"cover",filter:"brightness(.65)"}}/>}<span style={{position:"absolute",bottom:8,left:10,fontWeight:850,fontSize:18,color:"#FFE3A1",textShadow:"0 2px 8px #000"}}>{c.display}</span><span style={{position:"absolute",top:7,right:8,fontSize:9,color:"#FFE0A5",background:"#080706BD",padding:"3px 6px",borderRadius:5}}>PREVIEW</span>
   </button>
   <div style={{display:"flex",gap:10,alignItems:"center",padding:12,flexWrap:"wrap"}}><span style={{width:34,height:34,flexShrink:0,display:"grid",placeItems:"center",borderRadius:"50%",border:"2px solid #D4A54D",color:gold,background:"#241A0D",fontSize:12,fontWeight:850}}>{c.initials}</span><div style={{flex:1,minWidth:0}}><strong style={{fontSize:12}}>{c.display}</strong><p style={{fontSize:10,color:muted,margin:"4px 0 0"}}>{c.title}</p></div><button style={{...btnBase,borderColor:"#A47737",color:gold,fontSize:10,padding:"7px 10px"}} onClick={()=>openCreator(c.slug)}>View →</button></div>
  </div>)}</div>
 </section>

 const mediaFeed=<><div style={sub}>SMOKESESH / GAMING, CLIPS & CULTURE</div><h1 style={{...titleStyle,marginTop:7}}>What's happening.</h1><p style={{fontSize:12,color:muted,lineHeight:1.5}}>Verified source links, creator channels, and conversations worth having. Curated November 3, 2026 — not an automatically refreshed news feed.</p>
 {(feedCategory==="All"||feedCategory==="Clips"||feedCategory==="Community")&&uploadMediaPanel}
 {(feedCategory==="All"||feedCategory==="Community")&&creatorDirectoryPanel}
 <div role="tablist" aria-label="Feed filter" style={{display:"flex",gap:7,flexWrap:"wrap",margin:"20px 0 24px"}}>{["All","Community","Gaming News","Clips","My Clips","Streamers","Convos"].map(c=><button role="tab" aria-selected={feedCategory===c} onClick={()=>setFeedCategory(c)} key={c} style={{...btnBase,borderColor:feedCategory===c?gold:line,color:feedCategory===c?gold:ink}}>{c}</button>)}</div>
 {(feedCategory==="All"||feedCategory==="Clips"||feedCategory==="My Clips")&&myGameplaySection}
 {(feedCategory==="All"||feedCategory==="My Clips")&&<Section title="Your saved Clips & Reels" right={<button style={{...btnBase,color:gold,background:"transparent",border:0}} onClick={()=>goto("Reels")}>Open library →</button>}><div style={{...shellPanel,padding:16}}><div style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}><span style={{color:gold,fontSize:29}}>▣</span><div style={{flex:1}}><b style={{fontSize:13}}>{clips.length} saved clips</b><p style={{fontSize:11,color:muted,margin:"4px 0"}}>Vertical previews, categorized collections and saved source videos.</p></div><button style={goldBtn} onClick={()=>loadClipForm()}>＋ Add Clip</button></div><div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"repeat(auto-fit,minmax(170px,1fr))",gap:9,marginTop:14}}>{clips.slice(0,6).map(c=><button key={c.id} style={{...btnBase,textAlign:"left",minHeight:65}} onClick={()=>{setActiveClipId(c.id);goto("Reels")}}><span style={{color:gold,fontWeight:720}}>{c.title}</span><span style={{display:"block",fontSize:10,color:muted,marginTop:5}}>{c.category} · {c.collection}</span></button>)}</div>{clips.length===0&&<p style={{fontSize:12,color:muted,margin:"12px 0 0"}}>Save a clip from this feed or add your own video to start organizing.</p>}</div></Section>}

 {(feedCategory==="All"||feedCategory==="Community")&&<section style={{...shellPanel,padding:17,borderColor:"#B78B42",marginTop:15}}>
  <h2 style={{fontSize:18,margin:"0 0 7px"}}>Real member feed</h2>
  <p style={{fontSize:11,color:muted}}>Posts by signed-in people only. Bots are labeled separately.</p>
  {!ssSession?.access_token?<button style={goldBtn} onClick={()=>goto("Community")}>Sign in to post →</button>:<form onSubmit={ssSubmitPost} style={{display:"grid",gap:7}}>
   <textarea required maxLength={1200} value={ssPostDraft} onChange={e=>setSSPostDraft(e.target.value)} placeholder="Share a gaming clip, update or conversation…" style={{width:"100%",boxSizing:"border-box",background:"#16110C",color:ink,border:"1px solid #846335",borderRadius:8,padding:11}}/>
   <input type="url" value={ssPostMedia} onChange={e=>setSSPostMedia(e.target.value)} placeholder="Optional video link" style={{width:"100%",boxSizing:"border-box",background:"#16110C",color:ink,border:"1px solid #846335",borderRadius:8,padding:11}}/>
   <button style={{...goldBtn,justifySelf:"start"}}>Publish post</button>
  </form>}
  {ssFeedError&&<p role="status" style={{color:"#EBAE83",fontSize:11}}>{ssFeedError}</p>}
  {ssPublicPosts.length===0?<p style={{color:muted,fontSize:12}}>No community posts yet. The first real member can start the feed.</p>:ssPublicPosts.map(p=><div key={p.id} style={{padding:13,border:"1px solid #624826",borderRadius:9,marginTop:9}}>
   <strong style={{fontSize:11,color:gold}}>{p.author_id===ssSession?.user?.id?"You":"Member "+p.author_id.slice(0,6)} · VERIFIED ACCOUNT</strong>
   <p style={{fontSize:12,whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{p.body}</p>
   {p.media_url&&<ChatSourcePreview text={p.media_url}/>}
  </div>)}
 </section>}

 {(feedCategory==="All"||feedCategory==="Gaming News")&&<Section title="Gaming updates" right={<a style={{fontSize:11,color:gold}} href="https://news.xbox.com/en-us/recent-news/" target="_blank" rel="noopener noreferrer">More from Xbox Wire ↗</a>}>{newsCards()}</Section>}
 {(feedCategory==="All"||feedCategory==="Clips")&&<Section title="Watch real creator clips & replays">{clipCards}{clipOpen&&<div style={{...shellPanel,padding:17,marginTop:13}}><div style={{display:"flex",justifyContent:"space-between",gap:10,alignItems:"center",marginBottom:12}}><strong>Official CaseOh Twitch replay</strong><button style={btnBase} onClick={()=>setClipOpen("")}>Close player</button></div>{mobile?<div>{outsideLink("https://www.twitch.tv/videos/"+clipOpen,"Watch replay on Twitch",true)}</div>:iframeHost?<iframe title="Twitch stream replay" src={"https://player.twitch.tv/?video=v"+clipOpen+"&parent="+encodeURIComponent(iframeHost)+"&autoplay=false&muted=true"} width="100%" height="330" style={{minWidth:400,border:0,borderRadius:9}} allowFullScreen allow="autoplay; fullscreen; picture-in-picture" loading="lazy" />:null}</div>}</Section>}
 {(feedCategory==="All"||feedCategory==="Streamers")&&<Section title="Famous creators">{creatorDirectory}</Section>}
 {(feedCategory==="All"||feedCategory==="Convos")&&<Section title="Afterhours conversation starters">{talkCards}</Section>}
 </>;
 const realLive=<><div style={sub}>OFFICIAL CHANNEL PLAYER</div><h1 style={{...titleStyle,marginTop:8}}>Creators to watch.</h1><p style={{fontSize:12,color:muted}}>Official embedded Twitch channels may be live or offline. Streaming status and viewer counts are not estimated or invented.</p><div style={{display:"flex",flexWrap:"wrap",gap:8,margin:"18px 0"}}>{featuredCreators.filter(c=>c.channel).map(c=><button key={c.id} style={{...btnBase,borderColor:watchCreator===c.id?gold:line,color:watchCreator===c.id?gold:ink}} onClick={()=>setWatchCreator(c.id)}>{c.name}</button>)}</div>{sourcePlayer}
 <div style={{marginTop:10,fontSize:11,color:muted}}>Official Twitch player · Online playback depends on the source and embed policies. {outsideLink(featuredCreators.find(c=>c.id===watchCreator)?.url||"https://twitch.tv","Open channel")}</div>
 <Section title="Creator directory">{creatorDirectory}</Section><Section title="Stream and clip collections">{clipCards}</Section>
 <Section title="SmokeSesh channels" right={<button style={{...btnBase,color:gold,background:"transparent",border:0}} onClick={()=>goto("Studio")}>Broadcast preview →</button>}><div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"repeat(2,minmax(0,1fr))",gap:13}}>{creators.slice(0,4).map(streamCard)}</div></Section>
 </>;
 const activeGame=partyRounds[gameType][round%partyRounds[gameType].length];
 const gameLobby=<><div style={sub}>SMOKESESH / PARTY ROOM</div><h1 style={{...titleStyle,marginTop:8}}>Play something together.</h1><p style={{fontSize:12,color:muted}}>Quick games for the group. Demo rounds run locally on your device; cross-device rooms and scoring require a multiplayer backend.</p><div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"repeat(auto-fit,minmax(140px,1fr))",gap:9,marginTop:20}}>{Object.keys(partyRounds).map(g=><button key={g} onClick={()=>{setGameType(g);setRound(0);setGameChoice("")}} style={{...shellPanel,textAlign:"left",padding:14,color:gameType===g?gold:ink,cursor:"pointer",borderColor:gameType===g?gold:line,fontSize:13,fontWeight:750}}>{g}<div style={{fontSize:10,color:muted,fontWeight:400,marginTop:6}}>Play free · No prizes</div></button>)}</div>
 <div style={{...shellPanel,padding:mobile?18:24,marginTop:23,borderColor:"#A47B41"}}><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,marginBottom:16}}>{sourceTag(gameType.toUpperCase())}<span style={{fontSize:11,color:muted}}>ROUND {round+1} · LOCAL</span></div><h2 style={{fontSize:mobile?20:24,lineHeight:1.3,fontWeight:740,margin:"10px 0 22px"}}>{activeGame.q}</h2>
 <div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"repeat(2,minmax(0,1fr))",gap:9}}>{activeGame.options.map((answer:string,i:number)=><button key={i} style={{...btnBase,whiteSpace:"normal",minHeight:52,textAlign:"left",borderColor:gameChoice===answer?gold:line,color:gameChoice===answer?gold:ink}} onClick={()=>{if(gameType==="Caption Clash"){if(i===1){setRound(v=>v+1);setGameChoice("");return}setDraft(activeGame.q);openRoom("lounge");return}if(!gameChoice){setGameChoice(answer);if(typeof activeGame.answer==="number"&&i===activeGame.answer)setGameScore(s=>s+1)} }}>{answer}</button>)}</div>
 {gameChoice&&<div aria-live="polite" style={{fontSize:12,color:activeGame.answer!==undefined?(activeGame.options[activeGame.answer]===gameChoice?"#ABD5A6":"#F1B09C"):gold,marginTop:14}}>{activeGame.answer!==undefined?("Answer: "+activeGame.options[activeGame.answer]):("Your vote: "+gameChoice)}{activeGame.answer!==undefined?" · Trivia points "+gameScore:" · Pass the device or discuss it in chat."}</div>}
 <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:21}}><button style={goldBtn} onClick={()=>{setRound(v=>v+1);setGameChoice("")}}>Next round →</button><button style={btnBase} onClick={()=>{setDraft(activeGame.q);openRoom("lounge")}}>Discuss in chat</button></div></div>
 <Section title="Funny conversation starters">{talkCards}</Section>
 </>;



 const filteredAssistants=assistantRoster.filter(b=>(botCategory==="All"||b.topic===botCategory)&&(b.name.toLowerCase().includes(botSearch.toLowerCase())))
 const assistantPages=Math.max(1,Math.ceil(filteredAssistants.length/12))
 const shownAssistants=filteredAssistants.slice(Math.min(botResultPage,assistantPages-1)*12,Math.min(botResultPage,assistantPages-1)*12+12)

 const ssBotsPanel=<div style={{...shellPanel,borderColor:"#B08135",padding:mobile?13:19,margin:"18px 0"}}>
  <div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap"}}>
   <div><div style={{fontSize:10,fontWeight:820,letterSpacing:".12em",color:gold}}>LIVE DATABASE / BOT REGISTRY</div><h2 style={{fontSize:19,margin:"7px 0 5px"}}>{ssBotCount===null?"SmokeSesh bot directory":ssBotCount.toLocaleString()+" registered bots"}</h2><p style={{fontSize:11,color:"#C2AC8C",lineHeight:1.5,margin:0}}>Clearly labeled automated profiles. Being registered does not mean a bot is currently online.</p></div>
   <div style={{fontSize:11,padding:"7px 10px",border:"1px solid #8A682E",borderRadius:8,color:gold}}>BOT ACCOUNTS · NOT HUMAN USERS</div>
  </div>
  <div style={{display:"flex",alignItems:"center",gap:8,margin:"15px 0",flexWrap:"wrap"}}><label style={{fontSize:11,color:muted}}>Specialty <select value={ssBotFilter} onChange={e=>{setSSBotFilter(e.target.value);setSSBotPage(0)}} style={{...btnBase,marginLeft:8,borderColor:"#876331",color:gold}}>{["","Gaming","Chat Rooms","Streaming","Clips","Reels","Podcasts","Sports","Trivia","Music","Creator Tips","Moderation","Accessibility","Community","Funny Stories","Game Reviews","New Releases","Technology","Fishing","Outdoors","Highlights"].map(c=><option key={c} value={c}>{c||"All topics"}</option>)}</select></label></div>
  {ssBotError&&<p role="status" style={{fontSize:12,color:"#F6A78F"}}>{ssBotError}</p>}
  <div style={{display:"grid",gridTemplateColumns:mobile?"repeat(2,minmax(0,1fr))":"repeat(auto-fill,minmax(150px,1fr))",gap:9}}>
   {ssBotRows.map(b=><div key={b.bot_id} style={{background:"#100D09",border:"1px solid #674C27",padding:11,borderRadius:9,minWidth:0}}>
    <div style={{display:"flex",gap:6,alignItems:"center"}}><span style={{flexShrink:0,borderRadius:8,width:29,height:29,background:"#342412",color:gold,display:"grid",placeItems:"center"}}>✦</span><strong style={{fontSize:11,overflowWrap:"anywhere"}}>{b.display_name}</strong></div>
    <div style={{marginTop:10,fontSize:10,fontWeight:770,color:gold}}>BOT · {b.specialty}</div><div style={{fontSize:10,color:"#B7A389",marginTop:4}}>{b.personality} personality</div>
   </div>)}
  </div>
  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:7,marginTop:14}}>
   <button disabled={ssBotPage===0} onClick={()=>setSSBotPage(v=>Math.max(0,v-1))} style={{...btnBase,opacity:ssBotPage===0?.45:1}}>← Previous</button><span style={{fontSize:11,color:muted}}>Page {ssBotPage+1} / {Math.max(1,Math.ceil((ssBotCount||0)/24))}</span>
   <button disabled={(ssBotPage+1)*24>=(ssBotCount||0)} onClick={()=>setSSBotPage(v=>v+1)} style={{...goldBtn,opacity:(ssBotPage+1)*24>=(ssBotCount||0)?.45:1}}>Next →</button>
  </div>
 </div>

 const assistantsPage=<>
  <div style={sub}>SMOKESESH / BOTS AND GUIDES</div><h1 style={{...titleStyle,marginTop:8}}>Bot Network.</h1>
  {ssBotsPanel}
  <p style={{fontSize:13,color:muted,lineHeight:1.6,maxWidth:710}}>Below the registered bot directory are 500 specialty scripted guides organized around gaming, communities, clips and creator tools. These are <strong>scripted local demo guides</strong>, not 500 live autonomous AI accounts. They do not impersonate users or inflate site activity.</p>
  <div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"minmax(0,1fr) minmax(280px,1fr)",gap:16,alignItems:"start",marginTop:20}}>
   <div>
    <div style={{...shellPanel,padding:14,display:"flex",flexWrap:"wrap",gap:8}}>
     <input value={botSearch} onChange={e=>{setBotSearch(e.target.value);setBotResultPage(0)}} aria-label="Search 500 assistant profiles" placeholder="Search 500 guide profiles" style={{flex:"1 1 150px",minWidth:0,background:"#1C1B19",border:"1px solid #4F412E",borderRadius:8,color:ink,padding:10,fontSize:12}}/>
     <select aria-label="Guide specialty" value={botCategory} onChange={e=>{setBotCategory(e.target.value);setBotResultPage(0)}} style={{...btnBase,maxWidth:210}}>{["All",...assistantTopics].map(t=><option key={t}>{t}</option>)}</select>
    </div>
    <div style={{fontSize:11,color:muted,margin:"12px 0"}}>{filteredAssistants.length} available profiles · scripted previews</div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:9}}>{shownAssistants.map(b=><button key={b.id} onClick={()=>chooseAssistant(b)} style={{...shellPanel,textAlign:"left",padding:12,cursor:"pointer",color:ink,borderColor:selectedAssistant.id===b.id?gold:"#51412B",fontFamily:"inherit"}}>
     <div style={{display:"flex",gap:8,alignItems:"center"}}><span style={{display:"grid",placeItems:"center",width:29,height:29,flexShrink:0,borderRadius:9,background:"#3C2D14",color:gold}}>✦</span><span style={{fontSize:12,fontWeight:740}}>{b.name}</span></div>
     <p style={{color:muted,fontSize:10,margin:"9px 0 0"}}>{b.topic} · Role #{b.id}</p>
    </button>)}</div>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginTop:12}}><button style={btnBase} disabled={botResultPage<=0} onClick={()=>setBotResultPage(p=>Math.max(0,p-1))}>← Previous</button><span style={{fontSize:11,color:muted}}>Page {botResultPage+1} / {assistantPages}</span><button style={btnBase} disabled={botResultPage>=assistantPages-1} onClick={()=>setBotResultPage(p=>Math.min(assistantPages-1,p+1))}>Next →</button></div>
   </div>
   <div style={{...shellPanel,padding:15}}>
    <div style={{display:"flex",alignItems:"center",gap:10,paddingBottom:12,borderBottom:"1px solid "+line}}><span style={{display:"grid",placeItems:"center",height:42,width:42,borderRadius:12,background:"#2A210E",color:gold,fontSize:27}}>✦</span><div><b style={{fontSize:14}}>{selectedAssistant.name}</b><div style={{fontSize:10,color:gold}}>BOT · SCRIPTED DEMO · NO BACKEND</div></div></div>
    <div aria-live="polite" style={{height:300,overflowY:"auto",padding:"13px 2px",fontSize:12}}>
    {assistantHistory.length?assistantHistory.map((m,i)=><div key={i} style={{marginBottom:15,padding:10,border:"1px solid #393024",borderRadius:9,background:m.who==="You"?"#26221E":"#161514"}}><strong style={{color:m.who==="You"?ink:gold}}>{m.who}</strong><p style={{margin:"5px 0 0",lineHeight:1.6,overflowWrap:"anywhere"}}>{m.text}</p></div>):<div><strong style={{color:gold}}>Sesh Guide</strong><p style={{lineHeight:1.6}}>Hey! I can recommend rooms, explain how My Clips works, suggest games or help you find streams. What are you trying to do?</p></div>}
    </div>
    <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:11}}>{["Find me a chat room","How do I save a reel?","Recommend a group game"].map(s=><button key={s} onClick={()=>askAssistant(s)} style={{...btnBase,padding:"7px 9px",fontSize:10}}>{s}</button>)}</div>
    <form onSubmit={e=>{e.preventDefault();askAssistant(assistantText)}} style={{display:"flex",gap:8}}><input maxLength={500} value={assistantText} onChange={e=>setAssistantText(e.target.value)} placeholder="Ask your guide…" style={{flex:1,minWidth:0,background:"#1D1B18",border:"1px solid #50412D",borderRadius:8,padding:11,color:ink,fontSize:12}}/><button style={goldBtn} type="submit">Send</button></form>
    <p style={{fontSize:10,color:muted,lineHeight:1.5}}>Scripted navigation help; responses are not generated by a live language model. Real AI requires a secured server-side integration and abuse safeguards.</p>
   </div>
  </div>
 </>;

 const clipCollections=Array.from(new Set(clips.map(c=>c.collection||"Unsorted"))) as string[]
 const clipMatches=clips.filter(c=>(clipFilter==="All"||c.category===clipFilter)&&(clipCollectionFilter==="All collections"||c.collection===clipCollectionFilter)&&(!clipFavoritesOnly||!!c.favorite)&&((c.title||"")+" "+(c.caption||"")).toLowerCase().includes(clipSearch.toLowerCase()))
 const currentReel=clipMatches.find(c=>c.id===activeClipId)||clipMatches[0]
 function jumpReel(step:number){if(!clipMatches.length)return;const i=Math.max(0,clipMatches.findIndex(c=>c.id===currentReel?.id));setActiveClipId(clipMatches[(i+step+clipMatches.length)%clipMatches.length].id)}
 const reelPlayer=(c:any)=>{
  if(c.kind==="preview")return <div style={{textAlign:"center",padding:12}}><img src={c.thumb} alt={"Preview frame from "+c.title} style={{width:"100%",borderRadius:7}}/><p style={{fontSize:12,color:"#E1B878"}}>Original gameplay footage · video hosting pending</p></div>
  if(c.kind==="youtube")return <iframe key={c.id} title={"YouTube player: "+c.title} src={"https://www.youtube-nocookie.com/embed/"+c.videoId+"?playsinline=1&rel=0"} loading="lazy" style={{border:0,width:"100%",height:"100%",minHeight:200}} allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen/>
  if(c.kind==="file")return activeClipBlob?<video key={c.id} src={activeClipBlob} controls playsInline preload="metadata" style={{width:"100%",height:"100%",objectFit:c.crop==="contain"?"contain":"cover"}}/>:<div style={{textAlign:"center",fontSize:12,color:muted,padding:18}}>Loading saved local video…</div>
  if(c.kind==="direct")return <video key={c.id} src={c.source} controls playsInline preload="metadata" style={{width:"100%",height:"100%",objectFit:c.crop==="contain"?"contain":"cover"}}/>
  if(c.kind==="twitchClip"||c.kind==="twitchVod"){
   if(mobile||size<920)return <div style={{padding:18,textAlign:"center"}}><p style={{fontSize:13,color:muted}}>Twitch clips open in their approved player.</p>{outsideLink(c.source,"Watch on Twitch",true)}</div>
   const src=c.kind==="twitchClip"?"https://clips.twitch.tv/embed?clip="+encodeURIComponent(c.slug)+"&parent="+encodeURIComponent(iframeHost)+"&autoplay=false":"https://player.twitch.tv/?video=v"+encodeURIComponent(c.vod)+"&parent="+encodeURIComponent(iframeHost)+"&autoplay=false"
   return iframeHost?<iframe title={"Twitch clip "+c.title} src={src} style={{width:"100%",height:"100%",border:0,minWidth:400,minHeight:300}} allowFullScreen allow="autoplay; fullscreen; picture-in-picture" loading="lazy"/>:<div>Loading Twitch player…</div>
  }
  return <div style={{textAlign:"center",padding:18}}><div style={{fontSize:30,color:gold}}>↗</div><p style={{color:ink,fontSize:13}}>{c.title}</p><p style={{color:muted,fontSize:11}}>This link needs its original website to play.</p>{outsideLink(c.source,"Open original clip",true)}</div>
 }
 const reelLibrary=<>
  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:14}}>
   <div><div style={sub}>SMOKESESH / CLIP STUDIO</div><h1 style={{...titleStyle,marginTop:7}}>My Clips & Reels.</h1><p style={{fontSize:12,color:muted,maxWidth:540,lineHeight:1.5}}>Your personal video collection: save links, add original videos, sort into collections and preview them in a vertical Reels-style player.</p></div>
   <button style={goldBtn} onClick={()=>loadClipForm()}>＋ Add Clip</button>
  </div>
  <div style={{...shellPanel,padding:15,marginTop:19,display:"flex",flexWrap:"wrap",alignItems:"center",gap:8}}>
   <input aria-label="Search saved clips" placeholder="Search saved clips" value={clipSearch} onChange={e=>setClipSearch(e.target.value)} style={{flex:"1 1 160px",minWidth:0,background:"#1B1A18",border:"1px solid #51432F",borderRadius:8,color:ink,padding:"10px 11px",fontSize:12}}/>
   <select aria-label="Clip category" value={clipFilter} onChange={e=>setClipFilter(e.target.value)} style={{...btnBase,maxWidth:"100%"}}>{["All",...clipCategories].map(x=><option key={x} value={x}>{x}</option>)}</select>
   <select aria-label="Saved clip collection" value={clipCollectionFilter} onChange={e=>setClipCollectionFilter(e.target.value)} style={{...btnBase,maxWidth:"100%"}}>{["All collections",...clipCollections].map(x=><option key={x}>{x}</option>)}</select>
   <button style={{...btnBase,color:clipFavoritesOnly?gold:ink}} aria-pressed={clipFavoritesOnly} onClick={()=>setClipFavoritesOnly(v=>!v)}>{clipFavoritesOnly?"★ Favorites":"☆ Favorites"}</button>
  </div>
  {clips.length===0?<div style={{...shellPanel,marginTop:17,padding:25,textAlign:"center"}}>
   <div style={{fontSize:38,color:gold}}>▣</div><h2 style={{fontSize:20}}>Your clip collection starts here.</h2><p style={{fontSize:12,color:muted}}>Add an original video or save a creator clip from the SmokeSesh feed. Everything remains on this browser until account storage is connected.</p>
   <button style={goldBtn} onClick={()=>loadClipForm()}>Add your first clip</button><button style={{...btnBase,marginLeft:8}} onClick={()=>{setFeedCategory("Clips");goto("Feed")}}>Discover real clips</button>
  </div>:<>
  <div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"minmax(0,1.05fr) minmax(230px,.95fr)",gap:18,alignItems:"start",marginTop:20}}>
   {currentReel?<div style={{display:"flex",justifyContent:"center",alignItems:"start"}}>
    <div style={{width:"min(100%,420px)"}}>
     <div tabIndex={0} aria-label="Reels video viewer, use arrow keys for next or previous clip" onKeyDown={e=>{if(e.key==="ArrowDown"||e.key==="ArrowRight"){e.preventDefault();jumpReel(1)}if(e.key==="ArrowUp"||e.key==="ArrowLeft"){e.preventDefault();jumpReel(-1)}}} onTouchStart={e=>{clipTouch.current=e.changedTouches[0].screenY}} onTouchEnd={e=>{const d=clipTouch.current-e.changedTouches[0].screenY;if(Math.abs(d)>55)jumpReel(d>0?1:-1)}} style={{aspectRatio:"9 / 16",width:"100%",position:"relative",borderRadius:18,overflow:"hidden",background:"#020202",border:"1px solid #B99256",boxShadow:"0 0 25px #AD7B2730",display:"flex",alignItems:"center",justifyContent:"center"}}>
      <div style={{position:"absolute",inset:0,background:"radial-gradient(ellipse at 50% 20%,#36200B,#000 70%)"}}/>
      <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center"}}>{reelPlayer(currentReel)}</div>
      <div style={{position:"absolute",top:13,left:12,background:"#10100DBB",border:"1px solid #765E33",borderRadius:6,padding:"6px 8px",fontSize:10,color:"#FFE1A0",fontWeight:800,pointerEvents:"none"}}>SMOKESESH / REELS PREVIEW</div>
      {currentReel.caption&&<div style={{position:"absolute",bottom:0,left:0,right:0,padding:"42px 15px 14px",background:"linear-gradient(transparent,#050505EE)",fontSize:12,color:"#FBF7EF",fontWeight:580,pointerEvents:"none",overflowWrap:"anywhere"}}>{currentReel.caption}</div>}
     </div>
     <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:7,marginTop:10,flexWrap:"wrap"}}>
      <button style={btnBase} onClick={()=>jumpReel(-1)}>↑ Previous</button><span style={{fontSize:11,color:muted}}>{clipMatches.findIndex(c=>c.id===currentReel.id)+1} / {clipMatches.length}</span><button style={goldBtn} onClick={()=>jumpReel(1)}>Next ↓</button>
     </div>
     <p style={{fontSize:11,color:muted,lineHeight:1.5}}>Swipe vertically on mobile or use the arrow keys. For linked media, the original player determines framing; editing the source video requires separate permission and a video-export pipeline.</p>
    </div>
   </div>:<div style={{color:muted}}>No clips in this filter.</div>}
   {currentReel&&<div style={{...shellPanel,padding:19}}>
    <div style={{...sub,color:gold}}>{currentReel.category} / {currentReel.collection}</div><h2 style={{fontSize:19,letterSpacing:"-.02em",margin:"12px 0 7px"}}>{currentReel.title}</h2><p style={{fontSize:12,color:muted,lineHeight:1.5}}>{currentReel.caption||"No caption yet."}</p>
    <div style={{display:"flex",flexWrap:"wrap",gap:8,margin:"20px 0"}}>
     <button style={btnBase} onClick={()=>toggleClipFavorite(currentReel)}>{currentReel.favorite?"★ Favorited":"☆ Favorite"}</button>
     <button style={btnBase} onClick={()=>loadClipForm(currentReel)}>Edit details</button>
     {currentReel.source&&outsideLink(currentReel.source,"Original")}
     <button style={{...btnBase,color:"#F7B49E"}} onClick={()=>removeClip(currentReel)}>Remove</button>
    </div>
    <div style={{...sub,marginBottom:10}}>YOUR SAVED CLIPS</div>
    <div style={{maxHeight:370,overflowY:"auto",display:"flex",flexDirection:"column",gap:8}}>{clipMatches.map(c=><button key={c.id} onClick={()=>setActiveClipId(c.id)} style={{...btnBase,width:"100%",display:"flex",textAlign:"left",gap:11,alignItems:"center",background:currentReel.id===c.id?"#322819":"#191919",borderColor:currentReel.id===c.id?gold:"#3A342B"}}>
     <span style={{width:35,height:44,flexShrink:0,borderRadius:5,background:c.kind==="youtube"?"#342010":"#222",color:gold,display:"grid",placeItems:"center"}}>▸</span><span style={{minWidth:0,flex:1}}><span style={{display:"block",fontSize:12,fontWeight:720,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.title}</span><span style={{fontSize:10,color:muted}}>{c.category} · {c.collection}</span></span>{c.favorite?"★":""}
    </button>)}</div>
   </div>}
  </div>
  </>}
  <Section title="Save more from the feed" right={<button style={{...btnBase,color:gold,border:0,background:"transparent"}} onClick={()=>{setFeedCategory("Clips");goto("Feed")}}>Open feed →</button>}>
   <div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"repeat(2,minmax(0,1fr))",gap:12}}>{clipFeatured.slice(0,2).map(v=><div key={v.url} style={{...shellPanel,padding:13}}><img src={"https://i.ytimg.com/vi/"+(parseClipSource(v.url) as any)?.videoId+"/hqdefault.jpg"} alt="" style={{width:"100%",aspectRatio:"16 / 9",objectFit:"cover",borderRadius:8}}/><h3 style={{fontSize:13,margin:"9px 0 6px"}}>{v.title}</h3><div style={{color:muted,fontSize:11,marginBottom:11}}>{v.creator}</div><button style={goldBtn} onClick={()=>saveCuratedClip(v)}>Save to My Clips</button></div>)}</div>
  </Section>
 </>


 const demoGoldChip={...btnBase,borderRadius:999,padding:"8px 13px",fontSize:11,fontWeight:780,flexShrink:0}
 const homepageCategories=["For You","Rooms","SmokenTell","Founding Father"]
 const homeShown=homeCategory==="For You"?homeMedia:homeMedia.filter(v=>v.category===homeCategory||homeCategory==="Clips"&&!!v.video||homeCategory==="🍃 SmokeTalks"&&v.category==="Podcasts")
 const displayHomeMedia=(homeCategory==="News"||homeCategory==="Updates")?[]:homeShown
 const displayFeature=displayHomeMedia.slice(0,2)
 const displaySecondary=displayHomeMedia.slice(2,6)
 const mainSectionTitle=(label:string,link:string,fn:()=>void)=><div style={{display:"flex",gap:10,alignItems:"center",justifyContent:"space-between",margin:"17px 0 10px"}}><div style={{display:"flex",gap:7,alignItems:"center"}}><span style={{color:gold,fontSize:17}}>♛</span><b style={{fontSize:15,letterSpacing:"-.025em"}}>{label}</b></div><button onClick={fn} style={{border:0,background:"transparent",cursor:"pointer",color:gold,fontSize:11,fontWeight:760,whiteSpace:"nowrap"}}>{link} →</button></div>
 const showcaseCard=(m:any,featured=false)=><div key={m.id} style={{minWidth:0}}>
  <div onClick={()=>{if(m.video)setActiveShowcase(m.id);else if(typeof window!=="undefined")window.open(m.source,"_blank","noopener,noreferrer")}} tabIndex={0} role="button" aria-label={"Watch "+m.title} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();if(m.video)setActiveShowcase(m.id)}}} style={{position:"relative",height:featured?(mobile?180:205):(mobile?135:125),cursor:"pointer",borderRadius:11,overflow:"hidden",background:"#18100C",border:"1px solid #594221",boxShadow:"0 3px 13px #0007"}}>
   <img loading="lazy" src={m.pic} alt={m.desc} style={{width:"100%",height:"100%",objectFit:"cover",filter:"brightness(.86) saturate(1.1)"}}/>
   <div style={{position:"absolute",inset:0,background:"linear-gradient(0deg,#070604D8,transparent 55%)"}}/>
   <span style={{position:"absolute",left:10,top:10,color:"#FFF4DE",background:m.video?"#B5342D":"#4C3619",padding:"5px 8px",fontSize:10,borderRadius:5,fontWeight:850,letterSpacing:".04em"}}>{m.video?"▶ WATCH":"↗ SOURCE"}</span>
   <span style={{position:"absolute",right:10,top:10,color:"#F5D28E",background:"#090706BD",padding:"5px 7px",fontSize:9,borderRadius:5,fontWeight:740}}>{m.tag}</span>
   <span style={{position:"absolute",right:10,bottom:9,color:"white",fontSize:24,textShadow:"0 0 12px #000"}}>▷</span>
  </div>
  <div style={{display:"flex",gap:8,alignItems:"center",padding:"8px 2px 0"}}><Avatar name={m.creator} size={featured?34:27}/><div style={{minWidth:0,flex:1}}><div style={{fontWeight:760,fontSize:featured?12:11,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{m.title}</div><div style={{fontSize:10,color:"#B7A58D",marginTop:2}}>{m.creator} · {m.category}</div></div><button title="Save to My Clips" onClick={()=>saveCuratedClip({title:m.title,creator:m.creator,category:m.category==="Podcasts"?"Podcasts":m.category==="Gaming"?"Gaming":"Streams",url:m.source,detail:m.desc})} style={{background:"#1B1711",border:"1px solid #65502E",color:gold,borderRadius:8,padding:"7px 9px",cursor:"pointer",fontSize:12}} aria-label={"Save "+m.title+" to My Clips"}>☆</button></div>
 </div>

 const cNastyProfile=<>
  <div style={{...sub,color:gold}}>SMOKESESH / THE FOUNDING FATHER</div>
  <div style={{...shellPanel,borderColor:"#B7873D",position:"relative",marginTop:14,overflow:"hidden"}}>
   <div style={{height:mobile?120:155,background:"radial-gradient(ellipse at 80% 20%,#592520 0%,#1A1011 38%,#0B0908 100%)",borderBottom:"1px solid #74522B",display:"flex",alignItems:"center",justifyContent:"space-between",padding:"18px 22px",gap:12}}>
    <div style={{fontSize:10,letterSpacing:".18em",color:"#E7B76F",fontWeight:840}}>SMOKESESH · GAMING COMMUNITY</div><div style={{fontSize:45,color:"#D5A65D",opacity:.6}}>♛</div>
   </div>
   <div style={{display:"flex",gap:17,alignItems:"center",padding:"0 21px 20px",marginTop:-26,flexWrap:"wrap"}}>
    <span style={{width:mobile?70:88,height:mobile?70:88,borderRadius:"50%",border:"3px solid #EAC279",background:"radial-gradient(circle,#633916,#0D0C0B 72%)",boxShadow:"0 0 18px #E0AE4A45",color:"#FFDF91",fontSize:mobile?27:32,fontWeight:890,display:"grid",placeItems:"center"}}>CN</span>
    <div style={{flex:1,minWidth:180,paddingTop:22}}><h1 style={{fontSize:mobile?24:31,fontWeight:840,margin:0}}>The Founding Father</h1><div style={{color:gold,fontSize:12,marginTop:4}}>C Nasty · @cnasty69 · Featured gaming creator</div><div style={{fontSize:11,color:"#BAAF9E",marginTop:7}}>Profile preview • No account has been claimed</div></div>
    <button onClick={()=>setCNastyInviteOpen(true)} style={goldBtn}>Admin invitation details</button>
   </div>
  </div>
  <div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"1.1fr .9fr",gap:14,marginTop:16}}>
   <div style={{...shellPanel,padding:20}}>
    <h2 style={{fontSize:17,margin:"0 0 12px"}}>About C Nasty</h2>
    <p style={{color:"#D8CFC0",fontSize:13,lineHeight:1.65}}>Gaming highlights, multiplayer conversations, and community clips. This draft profile is reserved for a future verified C Nasty account and is not an authenticated identity.</p>
    <div style={{display:"flex",gap:9,flexWrap:"wrap",marginTop:20}}><button onClick={()=>openRoom("gaming")} style={goldBtn}>☷ Gaming chat</button><button onClick={()=>goto("Reels")} style={btnBase}>▣ Browse clips</button><button onClick={()=>goto("Live")} style={btnBase}>▶ Explore streams</button></div>
    <div style={{borderTop:"1px solid #554024",marginTop:22,paddingTop:15}}><div style={{...sub}}>CREATOR CONTENT</div><p style={{fontSize:12,color:muted,lineHeight:1.6}}>Gameplay clips were supplied as references for this design. They are not publicly uploaded or attached to C Nasty's account yet. A secure creator upload flow will be added with the independent backend.</p></div>
   </div>
   <div style={{...shellPanel,padding:20}}>
    <h2 style={{fontSize:17,margin:"0 0 14px"}}>Account & permissions</h2>
    <div style={{display:"grid",gap:12,fontSize:12}}>
     <div style={{display:"flex",justifyContent:"space-between",gap:7}}><span style={{color:muted}}>Profile URL</span><span style={{color:gold}}>Shareable preview</span></div>
     <div style={{display:"flex",justifyContent:"space-between",gap:7}}><span style={{color:muted}}>Login</span><span style={{color:"#F1B88F"}}>Not configured</span></div>
     <div style={{display:"flex",justifyContent:"space-between",gap:7}}><span style={{color:muted}}>Administrator</span><span style={{color:"#F1B88F"}}>Invitation requested</span></div>
     <div style={{display:"flex",justifyContent:"space-between",gap:7}}><span style={{color:muted}}>Verified identity</span><span style={{color:"#F1B88F"}}>Pending</span></div>
     <p style={{fontSize:11,lineHeight:1.6,color:"#B8A890"}}>C Nasty can receive admin privileges only after a separate account with a unique email is verified in the shared Supabase Auth system. This page grants no administration privileges.</p>
     <button onClick={()=>{if(typeof window!=="undefined"){const link=window.location.origin+window.location.pathname+"?ssPage=CNasty";navigator.clipboard?.writeText(link).then(()=>notify("C Nasty preview link copied.")).catch(()=>notify("Copy the URL from your browser."))}}} style={goldBtn}>Copy profile link</button>
     <button onClick={()=>setCNastyInviteOpen(true)} style={btnBase}>View secure login requirements</button>
    </div>
   </div>
  </div>
  <div style={{...shellPanel,padding:18,marginTop:15,borderColor:"#805A36"}}>
    <h2 style={{fontSize:15,margin:"0 0 12px"}}>Community channels</h2><div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"repeat(3,minmax(0,1fr))",gap:10}}>{["gaming","clips","party"].map(id=>{const r=rooms.find((r:any)=>r.id===id);return <button key={id} onClick={()=>openRoom(id)} style={{...btnBase,display:"flex",gap:10,alignItems:"center",minHeight:67,textAlign:"left",borderColor:"#755531"}}><RoomEmblem type={id} size={24}/><span><b style={{display:"block",fontSize:11}}>{r?.name||id}</b><span style={{fontSize:10,color:muted}}>Open demo room →</span></span></button>})}</div>
  </div>
 </>;


 const ssCommunityPage=<div style={{display:"grid",gap:14}}>
  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
   <div><div style={{...sub,color:gold}}>SMOKESESH / REAL MEMBERS</div><h1 style={{...titleStyle,marginTop:7}}>Live Community.</h1><p style={{fontSize:12,color:muted,lineHeight:1.5}}>Chat with authenticated people. Bot demonstrations stay separately labeled.</p></div>
   <div style={{...shellPanel,padding:"11px 15px",borderColor:"#A78041",textAlign:"center"}}><div style={{fontSize:23,color:gold,fontWeight:850}}>{ssOnline===null?"—":ssOnline}</div><span style={{fontSize:10,color:muted}}>{ssPresenceStatus==="Connected"?"Recently connected members":"Online count unavailable"}</span></div>
  </div>
  {ssInviteTarget&&<div style={{...shellPanel,padding:15,borderColor:"#C69A50",background:"linear-gradient(110deg,#38250E,#090806 80%)"}}><div style={{...sub,color:gold}}>CREATOR REGISTRATION</div><h2 style={{fontSize:19,margin:"6px 0"}}>{ssInviteTarget==="lvdon"?"LV.DON":"BUDDAH"} · Signup</h2><p style={{fontSize:12,color:"#DFCFB6",lineHeight:1.55,margin:0}}>This is a separate SmokeSesh member signup. Register using your own email. After verification, submit a claim request to receive the reserved creator profile after review. The profile is not automatically assigned.</p></div>}
  {!ssSession?.access_token?<section style={{...shellPanel,padding:mobile?18:24,borderColor:"#AA803D",maxWidth:630}}>
   <h2 style={{fontSize:18,margin:"0 0 9px"}}>{ssInviteTarget?"Create your creator account":"Sign in to join the real chat"}</h2>
   <p style={{fontSize:12,color:muted,lineHeight:1.6}}>SmokeSesh uses separate profile and chat tables within your existing Supabase project. New accounts must use a unique email address.</p>
   <form onSubmit={e=>{e.preventDefault();ssAuthenticate(ssInviteTarget?"signup":"signin")}} style={{display:"grid",gap:13,marginTop:16}}>
    <label style={{fontSize:12,color:gold}}>Email<input required type="email" autoComplete="email" value={ssEmail} onChange={e=>setSSEmail(e.target.value)} style={{display:"block",width:"100%",marginTop:6,boxSizing:"border-box",padding:12,border:"1px solid #846232",borderRadius:9,color:ink,background:"#14110D"}}/></label>
    <label style={{fontSize:12,color:gold}}>Password<input required minLength={6} type="password" autoComplete="current-password" value={ssPassword} onChange={e=>setSSPassword(e.target.value)} style={{display:"block",width:"100%",marginTop:6,boxSizing:"border-box",padding:12,border:"1px solid #846232",borderRadius:9,color:ink,background:"#14110D"}}/></label>
    <div style={{display:"flex",gap:9,flexWrap:"wrap"}}><button type="submit" disabled={ssBusy} style={goldBtn}>{ssBusy?"Working…":ssInviteTarget?"Create account":"Sign in"}</button><button type="button" onClick={()=>ssAuthenticate(ssInviteTarget?"signin":"signup")} disabled={ssBusy} style={{...btnBase,borderColor:"#B68C4A",color:gold}}>{ssInviteTarget?"Already registered? Sign in":"Create account"}</button></div>
   </form>
   <p style={{fontSize:11,color:"#BBA688",lineHeight:1.6,marginTop:16}}>New users may need email verification. SmokeSesh's URL must be approved in Supabase Auth redirect settings. The complete sign-up flow still needs testing.</p>
  </section>:<section style={{display:"grid",gap:13}}>
   <div style={{...shellPanel,padding:13,display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:8}}><span style={{fontSize:12}}>Signed in: <strong style={{color:gold}}>{ssSession.user.email||"Member"}</strong></span><button onClick={ssSignOut} style={btnBase}>Sign out</button></div>
   <div style={{...shellPanel,padding:mobile?13:20,borderColor:"#AF8445"}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,marginBottom:12}}><h2 style={{fontSize:16,margin:0}}>☷ Shared chat</h2><span style={{fontSize:10,color:gold}}>HUMAN MEMBERS · NO DEMO BOTS</span></div>
    <select aria-label="Select community room" value={ssRoom} onChange={e=>setSSRoom(e.target.value)} style={{width:"100%",padding:11,color:ink,background:"#130F0B",border:"1px solid #7E623A",borderRadius:8}}>{ssRooms.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select>
    <div aria-live="polite" style={{height:mobile?310:365,overflowY:"auto",padding:12,margin:"12px 0",background:"#090807",border:"1px solid #583F25",borderRadius:10}}>
     {!ssMessages.length&&<p style={{fontSize:12,color:muted}}>No real messages in this room yet. Start the conversation.</p>}
     {ssMessages.map(m=><div key={m.id} style={{display:"flex",gap:9,marginBottom:13}}><span style={{width:29,height:29,borderRadius:"50%",background:"#342513",color:gold,display:"grid",placeItems:"center",flexShrink:0,fontSize:11}}>{(ssNames[m.author_id]||"ME").slice(0,2).toUpperCase()}</span><div style={{minWidth:0,flex:1}}><strong style={{fontSize:12,color:m.author_id===ssSession.user.id?gold:"#E8D1AA"}}>{m.author_id===ssSession.user.id?"You":ssNames[m.author_id]||"Member "+m.author_id.slice(0,6)}</strong><span style={{color:"#958875",fontSize:10,marginLeft:7}}>{new Date(m.created_at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}</span><p style={{margin:"4px 0",fontSize:12,color:ink,lineHeight:1.55,whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{m.body}</p></div></div>)}
    </div>
    <form onSubmit={ssSendMessage} style={{display:"flex",gap:8}}><input required aria-label="Send a real message" value={ssDraft} onChange={e=>setSSDraft(e.target.value)} maxLength={2000} placeholder="Message the room…" style={{flex:1,minWidth:0,padding:12,border:"1px solid #886037",borderRadius:9,color:ink,background:"#14100D"}}/><button style={goldBtn} disabled={!ssRoom||ssBusy}>{ssBusy?"…":"Send"}</button></form>
    <p style={{fontSize:10,color:muted,lineHeight:1.5,marginBottom:0}}>Messages are persisted in Supabase and refreshed every few seconds. Signed-in people can read and reply.</p>
   </div>
  </section>}
  {ssInviteTarget&&ssSession?.access_token&&<div style={{...shellPanel,padding:15,borderColor:"#A37B39"}}><b style={{fontSize:14,color:gold}}>Claim {ssInviteTarget==="lvdon"?"LV.DON":"BUDDAH"} creator profile</b><p style={{color:muted,fontSize:12,lineHeight:1.6}}>This requests ownership review; it does not automatically grant the account, username, or any administrator permissions.</p><button style={goldBtn} onClick={ssRequestCreatorClaim}>Request profile claim →</button>{ssClaimStatus&&<p role="status" style={{fontSize:11,color:"#E7C993"}}>{ssClaimStatus}</p>}</div>}
  {ssNotice&&<div role="status" style={{...shellPanel,padding:12,fontSize:12,color:gold}}>{ssNotice}</div>}
  <div style={{...shellPanel,padding:16,display:"flex",alignItems:"center",justifyContent:"space-between",gap:11,flexWrap:"wrap"}}><div><strong style={{color:gold,fontSize:14}}>The Founding Father</strong><p style={{fontSize:11,color:muted,margin:"5px 0 0"}}>C Nasty's profile is reserved; independent administrator login is not activated.</p></div><button style={btnBase} onClick={()=>goto("CNasty")}>View profile →</button></div>
 </div>


 const storePage=<>
  <div style={sub}>SMOKESESH / CREATOR STORE</div>
  <h1 style={{...titleStyle,marginTop:7}}>SmokeSesh Store.</h1>
  <p style={{fontSize:12,color:muted,lineHeight:1.6}}>Discover creator tools, saved clips, and membership features in the original black-and-gold interface. Purchases and checkout are not yet enabled.</p>
  <div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"repeat(2,minmax(0,1fr))",gap:12,marginTop:20}}>
   {[
    {label:"SmokeSesh+",desc:"Premium HD streaming and custom-room tools. Subscription activation is not live.",symbol:"♛",to:"Studio"},
    {label:"My Clips & Reels",desc:"Organize your gaming, comedy, podcast and stream clips into collections.",symbol:"▣",to:"Reels"},
    {label:"Creator Studio",desc:"Preview video, microphone and screen-capture functionality.",symbol:"◉",to:"Studio"},
    {label:"Gaming Lounge",desc:"Free room games and community challenges.",symbol:"♧",to:"Games"}
   ].map(x=><div key={x.label} style={{...shellPanel,padding:20,background:"radial-gradient(ellipse at top,#37230E,#080807 80%)",borderColor:"#BA8E49",boxShadow:"inset 0 0 20px #9D6C1E22"}}>
    <div style={{fontSize:29,color:gold,marginBottom:11}}>{x.symbol}</div><h2 style={{fontSize:18,margin:"0 0 9px"}}>{x.label}</h2><p style={{fontSize:12,color:"#C6B89D",lineHeight:1.6,minHeight:60}}>{x.desc}</p><button style={goldBtn} onClick={()=>goto(x.to)}>Explore →</button>
   </div>)}
  </div>
 </>;


 const activeCreator=seshCreatorProfiles.find(c=>c.slug===creatorTarget)||seshCreatorProfiles[0]
 const creatorProfilePage=<>
  <div style={{...sub,color:gold}}>SMOKESESH / CREATOR PROFILE / RESERVED</div>
  <div style={{...shellPanel,overflow:"hidden",borderColor:"#C49A51",marginTop:14,boxShadow:"0 0 25px #B68C3238"}}>
   <div style={{height:mobile?140:185,position:"relative",background:"radial-gradient(ellipse at 20% 30%,#5C3814,#110C08 55%,#050505)"}}>
    {activeCreator.banner&&<img src={activeCreator.banner} alt={activeCreator.display+" cover art"} style={{width:"100%",height:"100%",objectFit:"cover",filter:"brightness(.68)"}}/>}
    <div style={{position:"absolute",inset:0,background:"linear-gradient(0deg,#070604CC,transparent 76%)"}}/>
    <span style={{position:"absolute",top:12,left:15,background:"#21180FCF",border:"1px solid #AA8549",color:"#F5D394",borderRadius:7,padding:"6px 9px",fontSize:10,fontWeight:800}}>{activeCreator.tag}</span>
   </div>
   <div style={{padding:mobile?15:20,display:"flex",alignItems:"center",gap:15,flexWrap:"wrap",marginTop:-31,position:"relative"}}>
    <span style={{width:mobile?68:82,height:mobile?68:82,borderRadius:"50%",background:"radial-gradient(circle,#8C5E1E,#161008 75%)",border:"3px solid #EFCB85",display:"grid",placeItems:"center",color:"#FFE6AC",boxShadow:"0 0 15px #AF832C80",fontSize:23,fontWeight:900}}>{activeCreator.initials}</span>
    <div style={{flex:1,minWidth:190,paddingTop:23}}><h1 style={{fontSize:mobile?25:31,margin:0,fontWeight:860}}>{activeCreator.display}</h1><div style={{color:gold,fontSize:12,marginTop:5}}>@{activeCreator.slug} · {activeCreator.title}</div><p style={{fontSize:11,color:"#BCAF99",margin:"7px 0 0"}}>Account not yet claimed · No verified posts or follower totals</p></div>
    <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap",paddingTop:15}}><button aria-pressed={!!store.creatorPreviewFollows?.[activeCreator.slug]} style={{...goldBtn}} onClick={()=>setStore((s:any)=>({...s,creatorPreviewFollows:{...(s.creatorPreviewFollows||{}),[activeCreator.slug]:!s.creatorPreviewFollows?.[activeCreator.slug]}}))}>{store.creatorPreviewFollows?.[activeCreator.slug]?"✓ Following (preview)":"+ Follow (preview)"}</button>
    <a href={"?ssPage=Community&join="+activeCreator.slug} style={{...btnBase,textDecoration:"none",fontSize:11,color:gold,borderColor:"#A87F3E"}}>Creator signup →</a></div>
   </div>
  </div>
  <div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"1.3fr 1fr",gap:12,marginTop:14}}>
   <div style={{...shellPanel,padding:17,borderColor:"#7F5D31"}}><h2 style={{fontSize:16,margin:"0 0 10px"}}>About {activeCreator.display}</h2><p style={{fontSize:12,color:"#D9CCB7",lineHeight:1.75}}>{activeCreator.bio}</p><div style={{display:"flex",gap:7,flexWrap:"wrap",marginTop:13}}>{["Stream","Clips","Rooms","Music","Achievements"].map(x=><span key={x} style={{border:"1px solid #755529",background:"#1A120A",padding:"6px 9px",borderRadius:18,fontSize:10,color:"#EDCB8C"}}>{x}</span>)}</div><p style={{fontSize:11,color:muted,lineHeight:1.6,marginTop:15}}>Once the person verifies and claims this account, they can personalize their banner, photos, stream links, profile soundtrack, and other settings. Public counters are disabled for unclaimed profiles.</p></div>
   <div style={{...shellPanel,padding:17,borderColor:"#8A6633"}}><h2 style={{fontSize:16,margin:"0 0 10px"}}>Account activation</h2><p style={{fontSize:12,color:muted,lineHeight:1.7}}>Status: <strong style={{color:gold}}>Awaiting registration</strong></p><p style={{fontSize:11,lineHeight:1.7,color:"#C8B69A"}}>The signup link lets the intended creator register with their own email and password. The requested profile is not assigned automatically until an ownership claim is reviewed.</p><a href={"?ssPage=Community&join="+activeCreator.slug} style={{...goldBtn,display:"inline-block",textDecoration:"none",marginTop:8}}>Open {activeCreator.display} signup →</a></div>
  </div>
  {activeCreator.slug==="lvdon"&&<div style={{marginTop:16}}>{uploadMediaPanel}</div>}
 </>;


 const ssTriviaClock=String(Math.floor(ssTriviaSeconds/60)).padStart(2,"0")+":"+String(ssTriviaSeconds%60).padStart(2,"0")
 const ssTriviaWinner=ssTriviaBoard.length?ssTriviaBoard[0]:null
 const ssTriviaBubble=<div style={{position:"relative",width:"min(100%,460px)",margin:"0 auto",padding:"16px 8px 24px",display:"grid",placeItems:"center"}}>
  <div className="ss-st-ring" aria-hidden="true" style={{position:"absolute",height:176,width:176,borderRadius:"50%",border:"1px dashed #38FF8D66",boxShadow:"0 0 16px #2AF16A44",pointerEvents:"none"}}/>
  <span className="ss-st-smoke" aria-hidden="true" style={{left:"17%",top:26,fontSize:37,animationDelay:"-.8s"}}>💨</span>
  <span className="ss-st-smoke" aria-hidden="true" style={{right:"17%",top:38,fontSize:28,animationDelay:"-3s"}}>💨</span>
  <span className="ss-st-smoke" aria-hidden="true" style={{left:"48%",top:1,fontSize:25,animationDelay:"-4.4s"}}>💨</span>
  <div style={{position:"relative",height:150,width:150,display:"grid",placeItems:"center"}}>
   <span className="ss-st-laser" aria-hidden="true" style={{position:"absolute",left:-72,top:42,width:295,height:2,background:"linear-gradient(90deg,transparent,#39FF91 38%,#E1FFE8 55%,transparent)",filter:"drop-shadow(0 0 9px #28FF78)",pointerEvents:"none"}}/>
   <span className="ss-st-laser" aria-hidden="true" style={{position:"absolute",left:-72,top:106,width:290,height:2,background:"linear-gradient(90deg,transparent,#20FE6C 44%,#E8FFD9 56%,transparent)",animationDelay:"-2s",filter:"drop-shadow(0 0 12px #30FF81)",pointerEvents:"none"}}/>
   <button className="ss-st-active" onClick={()=>setSSTriviaOpen(true)} aria-label={"Open SmokenTell live trivia question. "+ssTriviaClock+" remaining"} style={{width:148,height:148,position:"relative",zIndex:2,display:"flex",flexDirection:"column",gap:5,alignItems:"center",justifyContent:"center",borderRadius:"50%",border:"2px solid #50FF91",background:"radial-gradient(circle at 38% 28%,#2E7745 0%,#0C2417 47%,#020906 83%)",color:"#EDFFEF",fontSize:13,fontWeight:850,cursor:"pointer",fontFamily:"inherit",padding:13,textAlign:"center"}}>
    <span style={{fontSize:21,lineHeight:1}}>♨</span>
    <span style={{fontSize:16,letterSpacing:"-.04em",textShadow:"0 0 13px #54FF8E"}}>SmokenTell</span>
    <span style={{fontSize:11,color:"#9BFFC4",fontWeight:750}}>● QUESTION LIVE</span>
    <strong style={{fontSize:20,fontVariantNumeric:"tabular-nums",color:"#F2DEAA"}}>{ssTriviaClock}</strong>
   </button>
  </div>
  <p style={{fontSize:11,color:"#BDE7CA",textAlign:"center",margin:0}}>Tap the glowing question to play · one answer per round</p>
 </div>
 const ssTriviaStandings=<div style={{display:"grid",gap:7}}>
  {ssTriviaBoard.slice(0,6).map((r:any,i:number)=><div key={r.competitor+i} style={{display:"flex",alignItems:"center",gap:9,padding:"8px 10px",border:"1px solid "+(i===0?"#B68E46":"#493E2A"),background:i===0?"#21180C":"#110E0A",borderRadius:9}}>
   <span style={{width:25,textAlign:"center",fontWeight:850,fontSize:13,color:i===0?"#F5D18E":"#BEA47F"}}>{["I","II","III"][i]||String(i+1)}</span>
   <span style={{flex:1,minWidth:0,fontSize:11,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{r.competitor} <span style={{fontSize:9,marginLeft:4,color:r.kind==="HUMAN"?"#93EDBF":"#D9B47E"}}>{r.kind==="HUMAN"?"MEMBER":"BOT · SIMULATED"}</span></span>
   <strong style={{fontSize:12,color:gold,fontVariantNumeric:"tabular-nums"}}>{r.points} pts</strong>
  </div>)}
 </div>
 const ssTriviaPanel=<div style={{...shellPanel,padding:mobile?15:22,borderColor:"#9ACB5C",marginTop:11,background:"radial-gradient(ellipse at 40% 0%,#12321A,#080906 55%,#080706 100%)"}}>
  <div style={{...sub,color:"#86FFA6"}}>SMOKESESH / LIVE TRIVIA</div><h2 style={{fontSize:mobile?23:28,margin:"6px 0",fontWeight:850}}>SmokenTell <span style={{fontSize:12,color:"#79FCAD"}}>● ON AIR</span></h2>
  <p style={{color:"#D0C6AE",fontSize:12,lineHeight:1.65}}>One timed question every 3 minutes. Answer correctly for 100 points; numerical questions also award partial points for close guesses. A verified SmokeSesh account gets one vote per round.</p>
  {ssTriviaBubble}
  <div style={{borderTop:"1px solid #3F6849",paddingTop:15,marginTop:5}}>
   <h3 style={{fontSize:14,margin:"0 0 10px",color:"#F0D6A3"}}>Previous round · player & bot leaderboard</h3>
   {ssTriviaStandings}
   <p style={{fontSize:10,color:muted,lineHeight:1.6,marginTop:10}}>Bot entries are simulated competitors, labeled separately from real members. Scores are trivia points only; there are no paid wagers or cash prizes.</p>
  </div>
 </div>
 const ssTriviaBanner=<div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:9,flexWrap:"wrap",border:"1px solid #A48A43",borderRadius:10,background:"linear-gradient(90deg,#1D1509,#07140B 60%,#0A0806)",padding:"10px 13px",boxShadow:"0 0 14px #85D55C22",margin:"13px 0 4px"}}>
  <div style={{display:"flex",alignItems:"center",gap:9,minWidth:0}}><span style={{color:"#75FF9E",fontSize:16}}>♨</span><div style={{minWidth:0}}><strong style={{fontSize:11,color:"#F2D396"}}>SMOKENTELL · LAST ROUND</strong><div style={{fontSize:11,color:"#C5D9BA",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{ssTriviaWinner?"I · "+ssTriviaWinner.competitor+" · "+ssTriviaWinner.points+" pts":"Waiting for the first completed round"}</div></div></div>
  <button onClick={()=>{setHomeCategory("SmokenTell");setSSTriviaOpen(true)}} style={{...btnBase,borderColor:"#46D87B",color:"#9BFFC1",fontSize:11,padding:"8px 10px",background:"#112118"}}>Join the round →</button>
 </div>
 const ssTopicRooms=<div style={{...shellPanel,padding:mobile?14:19,borderColor:"#987337",marginTop:10}}>
  <div style={{...sub,color:gold}}>COMMUNITY / CHAT</div><h2 style={{fontSize:20,margin:"7px 0"}}>Find your room.</h2><p style={{fontSize:12,color:muted,lineHeight:1.6}}>Talk, share videos, and meet the community. Choose a channel below.</p>
  <div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"repeat(2,minmax(0,1fr))",gap:9,marginTop:13}}>{rooms.slice(0,6).map((room:any)=><button key={room.id} onClick={()=>openRoom(room.id)} style={{...btnBase,display:"flex",alignItems:"center",gap:10,textAlign:"left",borderColor:"#765733",padding:12}}><RoomEmblem type={room.id} size={29}/><span><strong style={{fontSize:12,color:gold}}>{room.name}</strong><span style={{display:"block",fontSize:10,color:muted,marginTop:3}}>{room.desc.slice(0,55)}</span></span></button>)}</div>
  <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:14}}><button style={goldBtn} onClick={()=>goto("Community")}>Join real member chat →</button><button style={btnBase} onClick={()=>setNewRoom(true)}>＋ New demo room</button></div>
 </div>
 const ssFounderTopic=<div style={{...shellPanel,padding:mobile?15:20,borderColor:"#D0A45A",marginTop:12,background:"radial-gradient(ellipse at top,#3D2B12,#080706 75%)"}}>
  <div style={{...sub,color:gold}}>FOURTH TOPIC / FEATURED FOUNDER</div><div style={{display:"flex",alignItems:"center",gap:15,marginTop:13,flexWrap:"wrap"}}><div style={{height:77,width:77,flexShrink:0,display:"grid",placeItems:"center",borderRadius:"50%",border:"3px solid #E9C985",boxShadow:"0 0 16px #D2AA5488",fontWeight:900,fontSize:25,color:gold}}>CN</div><div style={{flex:1}}><h2 style={{fontSize:23,margin:"0 0 6px"}}>The Founding Father</h2><div style={{fontSize:13,color:gold}}>C Nasty · @cnasty69</div><p style={{fontSize:11,color:muted,lineHeight:1.6}}>Gaming creator, community highlights, and founding profile preview.</p></div></div>
  <button style={{...goldBtn,marginTop:14}} onClick={()=>goto("CNasty")}>View the full profile →</button><p style={{fontSize:11,color:muted,margin:"14px 0 0"}}>Profile ownership and administrator access are pending verification.</p>
 </div>
 const ssGuidesTopic=<div style={{...shellPanel,padding:18,borderColor:"#AC8D46",marginTop:11}}>
  <div style={{...sub,color:gold}}>COMMUNITY / GUIDES</div><h2 style={{fontSize:20}}>SmokeSesh Guides</h2><p style={{fontSize:12,color:muted,lineHeight:1.6}}>Find gaming tips, save clips, discover rooms, and ask the clearly labeled guide bots for help.</p>
  {["Find game streams","Recommend a community room","How do I organize clips?"].map(x=><button key={x} onClick={()=>askAssistant(x)} style={{...btnBase,borderColor:"#74562B",width:"100%",textAlign:"left",margin:"4px 0",color:gold}}>{x} →</button>)}
  <button onClick={()=>goto("Bots")} style={{...btnBase,borderColor:"#9D753C",marginTop:12,color:"#F5CB83"}}>Browse the bot directory →</button>
 </div>

 const newHome=<>
  <div style={{position:"relative",height:mobile?108:125,border:"1px solid #956D2B",borderRadius:13,boxShadow:"0 0 28px #B9841E30",overflow:"hidden",display:"grid",gridTemplateColumns:"minmax(0,1fr) minmax(0,.85fr) minmax(0,1fr)",background:"#050505"}}>
   <div style={{position:"relative",minWidth:0,overflow:"hidden"}}><img src="https://i.ytimg.com/vi/VQRLujxTm3c/hqdefault.jpg" alt="GTA VI official trailer artwork" style={{height:"100%",width:"100%",objectFit:"cover",filter:"brightness(.7) saturate(1.5)"}}/><div style={{position:"absolute",inset:0,background:"linear-gradient(90deg,transparent,#000 100%)"}}/><span style={{position:"absolute",bottom:9,left:9,fontSize:mobile?10:20,fontWeight:900,textShadow:"0 2px 5px #000"}}>GTA VI</span></div>
   <div style={{position:"relative",minWidth:0,overflow:"hidden",background:"#080604",boxShadow:"0 0 22px #AC7F2E55"}}><img src={ORIGINAL_SCS_HERO_LOGO} alt="Original SmokeSesh gold flame and logo" style={{width:"100%",height:"100%",objectFit:mobile?"contain":"cover",display:"block"}}/></div>
   <div style={{position:"relative",minWidth:0,overflow:"hidden"}}><img src="https://i.ytimg.com/vi/lQrK6A1Ta-w/hqdefault.jpg" alt="Call of Duty gameplay source video" style={{height:"100%",width:"100%",objectFit:"cover",filter:"brightness(.75) saturate(.9)"}}/><div style={{position:"absolute",inset:0,background:"linear-gradient(90deg,#000,transparent 75%)"}}/><span style={{position:"absolute",right:8,bottom:9,color:"#DBE3D4",fontSize:mobile?9:19,fontWeight:900,textShadow:"0 2px 6px #000"}}>CALL OF DUTY</span></div>
  </div>
  <div style={{display:"flex",gap:7,overflowX:"auto",padding:"12px 0 9px"}}>{homepageCategories.map(c=><button onClick={()=>setHomeCategory(c)} key={c} aria-pressed={homeCategory===c} style={{...demoGoldChip,color:homeCategory===c?"#161006":"#EBDBBD",borderColor:homeCategory===c?"#F5D88B":"#5E492C",background:homeCategory===c?"linear-gradient(120deg,#F8D98A,#C38D37)":"#17130F",boxShadow:homeCategory===c?"0 2px 10px #A77F243F":"none"}}>{c}</button>)}</div>

  <div style={{display:"flex",justifyContent:"flex-end",margin:"-5px 0 10px"}}>
   <label style={{fontSize:11,color:"#BAA078",display:"flex",alignItems:"center",gap:8}}>Explore more
    <select value={["For You","Rooms","SmokenTell","Founding Father"].includes(homeCategory)?"more":homeCategory} onChange={e=>setHomeCategory(e.target.value)} aria-label="Additional SmokeSesh topics" style={{border:"1px solid #8D692E",background:"#14100C",color:"#F4D8A0",borderRadius:8,fontSize:11,padding:"7px 10px"}}>
     <option value="more" disabled>Topics ▾</option>{["Gaming","Podcasts","Sports","IRL","Clips","🍃 SmokeTalks","News","Updates","Guides","Members"].map(topic=><option key={topic} value={topic}>{topic}</option>)}
    </select>
   </label>
  </div>

  {homeCategory==="Rooms"?ssTopicRooms:homeCategory==="SmokenTell"?ssTriviaPanel:homeCategory==="Founding Father"?ssFounderTopic:homeCategory==="Guides"?ssGuidesTopic:homeCategory==="Members"?ssCommunityPage:homeCategory==="News"||homeCategory==="Updates"?<div>{mainSectionTitle("Gaming news & updates","Full feed",()=>goto("Feed"))}{newsCards(4)}</div>:<>
   {displayFeature.length>0&&<div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"repeat(2,minmax(0,1fr))",gap:12,marginTop:4}}>{displayFeature.map(m=>showcaseCard(m,true))}</div>}
   {displaySecondary.length>0&&<div style={{display:"grid",gridTemplateColumns:mobile?"repeat(2,minmax(0,1fr))":"repeat(4,minmax(0,1fr))",gap:mobile?9:10,marginTop:13}}>{displaySecondary.map(m=>showcaseCard(m,false))}</div>}
   {!displayHomeMedia.length&&<div style={{padding:30,textAlign:"center",fontSize:12,color:muted}}>Try another feed category or browse all clips.</div>}
  </>}
  {homeCategory==="For You"&&<>
  {mainSectionTitle("Trending creators & channels","Discover all",()=>goto("Live"))}
  <div style={{display:"flex",gap:mobile?12:16,overflowX:"auto",padding:"4px 4px 10px"}}>{homeCreators.map((c,i)=><a key={i} href={c.url} target="_blank" rel="noopener noreferrer" style={{width:mobile?74:82,flex:"0 0 auto",textDecoration:"none",color:ink,textAlign:"center"}}>
   <div style={{width:mobile?58:69,height:mobile?58:69,margin:"0 auto 7px",borderRadius:"50%",padding:3,background:"linear-gradient(135deg,#FFF0B0,#B87A29,#F4C45F)",boxShadow:"0 0 13px #D9A4334C"}}><div style={{width:"100%",height:"100%",borderRadius:"50%",overflow:"hidden",background:"#21180A",border:"2px solid #080808",boxSizing:"border-box"}}>{c.pic?<img loading="lazy" src={c.pic} alt={c.name+" channel photo or emblem"} style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<span style={{width:"100%",height:"100%",display:"grid",placeItems:"center",color:"#FFE5AA",fontWeight:900,fontSize:18,background:"linear-gradient(130deg,#4E3210,#080808)"}}>{c.name.slice(0,2).toUpperCase()}</span>}</div></div><div style={{fontSize:11,fontWeight:800,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{c.name}</div><div style={{fontSize:9,color:gold,marginTop:3}}>{c.type} ↗</div>
  </a>)}</div>
  {mainSectionTitle("SmokenTell · Live Trivia","Play now",()=>{setHomeCategory("SmokenTell");setSSTriviaOpen(true)})}
  {ssTriviaBubble}
  </>}
  {homeCategory!=="SmokenTell"&&ssTriviaBanner}
 </>;


 return <div ref={root} style={{...props.style,width:"100%",minHeight:950,position:"relative",background:contrast?"#000":"radial-gradient(ellipse 75% 30% at 50% -8%,#33200D 0%,#090806 40%,#040404 100%)",color:"#F5EBDD",fontFamily:"Inter,-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif",lineHeight:1.38,boxSizing:"border-box",overflow:"hidden"}}>
  <style>{SS_SMOKENTELL_FX}</style>
  <header style={{position:"relative",zIndex:10,display:"flex",alignItems:"center",gap:narrow?9:17,padding:narrow?"10px 12px":"10px 15px",minHeight:59,boxSizing:"border-box",borderBottom:"1px solid #B18532",background:"linear-gradient(180deg,#1B1409 0%,#0B0A08 55%,#030303 100%)",boxShadow:"0 3px 16px #AA74182D",flexWrap:narrow?"wrap":"nowrap"}}>
   <button onClick={()=>goto("Discover")} aria-label="SmokeSesh homepage" style={{border:0,padding:0,background:"transparent",color:"#F4C973",display:"flex",alignItems:"center",gap:8,fontFamily:"inherit",cursor:"pointer",flexShrink:0}}>
    <img src={ORIGINAL_SCS_HEADER_LOGO} alt="SmokeSesh original gold logo" style={{display:"block",width:narrow?174:205,height:narrow?37:43,objectFit:"contain",flexShrink:0}}/>
   </button>
   {!narrow&&<nav aria-label="Main navigation" style={{display:"flex",justifyContent:"center",flex:1,gap:4,alignItems:"center",whiteSpace:"nowrap",overflowX:"auto"}}>
    {([["⌂","Home","Discover"],["◉","Live","Live"],["▣","Feed","Feed"],["★","Creators","Creators"],["🛒","Store","Store"]] as string[][]).map(([symbol,label,target])=><button key={label} aria-current={page===target?"page":undefined} onClick={()=>goto(target)} style={{border:page===target?"1px solid #F3CA71":"1px solid transparent",borderRadius:999,background:page===target?"linear-gradient(135deg,#F8E5A8,#C68C2A)":"transparent",color:page===target?"#140E06":"#E9DCC7",padding:"10px 11px",fontSize:11,fontWeight:800,cursor:"pointer",whiteSpace:"nowrap",fontFamily:"inherit"}}><span style={{fontSize:14,marginRight:5}}>{symbol}</span>{label}</button>)}
   </nav>}
   <div style={{marginLeft:"auto",display:"flex",gap:narrow?7:9,alignItems:"center"}}>
    <button title="Search SmokeSesh rooms" aria-label="Search rooms" onClick={()=>goto("Rooms")} style={{width:34,height:34,borderRadius:"50%",background:"#16130E",color:gold,border:"1px solid #94713C",fontSize:18,cursor:"pointer"}}>⌕</button>
    <button title="My Clips" onClick={()=>goto("Reels")} style={{width:34,height:34,borderRadius:"50%",background:"#16130E",color:gold,border:"1px solid #6B4E29",fontSize:17,cursor:"pointer"}}>▣</button>
    <button title="Your profile" onClick={()=>goto("Profile")} style={{border:0,padding:0,background:"transparent",cursor:"pointer"}}><Avatar name={store.name} size={36}/></button>
   </div>
   {narrow&&<div style={{width:"100%",display:"flex",gap:5,overflowX:"auto",padding:"2px 1px 0",whiteSpace:"nowrap"}}>{([["⌂","Home","Discover"],["●","Live","Live"],["▣","Feed","Feed"],["▤","Reels","Reels"],["★","Creators","Creators"],["🛒","Store","Store"]] as string[][]).map(([ic,label,target])=><button key={label} onClick={()=>goto(target)} style={{...btnBase,borderRadius:18,padding:"7px 11px",fontSize:11,flexShrink:0,borderColor:page===target?gold:"#554329",color:page===target?gold:"#F7E9D0",background:"#17120B"}}>{ic} {label}</button>)}</div>}
  </header>
  <div style={{display:"grid",gridTemplateColumns:narrow?"minmax(0,1fr)":"185px minmax(0,1fr) 214px 222px",maxWidth:1900,margin:"0 auto",alignItems:"stretch"}}>
   {!narrow&&<aside aria-label="Side navigation and rooms" style={{borderRight:"1px solid #654820",background:"linear-gradient(180deg,#0C0A07 0%,#060606 70%)",padding:"12px 10px",minHeight:820}}>
    <div style={{...shellPanel,padding:"10px 11px",marginBottom:10,borderColor:"#72572A",background:"linear-gradient(140deg,#25190E,#080808 80%)"}}>
     <div style={{display:"flex",gap:9,alignItems:"center"}}><Avatar name={store.name} size={39}/><div><div style={{fontSize:12,fontWeight:800,color:gold}}>{store.name||"Guest"}</div><div style={{fontSize:10,color:"#C7B99A"}}>SmokeSesh member preview</div></div></div>
     <button onClick={()=>goto("Profile")} style={{...btnBase,marginTop:9,padding:"6px 10px",width:"100%",fontSize:10}}>Edit profile →</button>
    </div>
    <div style={{display:"grid",gap:2}}>{([["⌂","Home","Discover"],["♡","Following","Creators"],["⌕","Discover","Feed"],["♬","Trending","Feed"],["▶","Watch Live","Live"],["▣","Clips & Reels","Reels"]] as string[][]).map(([symbol,label,to])=><button key={label} onClick={()=>goto(to)} style={{display:"flex",alignItems:"center",gap:10,border:page===to?"1px solid #B88730":"1px solid transparent",background:page===to?"linear-gradient(95deg,#E7B95E,#A87825)":"transparent",color:page===to?"#170D04":"#EEE5D4",width:"100%",padding:"9px 10px",fontSize:11,fontWeight:page===to?820:620,boxSizing:"border-box",borderRadius:8,textAlign:"left",fontFamily:"inherit",cursor:"pointer"}}><span style={{fontSize:15,width:19,textAlign:"center"}}>{symbol}</span>{label}</button>)}</div>

    <details style={{marginTop:14,padding:"10px 9px",border:"1px solid #75572D",borderRadius:9,background:"#17110B"}}>
     <summary style={{fontSize:11,color:gold,fontWeight:820,cursor:"pointer"}}>☷ Community topics ⌄</summary>
     <div style={{display:"grid",gap:6,marginTop:11}}>{[["Rooms","Rooms"],["SmokenTell","SmokenTell"],["Bot Guides","Guides"],["Live Members","Members"],["Founding Father","Founding Father"]].map(([label,topic])=><button key={label} onClick={()=>{setHomeCategory(topic);goto("Discover")}} style={{...btnBase,borderColor:"#604A2D",textAlign:"left",fontSize:10,color:"#ECD7AD",padding:"8px 9px"}}>{label} →</button>)}</div>
    </details>

    <div style={{marginTop:10,padding:12,border:"1px solid #D1A257",borderRadius:11,background:"radial-gradient(ellipse at 50% 0%,#53320F,#090806 75%)",boxShadow:"0 0 17px #D5A03744,inset 0 0 22px #B58D3133"}}><div style={{fontSize:17,color:"#FFE098",fontWeight:850}}>♛ SmokeSesh+</div><p style={{fontSize:11,lineHeight:1.5,color:"#E8D9BD",margin:"8px 0 12px"}}>Premium HD streaming, custom rooms and creator tools. Subscription checkout is not active.</p><button onClick={()=>goto("Studio")} style={{...goldBtn,width:"100%",fontSize:10}}>Explore creator tools</button></div>
    
    
    <div style={{borderTop:"1px solid #554127",marginTop:21,padding:"13px 2px",fontSize:10,color:"#AA9B82",lineHeight:1.65}}>Independent SmokeSesh prototype.<br/>Demo bots post locally while this page is open. No real online-user counts are displayed.</div>
   </aside>}
   <main style={{padding:mobile?"12px 12px 28px":"13px 13px 30px",minWidth:0,background:"linear-gradient(180deg,#090806 0%,#050505 58%)"}}>
    {page==="Discover"?newHome:page==="Creators"?<><div style={{...sub,color:gold}}>SMOKESESH / PEOPLE & CREATORS</div><h1 style={{...titleStyle,marginTop:8}}>Creators to Follow.</h1><p style={{color:muted,fontSize:12,lineHeight:1.6}}>Follow creator previews, browse their media, or share a signup link to help them activate their own account.</p>{creatorDirectoryPanel}<div style={{...shellPanel,padding:16,marginTop:12,borderColor:"#AD8340",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:10}}><div><strong style={{color:gold}}>♛ The Founding Father</strong><p style={{fontSize:11,color:muted,margin:"4px 0 0"}}>C Nasty · Reserved founder profile</p></div><button onClick={()=>goto("CNasty")} style={goldBtn}>Open profile →</button></div></>:page==="Creator"?creatorProfilePage:page==="Store"?storePage:page==="Community"?ssCommunityPage:page==="CNasty"?cNastyProfile:page==="Rooms"?browse:page==="Room"?roomView:page==="Live"?realLive:page==="Reels"?reelLibrary:page==="Bots"?assistantsPage:page==="Feed"?mediaFeed:page==="Games"?gameLobby:page==="Watch"?watch:page==="Studio"?studio:page==="Leaderboard"?leaders:profile}

    {narrow&&page==="Discover"&&<div style={{display:"grid",gridTemplateColumns:mobile?"1fr":"repeat(2,minmax(0,1fr))",gap:11,marginTop:17}}>
     <section style={{...shellPanel,padding:14,borderColor:"#B58B43",background:"radial-gradient(ellipse at top,#281A0B,#080807 70%)"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,marginBottom:10}}><strong style={{fontSize:14,color:gold}}>◉ Live Chat</strong><span style={{fontSize:9,color:"#BCA988"}}>BOT DEMO · LOCAL</span></div>
      <div style={{height:145,overflowY:"auto",padding:9,border:"1px solid #614728",background:"#100E0B",borderRadius:9}}>
       {(store.messages?.lounge||[]).slice(-5).map((m:any,i:number)=><div key={m.id||i} style={{fontSize:11,marginBottom:10,lineHeight:1.4}}><strong style={{color:gold}}>{m.by}</strong>{m.bot&&<span style={{fontSize:9,marginLeft:5,color:"#F2C77D"}}>BOT</span>}<p style={{margin:"3px 0",color:"#E4D9C3"}}>{m.text}</p></div>)}
      </div>
      <form onSubmit={e=>{e.preventDefault();postText("lounge",draft)}} style={{display:"flex",gap:7,marginTop:9}}><input value={draft} onChange={e=>setDraft(e.target.value)} maxLength={700} placeholder="Message The Lounge…" aria-label="Local chat message" style={{flex:1,minWidth:0,border:"1px solid #79572D",borderRadius:8,padding:10,color:ink,background:"#16120E"}}/><button style={goldBtn}>➤</button></form>
      <button onClick={()=>goto("Community")} style={{...btnBase,color:gold,borderColor:"#66502C",width:"100%",marginTop:9,fontSize:11}}>Join real member chat →</button>
     </section>
     <section style={{...shellPanel,padding:14,borderColor:"#D0A254",boxShadow:"0 0 20px #C28E3440",background:"radial-gradient(ellipse at top,#30210F,#080807 70%)"}}>
      <div style={{display:"flex",alignItems:"center",gap:11,marginBottom:10}}><SeshRobot size={49}/><div><strong style={{fontSize:14}}>SmokeSesh Guide</strong><div style={{fontSize:10,color:gold}}>SCRIPTED ASSISTANT</div></div></div>
      <p style={{fontSize:12,color:"#E0D3BD",lineHeight:1.6}}>{assistantHistory.length?assistantHistory[assistantHistory.length-1].text:"Need help finding rooms, clips or games? I'm your SmokeSesh guide."}</p>
      <div style={{display:"grid",gap:6}}>{[["🎮 Find streams","How do I find a stream?"],["👥 Join chat rooms","Recommend a room for me"],["♛ Recommend games","Recommend a party game"]].map(([label,q])=><button key={label} onClick={()=>askAssistant(q)} style={{...btnBase,textAlign:"left",fontSize:11,padding:"9px 10px",borderColor:"#8E6B34",color:gold}}>{label}</button>)}</div>
      <button style={{...goldBtn,width:"100%",marginTop:10,fontSize:11}} onClick={()=>goto("Bots")}>Browse Sesh Guides →</button>
     </section>
     <section style={{...shellPanel,padding:15,borderColor:"#B68A42",gridColumn:mobile?"auto":"1 / -1"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:9}}><b style={{fontSize:14}}>♛ Leaderboard</b><span style={{fontSize:9,color:gold}}>DEMO SCORES</span></div>
      {ranks.slice(0,5).map((r,i)=><div key={r.name} style={{display:"flex",alignItems:"center",gap:9,padding:"7px 0",borderBottom:i===4?"none":"1px solid #48341E",fontSize:11}}><span style={{color:gold,width:20}}>{i+1}</span><Avatar name={r.name} size={27}/><b style={{flex:1}}>{r.name}</b><span style={{color:"#DABA7B"}}>{r.value.toLocaleString()}</span></div>)}
      <button onClick={()=>goto("Leaderboard")} style={{...btnBase,width:"100%",marginTop:10,color:gold,borderColor:"#8C6F3C",fontSize:11}}>Full leaderboard →</button>
     </section>
    </div>}

    {page!=="Discover"&&<div style={{marginTop:24,borderTop:"1px solid #473721",paddingTop:13,color:"#97876F",fontSize:10}}>SmokeSesh development preview · Real member accounts and feeds use Supabase. Authentication and presence need live-user testing; public broadcasting and full moderation are not complete.</div>}
   </main>
   {!narrow&&<aside aria-label="Live chat" style={{padding:"10px 7px",borderLeft:"1px solid #8B652E",background:"linear-gradient(160deg,#13100C,#050505)",minWidth:0}}>
    <div style={{...shellPanel,padding:12,borderColor:"#99763B",boxShadow:"0 0 17px #B68B2755"}}>
     <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:6}}><b style={{fontSize:15}}>◉ Chat Room</b><button aria-pressed={botDemoEnabled} onClick={()=>setBotDemoEnabled(v=>!v)} style={{...btnBase,fontSize:9,padding:"5px 6px",borderColor:"#8A6A38",color:gold}}>{botDemoEnabled?"● BOT DEMO ON":"○ BOT DEMO PAUSED"}</button></div>
     <div style={{height:430,overflowY:"auto",padding:"6px 2px 9px",borderTop:"1px solid #4B3722"}}>{(store.messages?.lounge||[]).slice(-8).map((m:any,i:number)=><div key={m.id||i} style={{display:"flex",gap:7,margin:"11px 0"}}><Avatar name={m.by} size={26}/><div style={{fontSize:11,minWidth:0}}><span style={{fontWeight:790,color:gold}}>{m.by}</span>{m.bot&&<span style={{fontSize:9,color:"#E6B976",border:"1px solid #78552B",borderRadius:4,marginLeft:5,padding:"1px 4px"}}>BOT</span>}<p style={{fontSize:11,lineHeight:1.35,color:"#E5D9C7",margin:"3px 0 0",overflowWrap:"anywhere"}}>{m.text}</p></div></div>)}</div>
     <form onSubmit={e=>{e.preventDefault();postText("lounge",draft)}} style={{display:"flex",gap:5,borderTop:"1px solid #45331C",paddingTop:10}}><input maxLength={700} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Message lounge…" aria-label="Send a local chat message" style={{minWidth:0,flex:1,color:ink,background:"#181715",border:"1px solid #66502D",borderRadius:8,padding:"10px 7px",fontSize:11}}/><button type="submit" style={{...goldBtn,padding:"9px 10px",fontSize:13}}>➤</button></form>
     <button onClick={()=>openRoom("lounge")} style={{border:0,background:"none",color:gold,fontSize:10,cursor:"pointer",marginTop:8,padding:0}}>Open full chat room →</button>
    </div>
   </aside>}
   {!narrow&&<aside aria-label="AI Guide and leaderboard" style={{padding:"10px 7px",borderLeft:"1px solid #B18A42",background:"radial-gradient(ellipse at top,#251805,#050505 55%)",minWidth:0}}>
    <div style={{...shellPanel,padding:10,borderColor:"#D2A253",marginTop:0,boxShadow:"0 0 24px #BA8D344D,inset 0 0 18px #603C132A"}}>
     <div style={{display:"flex",gap:11,alignItems:"center",borderBottom:"1px solid #5C431F",paddingBottom:11}}><span style={{width:49,height:49,borderRadius:13,display:"grid",placeItems:"center",background:"radial-gradient(#4B3316,#100D08)",border:"1px solid #D7B06C",boxShadow:"0 0 17px #D3A94F77"}}><SeshRobot size={46}/></span><div><b style={{fontSize:15,color:ink}}>SmokeSesh Guide</b><div style={{fontSize:10,color:"#E5B65E",marginTop:3}}>● SCRIPTED ASSISTANT DEMO</div></div></div>
     <p style={{fontSize:11,color:"#D9CBB6",lineHeight:1.5,margin:"12px 0"}}>{assistantHistory.length?assistantHistory[assistantHistory.length-1].text:"Hey! Need something? I can help you find a stream, join a chat room, organize clips or start a game."}</p>
     <div style={{display:"grid",gap:7}}>{[["🎮 Find live streams","How do I find a stream?"],["👥 Join active rooms","Recommend a room for me"],["♜ Recommend games","Recommend a party game"],["▣ Save clips & reels","How do I save a reel?"],["✦ How to use SmokeSesh","How do I get started?"]].map(([label,q])=><button key={label} onClick={()=>askAssistant(q)} style={{...btnBase,borderColor:"#97723A",padding:"8px 10px",color:"#EFDAAD",background:"#181308",fontSize:11,textAlign:"left"}}>{label}</button>)}</div>
     <form onSubmit={e=>{e.preventDefault();askAssistant(assistantText)}} style={{display:"flex",gap:6,marginTop:10}}><input maxLength={500} value={assistantText} onChange={e=>setAssistantText(e.target.value)} aria-label="Ask SmokeSesh Guide" placeholder="Ask me anything…" style={{flex:1,minWidth:0,background:"#15130F",border:"1px solid #76562D",borderRadius:9,padding:"10px 8px",fontSize:11,color:ink}}/><button style={{...goldBtn,padding:"8px 11px"}} type="submit">➤</button></form>
     <button onClick={()=>goto("Bots")} style={{color:gold,background:"transparent",border:0,padding:"11px 0 0",fontSize:10,cursor:"pointer"}}>Browse 500 guide profiles →</button>
    </div>
    <div style={{...shellPanel,padding:11,marginTop:10,borderColor:"#B58D45"}}>
     <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:9,marginBottom:10}}><b style={{fontSize:14}}>♛ Leaderboard</b><span style={{color:"#C19B65",fontSize:9}}>DEMO</span></div>
     {periodPicker}
     <div style={{marginTop:7}}>{ranks.slice(0,5).map((r,i)=><div key={r.name} style={{display:"flex",alignItems:"center",gap:7,borderBottom:i<4?"1px solid #382C1C":"none",padding:"7px 2px"}}><span style={{width:17,color:i===0?"#FBE29C":"#C8BA9F",fontSize:12,fontWeight:800}}>{i+1}</span><Avatar name={r.name} size={25}/><span style={{flex:1,minWidth:0,fontSize:10,fontWeight:670,overflow:"hidden",textOverflow:"ellipsis"}}>{r.name}</span><span style={{fontSize:10,color:gold,fontWeight:760}}>{r.value.toLocaleString()}</span></div>)}</div>
     <button onClick={()=>goto("Leaderboard")} style={{...btnBase,marginTop:10,width:"100%",fontSize:10,borderColor:"#C09346",color:"#F9DFA6"}}>View leaderboard →</button>
    </div>
   </aside>}
  </div>
  {activeShowcase&&(()=>{
   const m=homeMedia.find(m=>m.id===activeShowcase)
   if(!m)return null
   return <div onClick={()=>setActiveShowcase("")} style={{position:"fixed",inset:0,zIndex:1200,background:"#000E",display:"grid",placeItems:"center",padding:mobile?10:24}}>
    <div onClick={e=>e.stopPropagation()} role="dialog" aria-modal="true" aria-label={"Video player for "+m.title} style={{background:"#100E0B",border:"1px solid #BC8A3C",borderRadius:15,width:"min(900px,100%)",padding:mobile?11:17,boxShadow:"0 20px 80px #000"}}>
     <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,paddingBottom:10}}><div><b style={{fontSize:14}}>{m.title}</b><div style={{fontSize:10,color:gold}}>{m.creator} · Original video source</div></div><button onClick={()=>setActiveShowcase("")} style={btnBase} aria-label="Close video player">✕</button></div>
     <iframe title={m.title} src={"https://www.youtube-nocookie.com/embed/"+m.video+"?autoplay=0&rel=0"} loading="lazy" style={{width:"100%",aspectRatio:"16 / 9",display:"block",border:0,borderRadius:10,background:"#000"}} allowFullScreen allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"/>
     <div style={{display:"flex",gap:9,flexWrap:"wrap",marginTop:13}}>{outsideLink(m.source,"Watch at original source",true)}<button style={btnBase} onClick={()=>saveCuratedClip({title:m.title,creator:m.creator,category:m.category==="Gaming"?"Gaming":m.category==="Podcasts"?"Podcasts":"Streams",url:m.source,detail:m.desc})}>☆ Save to My Clips</button></div>

     <div style={{marginTop:13,borderTop:"1px solid #5D4729",paddingTop:13}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,flexWrap:"wrap",marginBottom:10}}>
       <strong style={{fontSize:13,color:"#F5D5A4"}}>Video conversation</strong>
       <span style={{fontSize:10,color:"#D7B57D"}}>{botDemoEnabled?"● DEMO BOTS ON":"BOT DEMO PAUSED"}</span>
      </div>
      <div style={{height:mobile?105:136,overflowY:"auto",borderRadius:9,background:"#160F0D",padding:"8px 10px",border:"1px solid #583C28"}}>
       {(store.videoComments?.[m.id]||[]).length===0?<p style={{fontSize:11,color:"#A99B85"}}>Start the video discussion. When demo bots are enabled, clearly labeled bot comments will appear while this player is open.</p>:(store.videoComments?.[m.id]||[]).map((c:any,i:number)=><div key={c.id||i} style={{fontSize:12,lineHeight:1.45,padding:"6px 0",borderBottom:"1px solid #34251B"}}>
        <b style={{color:gold,marginRight:7}}>{c.by}</b>{c.bot&&<span style={{fontSize:9,color:"#F2BE75",border:"1px solid #7B562B",padding:"1px 4px",borderRadius:4,marginRight:7}}>BOT · DEMO</span>}
        <span style={{color:"#D9C9B3",overflowWrap:"anywhere"}}>{c.text}</span>
       </div>)}
      </div>
      <form onSubmit={e=>{e.preventDefault();sendVideoComment(m.id,videoCommentDraft)}} style={{display:"flex",gap:8,marginTop:9}}><input maxLength={350} value={videoCommentDraft} onChange={e=>setVideoCommentDraft(e.target.value)} placeholder="Comment on this video (local demo)" aria-label="Video comment" style={{flex:1,minWidth:0,padding:10,color:ink,border:"1px solid #785432",borderRadius:8,background:"#1D1612",fontSize:11}}/><button type="submit" style={goldBtn}>Post</button></form>
     </div>

     <p style={{fontSize:10,color:muted}}>Official source player. Availability and playback restrictions are controlled by the video publisher.</p>
    </div>
   </div>
  })()}


  {cNastyInviteOpen&&<div onClick={()=>setCNastyInviteOpen(false)} style={{position:"fixed",inset:0,zIndex:1300,display:"grid",placeItems:"center",padding:14,background:"#000D"}}>
   <div role="dialog" aria-modal="true" aria-label="C Nasty administrator invitation status" onClick={e=>e.stopPropagation()} style={{...shellPanel,borderColor:"#BB8B46",padding:23,width:"min(490px,100%)",boxSizing:"border-box"}}>
    <div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center"}}><h2 style={{fontSize:21,margin:0}}>C Nasty — Admin Invitation</h2><button style={btnBase} onClick={()=>setCNastyInviteOpen(false)}>✕</button></div>
    <p style={{fontSize:12,lineHeight:1.6,color:"#E0CEB2"}}>This is a profile preview, not a working login. SmokeSesh now uses isolated app tables within the shared Supabase project. The requested email is already registered and cannot create a second independent Auth login. No password is collected here and no administrator permissions have been granted.</p>
    <div style={{...sub,color:gold,margin:"15px 0 10px"}}>ACTIVATION CHECKLIST</div>
    <ol style={{fontSize:12,lineHeight:1.8,paddingLeft:20,color:"#D6C8B5"}}><li>Use the existing Supabase project with isolated SmokeSesh profile and role tables.</li><li>Get a different verified email for C Nasty: the requested email is already registered.</li><li>Send him a time-limited invitation by email.</li><li>After signup and verification, grant the admin role on the server.</li><li>Audit the permissions and test with a regular user.</li></ol>
    <button style={{...goldBtn,width:"100%",marginTop:10}} onClick={()=>{setCNastyInviteOpen(false);goto("CNasty")}}>Browse C Nasty profile now</button>
   </div>
  </div>}


  {ownClipOpen&&(()=>{const c=ownerPreviewClips.find(c=>c.id===ownClipOpen);if(!c)return null;return <div onClick={()=>setOwnClipOpen("")} style={{position:"fixed",inset:0,zIndex:1300,background:"#000E",display:"grid",placeItems:"center",padding:mobile?12:30}}>
   <div role="dialog" aria-modal="true" aria-label={c.title} onClick={e=>e.stopPropagation()} style={{...shellPanel,width:"min(790px,100%)",maxHeight:"90vh",overflowY:"auto",padding:17,borderColor:"#C79D51",boxSizing:"border-box"}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,marginBottom:12}}><div><h2 style={{fontSize:18,margin:0}}>{c.title}</h2><p style={{fontSize:11,color:gold,margin:"5px 0"}}>YOUR GAMEPLAY · PREVIEW</p></div><button style={btnBase} onClick={()=>setOwnClipOpen("")}>✕</button></div>
    <div style={{position:"relative",background:"#020202"}}><img src={c.thumb} alt="Game still from your original clip" style={{width:"100%",aspectRatio:"16 / 9",objectFit:"cover",display:"block"}}/><span style={{position:"absolute",bottom:9,left:10,padding:"5px 8px",background:"#120E0BCC",borderRadius:6,color:"#F0C985",fontSize:10}}>The complete video requires media hosting</span></div>
    <div style={{display:"flex",gap:8,margin:"12px 0",flexWrap:"wrap"}}><button style={btnBase} onClick={()=>ownerLike(c.id)}>{store.ownerLikes?.[c.id]?"♥ Liked":"♡ Like"}</button><button style={goldBtn} onClick={()=>{ownerSave(c.id);setOwnClipOpen("")}}>☆ Save to My Clips</button></div>
    <div style={{fontSize:12,color:gold,fontWeight:800,borderTop:"1px solid #5D4626",paddingTop:11}}>Comments · Local preview</div>
    {(store.ownerComments?.[c.id]||[]).map((comment:any)=><div key={comment.id} style={{padding:"9px 2px",borderBottom:"1px solid #3A3024",fontSize:12}}><strong style={{color:gold}}>{comment.by}</strong><span style={{marginLeft:7}}>{comment.text}</span></div>)}
    <form onSubmit={e=>{e.preventDefault();ownerComment(c.id)}} style={{display:"flex",gap:8,marginTop:11}}><input maxLength={280} value={ownClipComment} onChange={e=>setOwnClipComment(e.target.value)} placeholder="Write a comment…" aria-label="Comment on your clip" style={{flex:1,minWidth:0,background:"#17110C",color:ink,padding:11,border:"1px solid #765736",borderRadius:8}}/><button style={goldBtn}>Post</button></form>
   </div>
  </div>})()}


  {communityUploadOpen&&(()=>{
    const m=smokeseshUploadedMedia.find(x=>x.id===communityUploadOpen);if(!m)return null;
    return <div onClick={()=>setCommunityUploadOpen("")} style={{position:"fixed",inset:0,zIndex:1320,display:"grid",placeItems:"center",background:"#000E",padding:mobile?10:25}}>
     <div role="dialog" aria-modal="true" aria-label={m.title} onClick={e=>e.stopPropagation()} style={{...shellPanel,padding:mobile?12:20,borderColor:"#C9A05A",width:"min(850px,100%)",maxHeight:"90vh",overflowY:"auto",boxSizing:"border-box"}}>
      <div style={{display:"flex",justifyContent:"space-between",gap:10,alignItems:"center",marginBottom:10}}><div><div style={{...sub,color:gold}}>{m.creator} · {m.group}</div><h2 style={{fontSize:18,margin:"5px 0 0"}}>{m.title}</h2></div><button style={btnBase} onClick={()=>setCommunityUploadOpen("")}>✕</button></div>
      <img src={m.image} alt={m.title+" large preview"} style={{width:"100%",maxHeight:520,objectFit:"contain",background:"#030303",borderRadius:9,display:"block"}}/>
      <p style={{fontSize:12,color:muted,lineHeight:1.6}}>{m.caption}{m.kind==="video"?" This is a still from your screen recording; hosted video playback is not connected yet.":""}</p>
      <div style={{display:"flex",gap:7,flexWrap:"wrap",margin:"12px 0"}}><button style={btnBase} onClick={()=>uploadReaction(m.id)}>{store.communityMediaLikes?.[m.id]?"♥ Liked":"♡ Like"}</button><button style={goldBtn} onClick={()=>uploadBookmark(m.id)}>{store.communityMediaSaves?.[m.id]?"★ Saved":"☆ Save"}</button>{m.slug&&<button style={btnBase} onClick={()=>{setCommunityUploadOpen("");openCreator(m.slug)}}>View {m.creator} →</button>}</div>
      <div style={{fontSize:12,color:gold,fontWeight:820,borderTop:"1px solid #5F4627",paddingTop:12}}>Comments · Local preview</div>
      {(store.communityMediaComments?.[m.id]||[]).map((c:any)=><div key={c.id} style={{display:"flex",gap:10,borderBottom:"1px solid #46341D",padding:"10px 0",fontSize:12}}><strong style={{color:gold}}>{c.by}</strong><span style={{overflowWrap:"anywhere"}}>{c.text}</span></div>)}
      <form onSubmit={e=>{e.preventDefault();uploadComment(m.id)}} style={{display:"flex",gap:7,marginTop:12}}><input aria-label="Comment" maxLength={400} value={communityUploadComment} onChange={e=>setCommunityUploadComment(e.target.value)} placeholder="Add your comment…" style={{flex:1,minWidth:0,border:"1px solid #806039",borderRadius:8,background:"#17130E",color:ink,padding:12,fontSize:12}}/><button type="submit" style={goldBtn}>Post</button></form>
     </div>
    </div>
  })()}


  {ssTriviaOpen&&<div onClick={()=>setSSTriviaOpen(false)} style={{position:"fixed",inset:0,zIndex:1800,background:"#010402EE",backdropFilter:"blur(10px)",display:"grid",placeItems:"center",padding:mobile?10:22}}>
   <section className="ss-st-popup" role="dialog" aria-modal="true" aria-label="SmokenTell timed trivia round" onClick={e=>e.stopPropagation()} style={{width:"min(610px,100%)",maxHeight:"94vh",overflowY:"auto",boxSizing:"border-box",borderRadius:19,border:"1px solid #4BF98B",background:"radial-gradient(ellipse at 50% 0%,#174425,#080F09 55%,#090706)",boxShadow:"0 0 45px #19D65A66,0 22px 90px #000",padding:mobile?18:25,position:"relative"}}>
    <span className="ss-st-laser" aria-hidden="true" style={{position:"absolute",top:52,left:"-20%",width:"150%",height:2,pointerEvents:"none",background:"linear-gradient(90deg,transparent,#44FF9C,#E8FFD9,transparent)",filter:"drop-shadow(0 0 9px #32FF8C)"}}/>
    <span className="ss-st-smoke" aria-hidden="true" style={{right:"10%",top:80,fontSize:33,animationDelay:"-2.5s"}}>💨</span>
    <span className="ss-st-smoke" aria-hidden="true" style={{left:"10%",top:60,fontSize:26,animationDelay:"-.8s"}}>💨</span>
    <div style={{position:"relative",zIndex:2,display:"flex",justifyContent:"space-between",alignItems:"center",gap:9,marginBottom:15}}><div><div style={{fontSize:11,fontWeight:870,letterSpacing:".14em",color:"#97FFBD"}}>● LIVE COMMUNITY QUESTION</div><h2 style={{fontSize:mobile?25:29,margin:"5px 0 0",color:"#F9E7BD"}}>♨ SmokenTell</h2></div><button onClick={()=>setSSTriviaOpen(false)} style={{...btnBase,borderColor:"#6EBD83",color:"#B3FFD0",background:"#13281A",borderRadius:"50%",width:35,height:35,padding:0}}>✕</button></div>
    <div className="ss-st-active" style={{padding:"11px 17px",border:"1px solid #4AE88A",borderRadius:13,background:"#0C2316",boxShadow:"inset 0 0 18px #24E96D22",display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,marginBottom:18}}>
     <span style={{fontSize:12,color:"#BFFFD5"}}>One question · one answer · every 3 minutes</span><span aria-label="Time remaining" style={{fontVariantNumeric:"tabular-nums",fontWeight:850,fontSize:20,color:"#FDE5A3"}}>{ssTriviaClock}</span>
    </div>
    <h3 style={{fontSize:mobile?19:23,lineHeight:1.35,fontWeight:820,color:"#FAF3E1",margin:"0 0 20px"}}>{ssTriviaRound?.question||"Loading the active question…"}</h3>
    <div style={{display:"grid",gridTemplateColumns:"1fr",gap:9}}>
     {(Array.isArray(ssTriviaRound?.options)?ssTriviaRound.options:[]).map((option:string,index:number)=><button key={index} disabled={ssTriviaSubmitting||ssTriviaVoteChoice!==null||ssTriviaSeconds===0} onClick={()=>ssTriviaSubmit(index)} style={{...btnBase,display:"flex",gap:13,alignItems:"center",textAlign:"left",minHeight:56,background:ssTriviaVoteChoice===index?"linear-gradient(95deg,#24623A,#12301D)":"linear-gradient(110deg,#161913,#0E120E)",borderColor:ssTriviaVoteChoice===index?"#6EFFA8":"#426F4E",color:ssTriviaVoteChoice===index?"#D9FFE5":"#F2EBDD",fontSize:13,padding:"12px 14px",opacity:ssTriviaVoteChoice!==null&&ssTriviaVoteChoice!==index?.6:1}}>
      <span style={{width:27,height:27,flexShrink:0,borderRadius:7,display:"grid",placeItems:"center",border:"1px solid #60A677",color:"#A8FFBE",fontWeight:850}}>{["A","B","C","D"][index]}</span><span>{option}</span>
     </button>)}
    </div>
    {ssTriviaMessage&&<p role="status" aria-live="polite" style={{marginTop:14,padding:"11px 12px",border:"1px solid #5A956E",borderRadius:9,fontSize:12,lineHeight:1.6,color:"#D5F3D7",background:"#102017"}}>{ssTriviaMessage}</p>}
    {!ssSession?.access_token&&<button onClick={()=>{setSSTriviaOpen(false);setHomeCategory("Members");goto("Discover")}} style={{...goldBtn,marginTop:14,width:"100%"}}>Sign in to play for points →</button>}
    <div style={{borderTop:"1px solid #38634A",paddingTop:12,marginTop:19,display:"flex",alignItems:"start",gap:9,justifyContent:"space-between",flexWrap:"wrap"}}>
     <p style={{fontSize:10,color:"#B6C9B7",lineHeight:1.55,margin:0,flex:"1 1 180px"}}>{ssTriviaRound?.grading==="closest"?"Closest answer earns partial points even if it isn't exact.":"Correct answer earns 100 points."} Bot demo participants are labeled, and results enter the leaderboard after the round closes.</p>
     <button style={{...btnBase,borderColor:"#84632D",color:gold,padding:"8px 10px",fontSize:11}} onClick={()=>{setSSTriviaOpen(false);setHomeCategory("SmokenTell")}}>Show scoreboard →</button>
    </div>
   </section>
  </div>}

  {clipPanel&&<div onClick={closeClipForm} style={{position:"fixed",inset:0,background:"#000D",display:"grid",placeItems:"center",zIndex:1150,padding:15}}>
   <div onClick={e=>e.stopPropagation()} role="dialog" aria-modal="true" aria-label={clipEditId?"Edit clip details":"Add a clip"} style={{...shellPanel,width:"min(520px,100%)",maxHeight:"90vh",overflowY:"auto",padding:22,boxShadow:"0 20px 80px #000",boxSizing:"border-box"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10}}><h2 style={{fontSize:20,margin:"0 0 14px"}}>{clipEditId?"Edit saved clip":"Add a clip"}</h2><button style={btnBase} onClick={closeClipForm} aria-label="Close clip form">✕</button></div>
    <form onSubmit={submitClip} style={{display:"flex",flexDirection:"column",gap:14}}>
     {!clipEditId&&<div style={{display:"flex",gap:8}}><button type="button" style={{...btnBase,borderColor:clipMode==="link"?gold:line,flex:1}} onClick={()=>setClipMode("link")}>Save video link</button><button type="button" style={{...btnBase,borderColor:clipMode==="file"?gold:line,flex:1}} onClick={()=>setClipMode("file")}>My video file</button></div>}
     <label style={{fontSize:12,color:muted}}>Clip title<input required maxLength={100} value={clipTitle} onChange={e=>setClipTitle(e.target.value)} placeholder="Example: Best clutch of the night" style={{display:"block",marginTop:6,width:"100%",padding:12,boxSizing:"border-box",color:ink,background:"#1C1B1B",border:"1px solid #504334",borderRadius:8}}/></label>
     {!clipEditId&&(clipMode==="link"?<label style={{fontSize:12,color:muted}}>YouTube, Twitch, or direct video URL<input required type="url" value={clipUrl} onChange={e=>setClipUrl(e.target.value)} placeholder="https://youtube.com/shorts/..." style={{display:"block",marginTop:6,width:"100%",padding:12,boxSizing:"border-box",color:ink,background:"#1C1B1B",border:"1px solid #504334",borderRadius:8}}/></label>:<label style={{fontSize:12,color:muted}}>Choose your original video (up to 250 MB)<input required type="file" accept="video/*" onChange={e=>setClipFile(e.target.files?.[0]||null)} style={{display:"block",marginTop:6,width:"100%",fontSize:12,color:ink}}/></label>)}
     <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
      <label style={{fontSize:12,color:muted}}>Category<select value={clipCategory} onChange={e=>setClipCategory(e.target.value)} style={{...btnBase,display:"block",width:"100%",marginTop:6}}>{clipCategories.map(c=><option key={c}>{c}</option>)}</select></label>
      <label style={{fontSize:12,color:muted}}>Collection<input maxLength={42} value={clipCollection} onChange={e=>setClipCollection(e.target.value)} placeholder="Favorites" style={{display:"block",width:"100%",marginTop:6,padding:10,boxSizing:"border-box",color:ink,background:"#1C1B1B",border:"1px solid #504334",borderRadius:8}}/></label>
     </div>
     <label style={{fontSize:12,color:muted}}>Overlay caption (preview only)<textarea rows={2} maxLength={260} value={clipCaption} onChange={e=>setClipCaption(e.target.value)} placeholder="Your caption..." style={{display:"block",width:"100%",marginTop:6,padding:10,boxSizing:"border-box",resize:"vertical",color:ink,background:"#1C1B1B",border:"1px solid #504334",borderRadius:8}}/></label>
     <label style={{fontSize:12,color:muted}}>For your own video files: video fit<select value={clipCrop} onChange={e=>setClipCrop(e.target.value)} style={{...btnBase,display:"block",width:"100%",marginTop:6}}><option value="cover">Fill portrait frame (cropped preview)</option><option value="contain">Fit entire video (letterboxed)</option></select></label>
     <div style={{fontSize:11,color:"#B6AA98",lineHeight:1.55}}>Saved clip details stay in this browser. Uploaded video files are stored on this device when browser storage permits. Linked creators' videos stay on their platforms.</div>
     <button type="submit" style={goldBtn}>{clipEditId?"Save changes":"Save Clip to My Clips"}</button>
    </form>
   </div>
  </div>}

  {newRoom&&<div role="presentation" onClick={()=>setNewRoom(false)} style={{position:"fixed",inset:0,background:"#000B",zIndex:1000,display:"grid",placeItems:"center",padding:16}}><div role="dialog" aria-modal="true" aria-label="Create room" onClick={e=>e.stopPropagation()} style={{width:"min(440px,100%)",background:"#171919",padding:25,border:"1px solid #5A4B36",borderRadius:14,boxShadow:"0 22px 75px #000C"}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><h3 style={{margin:0,fontSize:20}}>Create a room</h3><button onClick={()=>setNewRoom(false)} style={{...btnBase,padding:"5px 10px"}}>✕</button></div><p style={{fontSize:12,color:muted}}>This room will exist only in your browser.</p><form onSubmit={e=>{e.preventDefault();if(!newName.trim())return;const id="room_"+Date.now();setStore((s:any)=>({...s,rooms:[...s.rooms,{id,name:newName.trim().slice(0,44),desc:newDesc.trim().slice(0,120),members:0,privacy:newPrivacy,symbol:"◌"}],messages:{...s.messages,[id]:[]}}));setNewRoom(false);setNewName("");setNewDesc("");setRoom(id);setPage("Room");notify("Created a local demo room.")}}>{[["Room name",newName,setNewName],["Description",newDesc,setNewDesc]].map(([label,value,fn]:any)=><label key={label} style={{display:"block",fontSize:12,color:muted,margin:"15px 0"}}>{label}<input value={value} onChange={e=>fn(e.target.value)} maxLength={label==="Room name"?44:120} required={label==="Room name"} style={{display:"block",width:"100%",marginTop:6,padding:12,background:"#212423",border:"1px solid #444747",borderRadius:8,color:ink,boxSizing:"border-box"}}/></label>)}<label style={{fontSize:12,color:muted}}>Privacy (visual preview only — not enforced) <select value={newPrivacy} onChange={e=>setNewPrivacy(e.target.value)} style={{display:"block",width:"100%",marginTop:6,marginBottom:18,padding:12,background:"#212423",border:"1px solid #444747",borderRadius:8,color:ink}}><option>Public</option><option>Private</option></select></label><button style={{...goldBtn,width:"100%"}} type="submit">Create demo room</button></form></div></div>}
  {toast&&<div role="status" style={{position:"fixed",bottom:25,right:25,zIndex:1100,background:"#252723",color:ink,border:"1px solid #675A44",padding:"13px 18px",borderRadius:9,fontSize:12,maxWidth:340}}>{toast}</div>}
 </div>
}