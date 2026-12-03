// Landing page: weekly/monthly price toggle. Prices come from the server catalog when available,
// falling back to the values printed in the HTML.
const fmt = cents => `$${(cents / 100).toFixed(2)}`;
let catalog = null;

function render(interval) {
  document.querySelectorAll('.toggle button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.interval === interval)));
  document.querySelectorAll('.price[data-tier]').forEach(el => {
    const tier = catalog?.tiers.find(t => t.id === el.dataset.tier);
    const cents = tier ? tier.prices[interval] : Math.round(Number(el.dataset[interval]) * 100);
    el.textContent = `${fmt(cents)} `;
    const small = document.createElement('small');
    small.textContent = interval === 'weekly' ? '/ week' : '/ month';
    el.append(small);
  });
  document.querySelectorAll('[data-save]').forEach(el => {
    const tier = catalog?.tiers.find(t => t.id === el.dataset.save);
    el.textContent = tier && interval === 'monthly' && tier.monthlySavingsPercent > 0
      ? `Monthly saves about ${tier.monthlySavingsPercent}% compared with paying weekly for a year.`
      : interval === 'weekly' ? 'Weekly is flexible: try it for a week, cancel any time.' : '';
  });
  try { localStorage.setItem('smokesesh_interval', interval); } catch { /* storage unavailable */ }
}

document.querySelectorAll('.toggle button').forEach(b => b.addEventListener('click', () => render(b.dataset.interval)));
let initial = 'monthly';
try { initial = localStorage.getItem('smokesesh_interval') || 'monthly'; } catch { /* storage unavailable */ }
fetch('/api/catalog').then(r => r.ok ? r.json() : null).then(c => { catalog = c; render(initial); }).catch(() => render(initial));
