// Fixed, causal strategies. Hourly bar times denote opens in UTC.
export const H=3600000, cost=.0013
export const models=[
 ['Tagesimpuls','Jeden Tag um 08:00 UTC in Richtung der letzten 24 Stunden.'],
 ['Ausbruch','Schluss außerhalb des vorherigen 24-Stunden-Kanals, mit dem 72-Stunden-Trend.'],
 ['Rücklauf','Nach einem Rücklauf über den 12-Stunden-Mittelwert im Aufwärtstrend oder umgekehrt.'],
 ['Umkehr','Schluss mehr als zwei Standardabweichungen vom 24-Stunden-Mittel entfernt. Gegenbewegung handeln.'],
 ['Marktphasen','Bei klarer Richtung Ausbrüche handeln, in Seitwärtsphasen Umkehrsignale. Sonst aussetzen.'],
 ['Wochenkanal','Ausbruch aus dem 168-Stunden-Kanal mit dem übergeordneten Trend. Bis zu fünf Tage halten.']
]
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length
export function features(b,i=b.length-1){
 if(i<168)throw Error('Zu wenig Historie')
 const prev=b.slice(i-168,i),day=prev.slice(-24),c=b[i].close, p=b[i-1].close,cl=day.map(x=>x.close)
 const m=mean(cl),sd=Math.sqrt(mean(cl.map(x=>(x-m)**2)))
 const fast=mean(cl.slice(-12)),slow=mean(prev.slice(-72).map(x=>x.close)),dir=Math.sign(fast-slow)
 const atr=mean(b.slice(i-13,i+1).map((x,k)=>Math.max(x.high,b[i-14+k].close)-Math.min(x.low,b[i-14+k].close)))
 const path=cl.reduce((s,v,k)=>s+Math.abs(v-(cl[k+1]??c)),0)
 const efficiency=path?Math.abs(c-cl[0])/path:0
 const high=Math.max(...day.map(x=>x.high)),low=Math.min(...day.map(x=>x.low))
 const breakout=(hi,lo)=>dir>0&&c>hi?1:dir<0&&c<lo?-1:0
 const br=breakout(high,low),rev=c>m+2*sd?-1:c<m-2*sd?1:0
 const pull=dir>0&&p<=fast&&c>fast?1:dir<0&&p>=fast&&c<fast?-1:0
 const hour=new Date(b[i].time+H).getUTCHours()
 const regime=efficiency>=.35?'Trend':efficiency<=.2?'Seitwärts':'Übergang'
 const signals=[hour===8?(c>=cl[0]?1:-1):0,br,pull,rev,regime==='Trend'?br:regime==='Seitwärts'?rev:0,breakout(Math.max(...prev.map(x=>x.high)),Math.min(...prev.map(x=>x.low)))]
 return {atr,efficiency,regime,signals,high,low,dir,price:c,time:b[i].time+H}
}
export function plan(f,id,entry=f.price){
 const side=f.signals[id],swing=id===5
 if(!side||!(f.atr>0&&entry>0))return null
 const distance=f.atr*(swing?3:1.5)
 return {side,entry,stop:entry-side*distance,target:entry+side*distance*(swing?3:2),weight:Math.min(1,.005/(distance/entry+2*cost)),until:f.time+(swing?120:12)*H,time:f.time}
}
export function exitAt(pos,c){
 const d=pos.side
 if(d>0?c.low<=pos.stop:c.high>=pos.stop)return {price:d>0?Math.min(c.open,pos.stop):Math.max(c.open,pos.stop),reason:'Stopp'}
 if(d>0?c.high>=pos.target:c.low<=pos.target)return {price:pos.target,reason:'Ziel'}
 if(c.time+H>=pos.until)return {price:c.close,reason:'Zeit'}
}
export function pnl(p,price,at,fee=cost){
 const r=price/p.entry
 return p.weight*(p.side*(r-1)-fee*(1+r)-(p.side<0?.0001*Math.ceil((at-p.time)/(8*H)):0))
}
export function simulate(b,ff,id,start,end,fee=cost){
 let lastDay=-1,pos=null,equity=1,peak=1,dd=0,gross=0,loss=0,wins=0
 const trades=[],curve=[]
 for(let i=169;i<b.length;i++){
  const c=b[i],day=Math.floor(c.time/(24*H))
  if(c.time<start||c.time>=end)continue
  if(!pos&&day!==lastDay){
   pos=plan(ff[i-1],id,c.open)
   if(pos)lastDay=day
  }
  if(pos){
   const out=exitAt(pos,c)||(c.time+H===end?{price:c.close,reason:'Ende'}:null)
   const ret=pnl(pos,out?.price??c.close,c.time+H,fee)
   const mark=equity*(1+ret)
   peak=Math.max(peak,mark);dd=Math.max(dd,1-mark/peak)
   if(out){
    if(ret>0){wins++;gross+=ret}else loss-=ret
    equity=mark
    trades.push({...pos,exit:out.price,at:c.time+H,ret,reason:out.reason,equity})
    pos=null
   }
  }
  if((c.time+H)%(24*H)===0)curve.push([c.time+H,equity*(pos?1+pnl(pos,c.close,c.time+H,fee):1)])
 }
 return {id,n:trades.length,wins,ret:equity-1,dd,pf:loss?gross/loss:null,trades,curve}
}
