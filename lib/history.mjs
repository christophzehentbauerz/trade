import {fetchJson} from './market-data.mjs'
export const H=3600000, start=Date.UTC(2023,4,1), end=Date.UTC(2026,11,21), size=4000
export async function block(n) {
  const from=start+n*size*H, to=Math.min(end,from+size*H)
  if(!Number.isInteger(n)||from<start||from>=end) throw Error('Invalid period')
  const rows=[]
  for(let t=from;t<to;t+=1000*H){
    const limit=Math.min(1000,(to-t)/H)
    const page=await fetchJson('https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1h&startTime='+t+'&limit='+limit,{timeout:8000})
    if(page.length!==limit) throw Error('Incomplete period')
    for(const c of page){
      const [time,o,h,l,x]=c.slice(0,5).map(Number)
      if(time!==from+rows.length*H||![o,h,l,x].every(Number.isFinite)||l<=0||l>Math.min(o,x)||h<Math.max(o,x)) throw Error('Invalid candle '+time)
      rows.push([o,h,l,x])
    }
  }
  return {from,rows}
}

export async function days(){
 const rows=[]
 for(let t=Date.UTC(2019,0,1);t<end;t+=1000*24*H){
  const limit=Math.min(1000,(end-t)/(24*H))
  const page=await fetchJson('https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1d&startTime='+t+'&limit='+limit,{timeout:8000})
  if(page.length!==limit)throw Error('Missing daily candles')
  for(const [i,c] of page.entries()){
   if(+c[0]!==t+i*24*H||!(+c[1]>0&&+c[4]>0))throw Error('Invalid daily candle')
   rows.push([+c[0],+c[1],+c[4]])
  }
 }
 return {rows}
}
