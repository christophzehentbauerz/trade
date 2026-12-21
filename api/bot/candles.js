import {fetchCandles} from '../../lib/market-data.mjs'
export default async function handler(req,res) {
  if(req.method!=='GET')return res.status(405).json({error:'method_not_allowed'})
  try{
    const interval=req.query?.interval||'1h'
    if(!['5m','15m','1h','1d'].includes(interval))return res.status(400).json({error:'interval'})
    const candles=await fetchCandles(interval,['1h','1d'].includes(interval)?1000:500)
    res.setHeader('Cache-Control','s-maxage=15')
    return res.status(200).json({candles})
  }catch(e){return res.status(502).json({error:'candles_unavailable',message:e.message})}
}
