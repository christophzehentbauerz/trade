const D=86400000
export function direction(closes,short=true){
 if(closes.length<200)throw Error('200 Tagesschlüsse fehlen')
 const avg=n=>closes.slice(-n).reduce((a,b)=>a+b)/n
 const a=avg(20), b=avg(50), m=avg(200), c=closes.at(-1)
 return {a,b,m,c,side:a>b&&c>m?1:short&&a<b&&c<m?-1:0}
}
export function dailyStudy(rows,from,to,short=true,cost=.0013){
 let equity=1,peak=1,dd=0,position=null,wins=0,gross=0,loss=0
 const trades=[],curve=[]
 for(let i=200;i<rows.length;i++){
  const [time,open,close]=rows[i]
  if(time<from||time>=to)continue
  const side=direction(rows.slice(i-200,i).map(r=>r[2]),short).side
  function mark(price,t){
   const ratio=price/position.open
   return .5*(position.side*(ratio-1)-cost*(1+ratio)-(position.side<0?.0003*(t-position.time)/D:0))
  }
  function finish(price,t){
   const ret=mark(price,t)
   if(ret>0){wins++;gross+=ret}else loss-=ret
   equity*=1+ret
   trades.push({...position,exit:price,at:t,ret})
   position=null
  }
  if(position&&side!==position.side)finish(open,time)
  if(side&&!position)position={open,time,side}
  if(position&&time+D===to)finish(close,to)
  const value=equity*(1+(position?mark(close,time+D):0))
  peak=Math.max(peak,value);dd=Math.max(dd,1-value/peak)
  curve.push([time+D,value])
 }
 return {trades,id:short?6:7,n:trades.length,wins,ret:equity-1,dd,pf:loss?gross/loss:null,curve:curve.filter((_,i)=>i%7===0||i===curve.length-1).map(([t,v])=>[t,+v.toFixed(5)])}
}

// A browser-local forward test starts only at the next UTC open after activation.
export function forward(rows,start,stop,now){
 if(!start||start>now)return {value:1000,dd:0,trades:[],pos:null}
 if(rows.length<201||rows[200][0]>start||rows.at(-1)[0]!==Math.floor(now/D)*D)throw Error('Keine lückenlose Depotberechnung möglich.')
 let balance=1000,peak=1000,dd=0,pos=null,value=balance
 const trades=[]
 for(let i=200;i<rows.length;i++){
  const [time,open,close]=rows[i]
  if(time<start)continue
  if(rows[i-1][0]!==time-D)throw Error('Kurshistorie unvollständig')
  const side=time>=stop?0:direction(rows.slice(i-200,i).map(r=>r[2])).side
  function profit(price,at){
   const ratio=price/pos.open
   return pos.amount*(pos.side*(ratio-1)-.0013*(1+ratio)-(pos.side<0?.0003*(at-pos.time)/D:0))
  }
  if(pos&&side!==pos.side){
   const net=profit(open,time);balance+=net;trades.push({...pos,at:time,exit:open,net});pos=null
  }
  if(side&&!pos)pos={time,open,side,amount:balance*.5}
  value=balance+(pos?profit(close,Math.min(now,time+D)):0)
  peak=Math.max(peak,value);dd=Math.max(dd,1-value/peak)
 }
 return {value,dd,trades,pos}
}
