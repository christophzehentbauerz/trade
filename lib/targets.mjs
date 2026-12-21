// Fixed source snapshots. A failed refresh never changes the reference date.
export const snapshot='2026-12-21'
export const products=[
 ['DE000BE5M3U7','2027-03-19',31,.152,.142,'10:03','2027-03-30'],
 ['DE000BE5DTU3','2027-06-17',32,.250,.240,'09:55'],
 ['DE000BE5DTY5','2027-12-17',34,.400,.390,'09:13'],
 ['DE000BE5DTV1','2028-06-16',34,.570,.560,'10:01']
].map(([isin,date,strike,ask,bid,stamp,payment])=>({isin,date,strike,ask,bid,stamp:snapshot+' '+stamp,payment,ratio:.1}))
export const events=[['03-31',.06],['06-30',.13],['09-30',.19],['12-31',.26]].map(([date,ask])=>({date:'2027-'+date,ask}))
export const link=id=>'https://markets.vontobel.com/de-de/produkte/hebel/optionsscheine/'+id
export const pm='https://polymarket.com/event/when-will-bitcoin-hit-100k'
export const base={budget:100,fee:6,goal:1000,btc:100000,fx:1.0704,coins:22.63/40000}
export function calc(p,a=base){
 const {budget,fee,goal,btc,fx,coins}=a
 if(![budget,fee,goal,btc,fx,coins,p.ask,p.strike,p.ratio].every(Number.isFinite)||fee<0||goal<0||btc<0||Math.min(budget,fx,coins,p.ask,p.strike,p.ratio)<=0)throw Error('Eingaben prüfen')
 const count=Math.floor(((budget-fee)+1e-10)/p.ask)
 if(count<1)return null
 const spent=count*p.ask+fee
 const years=(Date.parse(p.date)-Date.parse('2026-12-18'))/31557600000
 const factor=coins*Math.pow(1-.0025,years)
 const value=x=>Math.max(0,x*factor-p.strike)*p.ratio*count/fx
 const threshold=profit=>(p.strike+(spent+profit)*fx/(p.ratio*count))/factor
 const gain=value(btc)-spent
 return {count,spent,factor,value,gain,net:x=>value(x)-spent,zero:p.strike/factor,even:threshold(0),need:threshold(goal),meets:gain>=goal}
}
export function bet(budget,price,fee=0){
 if(!(price>0&&price<1&&budget>fee&&fee>=0))return null
 const payout=(budget-fee)/price
 return {payout,win:payout-budget,loss:-budget,required:budget/payout}
}
