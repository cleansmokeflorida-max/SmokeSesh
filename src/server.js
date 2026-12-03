import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { PLANS, monthlySavingsCents } from './plans.js';
import { MembershipService } from './memberships.js';

const money = c => `$${(c / 100).toFixed(2)}`;

export function createApp(service = new MembershipService()) {
  // Launch promo for social campaigns (prototype seed data).
  if (!service.acquisition.promos.has('FIRSTSESH')) service.acquisition.createPromo('FIRSTSESH', { pctOff: 40, maxUses: 500 });

  const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
  const readBody = req => new Promise((ok, fail) => {
    let d = ''; req.on('data', c => { d += c; if (d.length > 1e5) req.destroy(); });
    req.on('end', () => { try { ok(d ? JSON.parse(d) : {}); } catch { fail(new Error('Invalid JSON')); } });
  });

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (req.method === 'GET' && url.pathname === '/') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        return res.end(pricingPage(url.searchParams));
      }
      if (req.method === 'GET' && url.pathname === '/api/plans') return json(res, 200, { plans: PLANS, monthlySavingsCents: monthlySavingsCents() });
      if (req.method === 'POST' && url.pathname === '/api/subscribe') {
        const b = await readBody(req);
        const m = service.subscribe(b.customerId, b.planId, { promoCode: b.promoCode, referralCode: b.referralCode, utm: b.utm });
        return json(res, 201, { membership: m, referralCode: service.acquisition.referralCodeFor(b.customerId), simulated: true });
      }
      if (req.method === 'POST' && url.pathname === '/api/cancel') { const b = await readBody(req); return json(res, 200, { membership: service.cancel(b.customerId) }); }
      if (req.method === 'GET' && url.pathname === '/api/ticket-price') {
        return json(res, 200, { priceCents: service.ticketPrice(url.searchParams.get('customerId'), Number(url.searchParams.get('baseCents'))) });
      }
      if (req.method === 'GET' && url.pathname === '/api/metrics') return json(res, 200, service.metrics());
      return json(res, 404, { error: 'Not found' });
    } catch (e) { return json(res, 400, { error: e.message }); }
  });
}

function pricingPage(params) {
  const ref = (params.get('ref') || '').replace(/[^A-Za-z0-9-]/g, '');
  const card = p => `<div class="card${p.id === 'monthly' ? ' best' : ''}">
    ${p.id === 'monthly' ? `<span class="tag">BEST VALUE · save ${money(monthlySavingsCents())}/mo</span>` : ''}
    <h2>${p.name}</h2><p class="price">${money(p.priceCents)}<small>/${p.periodDays === 7 ? 'week' : 'month'}</small></p>
    <ul>${p.perks.map(x => `<li>${x}</li>`).join('')}</ul>
    <button data-plan="${p.id}">Join ${p.id}</button></div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>SmokeSesh Membership</title><style>
body{font-family:system-ui,sans-serif;background:#0d0f0c;color:#eef3ea;margin:0;padding:24px 16px}
h1{text-align:center}.sub{text-align:center;color:#9fb39a}.grid{display:flex;gap:16px;flex-wrap:wrap;justify-content:center;margin-top:24px}
.card{background:#171b15;border:1px solid #2b3328;border-radius:14px;padding:20px;width:280px;position:relative}
.best{border-color:#7bd35a}.tag{position:absolute;top:-12px;left:16px;background:#7bd35a;color:#0d0f0c;font-size:12px;font-weight:700;padding:3px 8px;border-radius:6px}
.price{font-size:32px;font-weight:800}.price small{font-size:14px;color:#9fb39a}button{width:100%;padding:12px;border:0;border-radius:8px;background:#7bd35a;font-weight:700;cursor:pointer}
input{padding:10px;border-radius:8px;border:1px solid #2b3328;background:#171b15;color:inherit}#out{text-align:center;margin-top:16px}
</style></head><body><h1>Skip the line. Pay less. Get in first.</h1>
<p class="sub">SmokeSesh members get ticket discounts and early access to every drop. Cancel anytime. (Prototype: no real charges.)</p>
<p class="sub"><input id="promo" placeholder="Promo code (try FIRSTSESH)"> ${ref ? `<br>Referral applied: <b>${ref}</b> - 50% off your first period` : ''}</p>
<div class="grid">${Object.values(PLANS).map(card).join('')}</div><p id="out"></p>
<script>
document.querySelectorAll('button[data-plan]').forEach(b=>b.onclick=async()=>{
  const p=new URLSearchParams(location.search);
  const body={customerId:'demo-'+Math.random().toString(36).slice(2,8),planId:b.dataset.plan,
    promoCode:document.getElementById('promo').value||undefined,referralCode:${JSON.stringify(ref)}||undefined,
    utm:{source:p.get('utm_source')||'direct',medium:p.get('utm_medium')||'none',campaign:p.get('utm_campaign')}};
  const r=await fetch('/api/subscribe',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  const j=await r.json();document.getElementById('out').textContent=r.ok?
    'Welcome in! Paid (simulated) $'+(j.membership.paidCents/100).toFixed(2)+'. Your invite link: ?ref='+j.referralCode:j.error;});
</script></body></html>`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT || 3000;
  createApp().listen(port, () => console.log(`SmokeSesh membership prototype on http://localhost:${port}`));
}
