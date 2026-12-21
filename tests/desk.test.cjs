const test=require('node:test')
const assert=require('node:assert/strict')
const D=86400000
test('daily signals require history and decline shorts for spot',async()=>{
 const {direction}=await import('../lib/daily.mjs')
 assert.throws(()=>direction([100]))
 const up=Array.from({length:200},(_,i)=>200+i)
 assert.equal(direction(up).side,1)
 assert.equal(direction(up.reverse()).side,-1)
 assert.equal(direction(up,false).side,0)
 assert.equal(direction(up.fill(100)).side,0)
})
test('entry uses preceding closes only and pays both sides',async()=>{
 const {dailyStudy}=await import('../lib/daily.mjs')
 const rows=Array.from({length:201},(_,i)=>[i*D,i+100,i+100])
 rows[200]=[200*D,300,150]
 const r=dailyStudy(rows,200*D,201*D)
 assert.equal(r.n,1);assert.equal(r.trades[0].side,1)
 assert.ok(Math.abs(r.ret-.5*(-.5-.0013*1.5))<1e-10)
})
test('forward replay and independent batch calculation agree',async()=>{
 const {dailyStudy,forward}=await import('../lib/daily.mjs')
 const rows=Array.from({length:400},(_,i)=>[i*D,100+20*Math.sin(i/24),100+20*Math.sin((i+1)/24)])
 const r=dailyStudy(rows,200*D,399*D)
 const f=forward(rows,200*D,399*D,399*D+1)
 assert.ok(r.n>2)
 assert.equal(r.n,f.trades.length)
 assert.ok(Math.abs(f.value/1000-1-r.ret)<1e-9)
 assert.equal(forward(rows,400*D,Infinity,399*D).pos,null)
 assert.throws(()=>forward(rows,190*D,Infinity,399*D))
})
test('ambiguous bars stop first and gaps fill at worse open',async()=>{
 const {exitAt}=await import('../lib/desk.mjs')
 const p={stop:90,target:120,side:1}
 assert.equal(exitAt(p,{open:100,low:80,high:130}).price,90)
 assert.equal(exitAt(p,{open:83,low:80,high:130}).price,83)
 assert.equal(exitAt({stop:110,target:90,side:-1},{open:120,low:80,high:130}).price,120)
})
test('changing next candle cannot rewrite features',async()=>{
 const {features,H}=await import('../lib/desk.mjs')
 const b=Array.from({length:190},(_,i)=>({time:i*H,high:i+12,low:i+9,open:i+10,close:i+11}))
 const f=features(b,188)
 b[189].close=100000
 assert.deepEqual(features(b,188),f)
})
test('reported daily returns reconcile with all simulated legs',async()=>{
 const {default:s}=await import('../lib/study.mjs')
 assert.equal(s.test.rows.length,8)
 for(const p of [s.test,s.train,s.y25,s.y26,s.prior,s.stress]){
  for(const r of p.rows.filter(r=>r.trades)){
   assert.equal(r.trades.length,r.n)
   assert.ok(Math.abs(r.trades.reduce((a,t)=>a*(1+t.ret),1)-1-r.ret)<1e-9)
  }
 }
})
test('daily Telegram includes model with closed candles only',async()=>{
 const bot=require('../telegram-bot/bot.js')
 const start=Math.floor(Date.now()/D)*D-201*D
 bot.state.candles1d=Array.from({length:201},(_,i)=>({time:start+i*D,close:i+100}))
 assert.match(await bot.formatDailyUpdate(),/LONG · unverändert/)
 bot.state.candles1d.pop()
 assert.match(await bot.formatDailyUpdate(),/Tagesmodell: nicht verfügbar/)
})
