(() => {
    const root = 'https://api.github.com/repos/christophzehentbauerz/trade/actions';
    async function refresh() {
        const status = document.getElementById('botAutomationStatus');
        if (!status) return;
        try {
            const response = await fetch(`${root}/workflows`, { signal: AbortSignal.timeout(10000), cache: 'no-store' });
            if (!response.ok) throw new Error('Status nicht erreichbar');
            const data = await response.json();
            const bots = data.workflows.filter(w => ['BTC Signal Check', 'Daily Report'].includes(w.name));
            if (bots.length !== 2) throw new Error('Bot-Zeitpläne nicht gefunden');
            const disabled = bots.filter(w => w.state !== 'active');
            if (disabled.length) {
                status.textContent = 'Automatischer Bot: Zeitplan deaktiviert – ' + disabled.map(w => w.name).join(', ');
                status.dataset.tone = 'error';
                return;
            }
            const latest = await Promise.all(bots.map(async bot => {
                const res = await fetch(`${root}/workflows/${bot.id}/runs?branch=main&event=schedule&per_page=1`, { signal: AbortSignal.timeout(10000), cache: 'no-store' });
                if (!res.ok) throw new Error('Status nicht erreichbar');
                return (await res.json()).workflow_runs[0];
            }));
            const labels = latest.map((run,i) => {
                const daily = bots[i].name === 'Daily Report';
                const label = daily ? 'Tagesbericht' : 'Signalcheck';
                if (!run) return label + ' · noch kein Lauf';
                const date = new Date(run.created_at);
                const when = date.toLocaleString('de-AT',{timeZone:'Europe/Vienna', day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit'});
                const stale = Date.now() - date.getTime() > (daily ? 36 : 1) * 3600000;
                const result = stale ? 'kein aktueller Lauf' : run.status !== 'completed' ? 'läuft' :
                    run.conclusion === 'success' ? 'OK' : 'nicht erfolgreich';
                return label + ' · ' + result + ' (' + when + ')';
            });
            status.textContent = labels.join('  |  ');
            status.dataset.tone = labels.some(v => v.includes('nicht erfolgreich')) ? 'error' :
                labels.every(v => v.includes('· OK')) ? 'success' : 'pending';
        } catch {
            status.textContent = 'Automatischer Bot: Status nicht prüfbar. Details auf GitHub.';
            status.dataset.tone = 'pending';
        }
    }
    document.addEventListener('DOMContentLoaded', refresh);
    setInterval(() => { if (!document.hidden) refresh(); }, 300000);
})();
