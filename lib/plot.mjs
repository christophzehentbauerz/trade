const fmt=n=>n.toLocaleString('de-AT',{maximumFractionDigits:2})
const date=(t,long=false)=>new Date(t).toLocaleString('de-AT',{timeZone:'Europe/Vienna',day:'2-digit',month:'2-digit',...(long?{year:'2-digit',hour:'2-digit',minute:'2-digit'}:{})})
export function plot(el,data,bars=false,interval='1h'){
 if(!data?.length||!el.clientWidth)return
 const w=el.clientWidth,h=el.clientHeight,r=w-72,top=18,bottom=h-32,n=data.length
 const max=Math.max(...data.map(x=>bars?x.high:x.close)),min=Math.min(...data.map(x=>bars?x.low:x.close))
 const extra=(max-min)*.09||1,hi=max+extra,lo=min-extra
 const X=i=>(i+.5)*r/n,Y=v=>top+(hi-v)*(bottom-top)/(hi-lo)
 const color='#7053e5',id=el.id+'fade'
 let s='<svg role="img" aria-label="Kursverlauf" viewBox="0 0 '+w+' '+h+'"><defs><linearGradient id="'+id+'" x2="0" y2="1"><stop stop-color="#886aff" stop-opacity=".28"/><stop offset="1" stop-color="#886aff" stop-opacity=".01"/></linearGradient></defs>'
 const line=(x,y,a,b,c='#e6e8f1',width=1)=>'<path d="M'+x+' '+y+' L'+a+' '+b+'" stroke="'+c+'" stroke-width="'+width+'"/>'
 const label=(x,y,t,align='start')=>'<text x="'+x+'" y="'+y+'" font-size="10.5" text-anchor="'+align+'" fill="#727a91">'+t+'</text>'
 for(let j=0;j<=4;j++){
  const v=hi-j*(hi-lo)/4
  s+=line(0,Y(v),r,Y(v))+label(w-2,Y(v)+4,fmt(Math.round(v)),'end')
 }
 const steps=w<520?3:5
 for(let j=0;j<=steps;j++){
  const i=Math.round((n-1)*j/steps),t=data[i].time
  const txt=interval==='study'?new Date(t).toLocaleString('de-AT',{month:'2-digit',year:'2-digit'}):interval==='1d'||interval==='1h'?date(t)+(interval==='1h'&&w>540?' '+new Date(t).toLocaleTimeString('de-AT',{timeZone:'Europe/Vienna',hour:'2-digit'})+'h':''):new Date(t).toLocaleTimeString('de-AT',{timeZone:'Europe/Vienna',hour:'2-digit',minute:'2-digit'})
  s+=label(X(i),h-9,txt,j===0?'start':j===steps?'end':'middle')
 }
 const vmax=Math.max(...data.map(x=>x.volume||0))
 if(vmax>0)data.forEach((v,i)=>{s+=line(X(i),bottom,X(i),bottom-(v.volume/vmax)*34,'#dfe1f2',r/n*.65)})
 if(bars)data.forEach((v,i)=>{
  const c=v.close>=v.open?'#00987a':'#e05469'
  s+=line(X(i),Y(v.low),X(i),Y(v.high),c)+line(X(i),Y(v.open),X(i),Y(v.close)+(v.open===v.close?1:0),c,Math.max(1,r/n*.66))
 })
 else{
  const path=data.map((v,i)=>(i?'L':'M')+X(i)+' '+Y(v.close)).join(' ')
  s+='<path d="'+path+' L'+X(n-1)+' '+bottom+' L'+X(0)+' '+bottom+'Z" fill="url(#'+id+')"/><path d="'+path+'" stroke="'+color+'" stroke-linejoin="round" fill="none" stroke-width="2.4"/>'
  for(const a of [9,4])s+='<circle cx="'+X(n-1)+'" cy="'+Y(data.at(-1).close)+'" r="'+a+'" fill="'+color+'" opacity="'+(a===4?1:.15)+'"/>'
 }
 el.innerHTML=s+'<g visibility="hidden"></g></svg><div class="hint" hidden></div>'
 const g=el.querySelector('g'),tip=el.querySelector('.hint')
 let index=n-1
 function show(i){
  index=Math.max(0,Math.min(i,n-1));const v=data[index]
  g.setAttribute('visibility','visible');g.innerHTML=line(X(index),top,X(index),bottom,'#9095ac')
  tip.hidden=false;tip.innerHTML=date(v.time,true)+'<br><b>'+fmt(v.close)+' USDT</b>'+(bars?'<br>O '+fmt(v.open)+' · H '+fmt(v.high)+'<br>T '+fmt(v.low):'')
  tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,X(index)+(X(index)>w/2?-tip.offsetWidth-8:8)))+'px'
 }
 el.onpointermove=e=>show(Math.floor((e.clientX-el.getBoundingClientRect().left)*n/r))
 el.onpointerleave=el.onblur=()=>{g.setAttribute('visibility','hidden');tip.hidden=true}
 el.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();show(index+(e.key==='ArrowLeft'?-1:1))}}
}
