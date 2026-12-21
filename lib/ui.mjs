import {plot} from './plot.mjs'
import {features,models,plan,H} from './desk.mjs'
import {direction,forward} from './daily.mjs'
import study from './study.mjs'
const $=id=>document.getElementById(id),api=window.MarketAPI
const num=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d}):'–'
const pct=v=>(v>0?'+':'')+num(v*100)+' %',tone=v=>v<0?'neg':'pos',money=v=>num(v)+' USDT'
const when=(t,full=false)=>new Date(t).toLocaleString('de-AT',{timeZone:'Europe/Vienna',day:'2-digit',month:'2-digit',year:'2-digit',...(full?{hour:'2-digit',minute:'2-digit'}:{})})
const text=(id,t)=>$(id).textContent=t,html=(id,t)=>$(id).innerHTML=t
const row=(a,b)=>'<div class="row"><span>'+a+'</span><b>'+b+'</b></div>'
const stats=list=>'<div class="metrics">'+list.map(([name,value,c])=>'<div><small>'+name+'</small><b class="'+(c||'')+'">'+value+'</b></div>').join('')+'</div>'
const table=(heads,lines)=>'<table><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+lines.join('')+'</tbody></table>'
const sideName=s=>s===1?'Long':s===-1?'Short':'Abwarten',D=24*H
const all=[...models,['Tagestrend L/S','Long bei Ø20 über Ø50 und Kurs über Ø200. Short im umgekehrten Fall, sonst Cash. Nur bei Wechsel handeln.'],['Tagestrend Spot','Identische Long-Regel. Bei fehlendem Long-Trend bleibt das Kapital in Cash.']]
let interval='1h',bars=false,cache={},selected=6,account,priceTime=0,quote,gen=0
function navigate(){
 const page=['markt','analyse','depot','bot'].find(x=>'#'+x===location.hash)||'markt'
 document.querySelectorAll('main>section').forEach(e=>e.hidden=e.id!==page)
 document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+page))
 window.scrollTo(0,0);draw();results()
}
function draw(){
 const data=cache[interval]
 if(!data){text('plot','Kursdaten werden geladen …');text('chartNote','');return}
 const slice=data.slice(-($('plot').clientWidth<510?44:90))
 plot($('plot'),slice,bars,interval)
 text('chartNote',slice.length+' × '+interval+' · Volumen in BTC')
}
function results(){
 if($('analyse').hidden)return
 const p=study[$('period').value]
 if(!p.rows.some(v=>v.id===selected))selected=6
 const r=p.rows.find(v=>v.id===selected)
 $('details').hidden=!r.trades
 if(r.trades){
  const best=Math.max(...r.trades.map(t=>t.ret))
  html('details','<h2>Simulierte Abschlüsse</h2><p>Ohne den besten Trade läge das Ergebnis bei '+pct((1+r.ret)/(1+best)-1)+'. Der letzte Trade wird spätestens zum Ende des Zeitraums abgerechnet. Zeitangaben in UTC.</p><div class="scroll">'+table(['Start','Richtung','Einstieg','Ende','Ausstieg','Beitrag'],r.trades.slice().reverse().map(t=>'<tr><td>'+new Date(t.time).toISOString().slice(0,10)+'</td><td>'+sideName(t.side)+'</td><td>'+num(t.open)+'</td><td>'+new Date(t.at).toISOString().slice(0,10)+'</td><td>'+num(t.exit)+'</td><td class="'+tone(t.ret)+'">'+pct(t.ret)+'</td></tr>'))+'</div>')
 }
 html('result','<div class="split"><h2>'+all[selected][0]+'</h2><span class="tag">Modell · '+num(p.fee*100)+' % pro Seite</span></div><p>'+all[selected][1]+'</p>'+stats([['Rendite',pct(r.ret),tone(r.ret)],['Max. Rückgang',num(r.dd*100)+' %'],['Abschlüsse',r.n],['Endwert (USDT)',num((1+r.ret)*1000)]])+'<div id="equity" tabindex="0"></div><div class="split caption"><span>Depot in USDT · Wochenwerte</span><span>'+(p.hold==null?'Früher Kontrollzeitraum':'BTC halten (100 %) '+pct(p.hold))+'</span></div>')
 plot($('equity'),r.curve.map(([time,v])=>({time,close:v*1000})),false,'study')
 html('ranking',table(['Strategie','Rendite','Max. Rückgang','Trades','Treffer','Profitfaktor'],p.rows.slice().sort((a,b)=>b.ret-a.ret).map(s=>'<tr class="'+(s.id===selected?'selected':'')+'"><td><button data-id="'+s.id+'">'+all[s.id][0]+'</button></td><td class="'+tone(s.ret)+'">'+pct(s.ret)+'</td><td>'+num(s.dd*100)+' %</td><td>'+s.n+'</td><td>'+num(100*s.wins/s.n,1)+' %</td><td>'+num(s.pf)+'</td></tr>')))
}
$('ranking').onclick=e=>{if(e.target.dataset.id!=null){selected=+e.target.dataset.id;results();$('result').scrollIntoView({block:'start'})}}
$('period').onchange=results
function renderDaily(){
 const d=cache['1d']
 if(!d){text('verdict','Daten fehlen');text('why','Keine aktuelle Tageskerze verfügbar.');text('rules','');text('plan','');paper();return}
 const closes=d.slice(0,-1).map(c=>c.close),f=direction(closes),previous=direction(closes.slice(0,-1))
 text('verdict',sideName(f.side)+(f.side===0?'':previous.side===f.side?' halten':' · neu'))
 text('why',f.side===0?'Die beiden Trendfilter widersprechen sich. Das Modell bleibt in Cash.':(f.side===1?'Aufwärtstrend':'Abwärtstrend')+' im Modell. Neuberechnung nach dem nächsten Tagesschluss.')
 html('rules',row('Schlusskurs',num(f.c))+row('Ø 20 / 50 Tage',num(f.a,0)+' / '+num(f.b,0))+row('Ø 200 Tage',num(f.m,0)))
 text('plan','50 % Modellanteil bei Signal · kein fixer Stopp. Nächste Prüfung '+when(d.at(-1).time+D,true)+' Uhr (Wien).')
 paper()
}
function renderHour(){
 const h=cache['1h']
 if(!h){text('intraday','Keine aktuellen Stundenkerzen.');return}
 const f=features(h.slice(0,-1)),p=plan(f,4)
 html('intraday',row('Marktphase',f.regime+' · '+num(f.efficiency*100,0)+' % Effizienz')+row('24h-Kanal vor Signal',num(f.low,0)+' – '+num(f.high,0))+row('Regelsignal',sideName(p?.side))+(p?row('Referenz / Stopp / Ziel', [p.entry,p.stop,p.target].map(v=>num(v)).join(' / ')):'')+'<p>Experimentelle Phasenregel · '+pct(study.test.rows[4].ret)+' im Test. Nur Analyse, ohne Positionsprüfung. Kein automatischer Einstieg.</p><a href="#analyse">Alle acht Modelle vergleichen →</a>')
}
function ticker(){
 const h=cache['1h']
 if(!h){for(const id of ['price','high','low','change','stamp'])text(id,'–');return}
 const last=h.at(-1),v=quote?.price??last.close,delta=quote?.change??(v/h.at(-25).close-1)
 html('price',num(v)+'<small>USDT</small>')
 text('change',pct(delta));$('change').className=tone(delta)
 text('high',num(quote?.high??Math.max(...h.slice(-24).map(x=>x.high))))
 text('low',num(quote?.low??Math.min(...h.slice(-24).map(x=>x.low))))
 text('stamp',(quote?'Live':'Stundenbasis')+' · '+new Date(quote?.time??priceTime).toLocaleTimeString('de-AT',{timeZone:'Europe/Vienna'})+' Wien')
}
function tiles(){
 const h=cache['1h'],d=cache.deriv,g=cache.greed
 const data=[
 ['Stundentrend',h?(features(h.slice(0,-1)).dir>0?'Steigend':'Fallend'):'–','Ø 12 vs. 72 Stunden'],
 ['Funding',d?num(d.fundingRate*100,4)+' %':'–',d?.source?.startsWith('OKX')?'OKX · letzter Satz':'Binance · letzter Satz'],
 ['Long-Anteil',d?num(100*d.longShortRatio/(1+d.longShortRatio),1)+' %':'–',d?.source?.startsWith('OKX')?'OKX · BTC-Konten':'Binance · BTC-Konten'],
 ['Fear & Greed',g?g[0]+' / 100':'–',g?'Alternative.me · '+(g[0]<25?'Extreme Angst':g[0]<45?'Angst':g[0]<=55?'Neutral':g[0]<75?'Gier':'Extreme Gier'):'Nicht verfügbar']]
 html('tiles',data.map(([label,val,note],i)=>{
  let shape=''
  if(i===0&&h){
   const a=h.slice(-25,-1).map(x=>x.close),l=Math.min(...a),r=Math.max(...a)-l||1
   shape='<svg viewBox="0 0 76 38"><polyline points="'+a.map((v,j)=>j*3.25+','+(35-32*(v-l)/r)).join(' ')+'" fill="none" stroke="#7053e5" stroke-width="2"/></svg>'
  }else if(i>1&&(i===2?d:g)){
   const v=i===2?d.longShortRatio/(1+d.longShortRatio):g[0]/100
   shape='<svg viewBox="0 0 76 38"><path d="M6 34a32 32 0 0 1 64 0" fill="none" stroke="#ececf5" stroke-width="7"/><path d="M6 34a32 32 0 0 1 64 0" fill="none" stroke="'+(i===2?'#00987a':'#ed9826')+'" stroke-width="7" stroke-dasharray="'+v*100+' 110"/></svg>'
  }
  return '<article><small>'+label+'</small><b>'+val+'</b><small>'+(val==='–'?'Nicht verfügbar':note)+'</small>'+shape+'</article>'
 }).join(''))
}
const key='bitcoin-desk-paper-1'
function paper(){
 account=null
 const d=cache['1d']
 try{
  const {start,stop}=JSON.parse(localStorage.getItem(key)||'{}')
  const live=forward(d.map(c=>[c.time,c.open,c.close]),Date.UTC(2026,11,22),Infinity,Date.now())
  html('publicTest',row('Laufender Vergleich ab 22.12.2026',money(live.value))+'<small>Festes Startdatum · Tagestrend L/S · '+live.trades.length+' Abschlüsse · '+(live.pos?sideName(live.pos.side):'Cash')+'</small>')
  if(!d)throw Error('Demodepot pausiert, bis Tageskurse verfügbar sind.')
  account=forward(d.map(c=>[c.time,c.open,c.close]),start,stop??Infinity,Date.now())
  const {value,dd,trades,pos}=account
  const label=!start?'Bereit':stop&&Date.now()>=stop?'Beendet':Date.now()<start?'Vorgemerkt':pos?sideName(pos.side):'Cash'
  html('mini',row('Kontostand',money(value))+row('Status',label)+'<p>Tagestrend · persönlicher Test</p>')
  html('account','<div class="split"><h2>Tagestrend Long/Short</h2><span class="tag">'+label+'</span></div>'+stats([['Wert (USDT)',num(value)],['Rendite',pct(value/1000-1),tone(value-1000)],['Max. Rückgang',num(dd*100)+' %'],['Abschlüsse',trades.length]])+(pos?row('Offene Position',sideName(pos.side)+' ab '+money(pos.open)):''))
  $('start').hidden=!!start;$('stop').hidden=!start||!!stop
  $('export').disabled=!trades.length
  text('paperNote',start?'Beginn '+when(start,true)+' Wien'+(stop?' · Ende '+when(stop,true):' · inklusive Modellkosten'):'Jede Position nutzt 50 % des Kapitals. Kein Hebel, kein automatischer Echtgeldhandel.')
  html('journal',trades.length?table(['Start','Richtung','Einstieg','Ende','Ausstieg','Netto USDT'],trades.slice().reverse().map(t=>'<tr><td>'+when(t.time)+'</td><td>'+sideName(t.side)+'</td><td>'+num(t.open)+'</td><td>'+when(t.at)+'</td><td>'+num(t.exit)+'</td><td class="'+tone(t.net)+'">'+num(t.net)+'</td></tr>')):'<p>Noch keine abgeschlossenen Trades.</p>')
 }catch(e){text('mini',e.message);text('account',e.message);text('publicTest','');text('journal','');$('start').hidden=$('stop').hidden=true;$('export').disabled=true}
}
for(const id of ['start','stop'])$(id).onclick=()=>{
 try{
 const saved=JSON.parse(localStorage.getItem(key)||'{}')
 if(id==='stop'&&!confirm('Test zur nächsten UTC-Mitternacht beenden? Das Journal bleibt erhalten.'))return
 if(!saved[id])localStorage.setItem(key,JSON.stringify({...saved,[id]:Math.floor(Date.now()/D)*D+D}))
 paper()
 }catch{text('paperNote','Lokaler Speicher ist nicht verfügbar.')}
}
$('export').onclick=()=>{
 if(!account)return
 const content=['Start UTC;Richtung;Einstieg;Ende UTC;Ausstieg;Netto USDT',...account.trades.map(t=>[new Date(t.time).toISOString(),sideName(t.side),t.open,new Date(t.at).toISOString(),t.exit,t.net.toFixed(4)].join(';'))].join('\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:'text/csv'}));a.download='Bitcoin-Desk.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
async function candles(v){
 const data=await api.get('bot/candles','interval='+v)
 const span={'5m':300000,'15m':900000,'1h':H,'1d':D}[v]
 if(data.candles.length<202||data.candles.at(-1).time!==Math.floor(Date.now()/span)*span)throw Error('Veraltete Daten')
 return data.candles
}
function health(){
 const missing=['1h','1d',interval].filter(v=>!cache[v])
 text('status',missing.length?'Daten fehlen':quote?'Live':'Kursabruf')
 $('status').className=missing.length?'':'ok'
 $('alert').hidden=!missing.length
 text('alert','Kerzen fehlen oder sind veraltet ('+[...new Set(missing)].join(', ')+'). Erneute Prüfung in einer Minute.')
}
async function refresh(){
 const ticket=++gen
 $('reload').disabled=true
 const fetchSet=async v=>{
  let d
  try{d=await candles(v)}catch{d=null}
  if(ticket!==gen)return
  cache[v]=d
  if(v==='1h'){priceTime=Date.now();ticker();renderHour()}
  if(v==='1d')renderDaily()
  if(interval===v){draw();if(!d)text('plot','Chart aktuell nicht verfügbar.')}
  health();tiles()
 }
 await Promise.all([...new Set(['1h','1d',interval])].map(fetchSet))
 if(ticket!==gen)return
 $('reload').disabled=false
}
async function extras(){
 const get=async (route,query)=>{try{return await api.get(route,query)}catch{return null}}
 const [d,g,s,news]=await Promise.all([get('binance/derivatives'),fetch('https://api.alternative.me/fng/?limit=1',{signal:AbortSignal.timeout(7000)}).then(r=>r.json()).catch(()=>null),get('bot/signal'),get('market/overview','feed=news')])
 cache.deriv=d&&Math.abs(Date.now()-d.fundingTimestamp)<12*H&&Math.abs(Date.now()-d.longShortTimestamp)<3*H?d:null
 const v=g?.data?.[0]
 cache.greed=v&&Math.abs(Date.now()-v.timestamp*1000)<36*H&&Number(v.value)>=0&&Number(v.value)<=100?[Number(v.value)]:null
 tiles()
 text('legacy',s&&Math.floor(Date.now()/H)*H-H===Date.parse(s.lastCandleTime)?'EMA 15/300/800 · '+s.signalLabel:'EMA-Status nicht aktuell')
 const fresh=news?.items?.filter(x=>Math.abs(Date.now()-Date.parse(x.publishedAt))<D)||[]
 text('news',fresh.length?'':'Keine aktuellen Nachrichten verfügbar. Das Eventrisiko ist offen.')
 for(const item of fresh.slice(0,6)){
  const div=document.createElement('div'),label=document.createElement('small');div.className='row'
  div.textContent=item.title;label.textContent='CoinDesk · '+when(item.publishedAt,true);div.append(label);$('news').append(div)
 }
}
function connect(){
 let ws
 try{ws=new WebSocket('wss://stream.binance.com:9443/ws/btcusdt@ticker')}catch{return}
 ws.onmessage=e=>{
  const q=JSON.parse(e.data)
  if(!(+q.c>0&&+q.h>=+q.c&&+q.l<=+q.c&&Math.abs(Date.now()-q.E)<20000))return
  quote={price:+q.c,high:+q.h,low:+q.l,change:+q.P/100,time:+q.E}
  ticker();health()
  const a=cache[interval]?.at(-1)
  if(a&&q.E>=a.time&&q.E<=a.closeTime){a.close=+q.c;a.high=Math.max(a.high,a.close);a.low=Math.min(a.low,a.close);if(!$('plot').matches(':hover,:focus'))draw()}
 }
 ws.onclose=()=>{quote=null;ticker();health();setTimeout(connect,15000)}
}
for(const id of ['interval','style'])$(id).onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 for(const x of $(id).children)x.classList.toggle('on',x===b)
 if(id==='interval'){interval=b.dataset.v;delete cache[interval];refresh()}else bars=b.dataset.v==='bars'
 draw()
}
$('reload').onclick=()=>{refresh();extras()}
const events=[['US-Arbeitsmarkt','2027-01-08T13:30Z'],['US-Verbraucherpreise','2027-01-13T13:30Z'],['Fed-Zinsentscheid (vorläufig)','2027-01-27T19:00Z']].filter(x=>Date.parse(x[1])>=Date.now())
html('events',events.map(([n,t])=>row(n,when(t,true))).join('')+'<p>Auswahl bis Jänner 2027 · Wiener Zeit. Weitere Termine bei <a href="https://www.bls.gov/schedule/">BLS</a> und <a href="https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm">Fed</a> prüfen.</p>')
window.onhashchange=navigate
window.onresize=()=>{draw();results()}
navigate();refresh();extras();connect()
setInterval(()=>{if(!document.hidden)refresh()},60000)
setInterval(()=>{if(!document.hidden)extras()},300000)
setInterval(()=>{
 if(quote&&Date.now()-quote.time>20000){quote=null;ticker();health()}
 if(cache[interval]?.at(-1)?.closeTime<Date.now()&&cache['1h']?.at(-1)?.closeTime>=Date.now()){delete cache[interval];draw();refresh()}
 if(cache['1h']?.at(-1)?.closeTime<Date.now()){
  cache={};quote=null;ticker();renderHour();renderDaily();health();draw();refresh()
 }
},5000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden){refresh();extras()}})
