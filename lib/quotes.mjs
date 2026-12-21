import {products,link,events} from './targets.mjs'
export function parseQuote(page,p){
 const s=page.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;|\s+/g,' ').replace(/\s+/g,' ')
 const date=s.match(/Aktualisiert am (\d{2})\.(\d{2})\.(\d{4}),? (\d\d:\d\d)/)
 const price=k=>Number(s.match(new RegExp(k+' ([0-9]+,[0-9]+) EUR'))?.[1]?.replace(',','.'))
 const ask=price('Brief'),bid=price('Geld')
 if(!s.includes(p.isin)||!date||!(ask>=bid&&bid>0)||!s.includes('iShares Bitcoin Trust')||!s.includes(p.date.split('-').reverse().join('.'))||!s.includes('Bezugsverhältnis 0,10')||!s.includes(p.strike+',00 USD'))return null
 const stamp=date[3]+'-'+date[2]+'-'+date[1]+' '+date[4]
 return stamp>=p.stamp&&stamp.slice(0,10)<=p.date?{isin:p.isin,ask,bid,stamp}:null
}
async function read(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(6000)})
 if(!r.ok)throw Error('Source unavailable')
 return r
}
export async function quotes(){
 const list=await Promise.all(products.map(async p=>{
  try{return parseQuote(await (await read(link(p.isin))).text(),p)}catch{return null}
 }))
 let prices=[]
 try{
  const e=await (await read('https://gamma-api.polymarket.com/events/slug/when-will-bitcoin-hit-100k')).json()
  for(const m of e.markets||[]){
   const d=events.find(x=>m.slug==='will-bitcoin-hit-100k-by-'+new Date(x.date).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'}).toLowerCase().replace(',','').replaceAll(' ','-'))
   if(d&&m.active&&!m.closed&&m.bestAsk>0&&m.bestAsk<1&&JSON.parse(m.outcomes)[0]==='Yes'&&Math.abs(Date.now()-Date.parse(m.updatedAt))<86400000)prices.push({date:d.date,ask:Number(m.bestAsk),stamp:m.updatedAt})
  }
 }catch{}
 return {list:list.filter(Boolean),prices}
}
