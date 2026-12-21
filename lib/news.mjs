// Fixed public RSS source. Return plain text only, never provider markup.
export async function btcNews() {
    const res = await fetch('https://www.coindesk.com/arc/outboundfeeds/rss/', {signal:AbortSignal.timeout(6000)});
    if (!res.ok) throw new Error('News unavailable');
    const xml = await res.text();
    const rows = [];
    for (const [,item] of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
        const title = item.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&amp;/g,'&').replace(/[<>"']/g,'').trim();
        const ts = Date.parse(item.match(/<pubDate>(.*?)<\/pubDate>/i)?.[1]);
        if (title && ts <= Date.now() && ts > Date.now()-86400000) rows.push({title:title.slice(0,240),source:'CoinDesk',publishedAt:new Date(ts).toISOString(),url:''});
    }
    if (!rows.length) throw new Error('No current headlines');
    return rows.sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)).slice(0,12);
}
