// Rebuild: node scripts/study.mjs (or pass --local for saved dataN.json blocks)
import {readFileSync,writeFileSync} from 'node:fs'
import {start,end,block,H} from '../lib/history.mjs'
import {features,models,simulate,cost} from '../lib/desk.mjs'
const b=[]
for(let n=0;n<8;n++){
 const data=process.argv.includes('--local')?JSON.parse(readFileSync('data'+n+'.json')):await block(n)
 if(data.from!==start+b.length*H)throw Error('Missing block')
 for(const [open,high,low,close] of data.rows){
  if(![open,high,low,close].every(Number.isFinite)||low<=0||low>Math.min(open,close)||high<Math.max(open,close))throw Error('Malformed row')
  b.push({time:start+b.length*H,open,high,low,close})
 }
}
if(b.length*H!==end-start)throw Error('Invalid period')
const ff=b.map((_,i)=>i>=168?features(b,i):null)
const first=Date.UTC(2023,5,1), split=Date.UTC(2025,0,1), year=Date.UTC(2026,0,1)
function period(a,z,fee=cost){
 const rows=models.map((_,id)=>{
  const {curve,trades,...s}=simulate(b,ff,id,a,z,fee)
  return {...s,curve:curve.filter((_,i)=>i%7===0||i===curve.length-1).map(([t,v])=>[t,+v.toFixed(5)])}
 })
 const hold=b[(z-start)/H-1].close/b[(a-start)/H].open*(1-fee)/(1+fee)-1
 console.log(new Date(a).toISOString().slice(0,10),fee,'hold',hold,rows.map(r=>[r.id,r.n,r.wins,...[r.ret,r.dd,r.pf].map(v=>v?.toFixed(4))]))
 return {a,z,fee,rows,hold}
}
const train=period(first,split)
const winner=train.rows.slice().sort((a,b)=>(b.ret-b.dd)-(a.ret-a.dd))[0].id
console.log('Frozen selection:',winner)
const test=period(split,end),y25=period(split,year),y26=period(year,end),stress=period(split,end,.0043)
const qualified=[train,test,y25,y26,stress].every(x=>x.rows[winner].ret>0)&&test.rows[winner].n>=100&&test.rows[winner].pf>=1.2
const report={winner,qualified,train,test,y25,y26,stress}
import {dailyStudy} from '../lib/daily.mjs'
import {days} from '../lib/history.mjs'
const {rows}=process.argv.includes('--local')?JSON.parse(readFileSync('daily.json')):await days()
if(rows.length!==(end-Date.UTC(2019,0,1))/(24*H)||rows.some(([t,o,c],i)=>t!==Date.UTC(2019,0,1)+i*24*H||!(o>0&&c>0)))throw Error('Bad days')
for(const [time,o,c] of rows.filter(r=>r[0]>=start)){
 const i=(time-start)/H
 if(Math.abs(b[i].open-o)>.1||Math.abs(b[i+23].close-c)>.1)throw Error('Data mismatch '+time)
}
for(const [key,p] of Object.entries({train,test,y25,y26,stress,prior:{a:Date.UTC(2020,0,1),z:Date.UTC(2023,4,1),fee:cost,rows:[]}})){
 for(const short of [true,false]){
  const r=dailyStudy(rows,p.a,p.z,short,p.fee)
  console.log(key,r.id,r.n,r.ret.toFixed(4),r.dd.toFixed(4),r.pf?.toFixed(2))
  p.rows.push(r)
 }
 report[key]=p
}
writeFileSync('lib/study.mjs','export default '+JSON.stringify(report)+'\n')
