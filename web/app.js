// SmokeSesh preview client. No framework, no third-party scripts. All text is set with textContent
// and DOM nodes (no HTML string parsing), so messages cannot inject markup. The session token stays in sessionStorage and
// is sent as an Authorization header. The realtime stream also uses fetch, so the token never goes in a URL.
const $ = id => document.getElementById(id);
const state = { token: null, me: null, rooms: [], roomId: null, stream: null, checkout: null, lastPaid: null, reportTarget: null };
const KIT_FILES = ['README.md', '01-room-launch-checklist.md', '02-event-schedule-template.html', '02-event-schedule-template.csv', '03-moderation-checklist.md'];

const store = {
  get() { try { return sessionStorage.getItem('smokesesh_token'); } catch { return null; } },
  set(v) { try { v ? sessionStorage.setItem('smokesesh_token', v) : sessionStorage.removeItem('smokesesh_token'); } catch { /* storage unavailable */ } },
};

async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (state.token) headers.authorization = `Bearer ${state.token}`;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { status: res.status, data });
  return data;
}

function say(id, text, kind = '') { const el = $(id); el.textContent = text; el.className = `status ${kind}`; }
function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'text') n.textContent = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v !== undefined && v !== null) n.setAttribute(k, v);
  }
  n.append(...kids.filter(Boolean));
  return n;
}
const money = c => `$${(c / 100).toFixed(2)}`;
const time = ms => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

// ---------- auth ----------
$('signin-form').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    const out = await api('/api/auth/dev-login', { method: 'POST', body: { displayName: $('display-name').value, ageConfirmed: $('age').checked } });
    state.token = out.token; store.set(out.token);
    await boot();
  } catch (err) { say('signin-status', err.message, 'error'); }
});
$('signout-btn').addEventListener('click', () => { store.set(null); state.stream?.abort(); location.reload(); });

async function boot() {
  try { await refreshMe(); } catch { store.set(null); state.token = null; return; }
  $('signin').classList.add('hidden'); $('shell').classList.remove('hidden');
  await Promise.all([refreshRooms(), refreshInvites()]);
  if (location.hash === '#kit') $('kit-btn').focus();
  if (location.hash === '#plans') $('plan-tier').focus();
}

async function refreshMe() {
  const me = await api('/api/me');
  state.me = me;
  $('whoami').textContent = `Signed in as ${me.user.displayName}`;
  $('member-id').textContent = me.user.id;
  $('ref-code').textContent = me.referralCode;
  const ent = me.entitlements;
  $('plan-name').textContent = ent.tier === 'free' ? 'Free' : `${ent.tier === 'creator_studio' ? 'Creator Studio' : 'Community Plus'} · ${ent.subscription?.interval}${ent.subscription?.cancelAtPeriodEnd ? ' · ends at period end' : ''}`;
  $('features').replaceChildren(...ent.features.map(f => el('li', { text: f })));
  $('cancel-sub-btn').classList.toggle('hidden', !(ent.subscription?.entitled && !ent.subscription.cancelAtPeriodEnd));
  const owns = ent.features.includes('download.creator_launch_kit');
  $('kit-btn').disabled = owns; $('kit-btn').textContent = owns ? 'Kit owned ✓' : 'Buy kit (test mode)';
  $('downloads').replaceChildren(...(owns ? KIT_FILES.map(f => el('li', {}, el('a', { href: '#', text: f, onclick: ev => { ev.preventDefault(); download(f); } }))) : []));
}

async function download(name) {
  try {
    const res = await fetch(`/api/downloads/creator-launch-kit/${encodeURIComponent(name)}`, { headers: { authorization: `Bearer ${state.token}` } });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Download failed');
    const url = URL.createObjectURL(await res.blob());
    const a = el('a', { href: url, download: `smokesesh-${name}` }); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (err) { say('billing-status', err.message, 'error'); }
}

// ---------- rooms ----------
async function refreshRooms() {
  const { rooms } = await api('/api/rooms');
  state.rooms = rooms;
  $('rooms-empty').classList.toggle('hidden', rooms.length > 0);
  $('room-list').replaceChildren(...rooms.map(r => el('li', {}, el('button', {
    type: 'button', 'aria-current': String(r.id === state.roomId), onclick: () => openRoom(r.id),
    text: `${r.visibility === 'private' ? '🔒 ' : '# '}${r.name} · ${r.memberCount} ${r.memberCount === 1 ? 'member' : 'members'}`,
  }))));
}

$('room-form').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    const { room } = await api('/api/rooms', { method: 'POST', body: { name: $('room-name').value, visibility: $('room-visibility').value } });
    $('room-name').value = ''; say('rooms-status', `Created ${room.name}`, 'ok');
    await refreshRooms(); await openRoom(room.id);
  } catch (err) { say('rooms-status', err.message, 'error'); }
});

async function refreshInvites() {
  const { invitations } = await api('/api/invites');
  $('invites-empty').classList.toggle('hidden', invitations.length > 0);
  $('invite-list').replaceChildren(...invitations.map(i => el('li', { class: 'card' },
    el('p', { class: 'small', text: `${i.inviterName} invited you to ${i.roomName}` }),
    el('div', { class: 'row' },
      el('button', { class: 'btn small primary', type: 'button', text: 'Accept', onclick: () => respond(i.id, true) }),
      el('button', { class: 'btn small', type: 'button', text: 'Decline', onclick: () => respond(i.id, false) })))));
}
async function respond(id, accept) {
  try { const { invitation } = await api(`/api/invites/${id}`, { method: 'POST', body: { accept } }); await refreshInvites(); await refreshRooms(); if (accept) openRoom(invitation.roomId); }
  catch (err) { say('rooms-status', err.message, 'error'); }
}

async function openRoom(roomId) {
  state.roomId = roomId; state.stream?.abort();
  const room = state.rooms.find(r => r.id === roomId) || (await api('/api/rooms')).rooms.find(r => r.id === roomId);
  if (!room) return;
  $('room-title').textContent = room.name;
  $('room-badge').textContent = room.visibility === 'private' ? 'Private · invitation only' : 'Public';
  const member = !!room.myRole;
  $('join-btn').classList.toggle('hidden', member);
  $('composer-input').disabled = !member; $('send-btn').disabled = !member;
  $('owner-tools').classList.toggle('hidden', !['owner', 'moderator'].includes(room.myRole));
  $('reports-list').replaceChildren();
  say('chat-status', member ? '' : 'Join this room to post.');
  await refreshRooms();
  try {
    const { messages } = await api(`/api/rooms/${roomId}/messages`);
    $('messages').replaceChildren(...messages.map(renderMessage));
    scrollDown();
    listen(roomId);
  } catch (err) { $('messages').replaceChildren(); say('chat-status', err.message, 'error'); }
}

$('join-btn').addEventListener('click', async () => {
  try { await api(`/api/rooms/${state.roomId}/join`, { method: 'POST', body: {} }); await refreshRooms(); await openRoom(state.roomId); }
  catch (err) { say('chat-status', err.message, 'error'); }
});

function renderMessage(m) {
  const mine = m.authorId === state.me?.user.id;
  const li = el('li', { class: `msg${m.removed ? ' removed' : ''}`, id: `m-${m.id}` },
    el('div', { class: 'meta' }, el('span', { class: 'who', text: m.authorName }), el('time', { datetime: new Date(m.createdAt).toISOString(), text: time(m.createdAt) })),
    el('p', { class: 'body', text: m.removed ? 'Message removed by a moderator' : m.hiddenPendingReview ? `[Hidden pending review] ${m.body}` : m.body }));
  if (!mine && !m.removed) {
    li.append(el('div', { class: 'tools' },
      el('button', { type: 'button', text: 'Report', 'aria-label': `Report message from ${m.authorName}`, onclick: () => openReport(m) }),
      el('button', { type: 'button', text: 'Block', 'aria-label': `Block ${m.authorName}`, onclick: () => blockUser(m) })));
  }
  const room = state.rooms.find(r => r.id === state.roomId);
  if (['owner', 'moderator'].includes(room?.myRole) && !mine && !m.removed) {
    li.querySelector('.tools')?.append(el('button', { type: 'button', text: 'Remove', 'aria-label': `Remove message from ${m.authorName}`, onclick: () => moderate({ action: 'remove_message', messageId: m.id }) }),
      el('button', { type: 'button', text: 'Mute 10 min', onclick: () => moderate({ action: 'mute', targetUserId: m.authorId, durationMs: 600000 }) }));
  }
  return li;
}
const scrollDown = () => { const box = $('messages'); box.scrollTop = box.scrollHeight; };

// Realtime: server-sent events read with fetch so the Authorization header can be used.
async function listen(roomId) {
  const ctrl = new AbortController(); state.stream = ctrl;
  try {
    const res = await fetch(`/api/rooms/${roomId}/stream`, { headers: { authorization: `Bearer ${state.token}` }, signal: ctrl.signal });
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += value;
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
        const data = chunk.split('\n').find(l => l.startsWith('data: '));
        if (!data) continue;
        const ev = JSON.parse(data.slice(6));
        if (ev.type === 'message' && !document.getElementById(`m-${ev.message.id}`)) { $('messages').append(renderMessage(ev.message)); scrollDown(); }
      }
    }
  } catch (err) { if (err.name !== 'AbortError') setTimeout(() => state.roomId === roomId && listen(roomId), 3000); }
}

$('composer').addEventListener('submit', async e => {
  e.preventDefault();
  const body = $('composer-input').value;
  try {
    const { message } = await api(`/api/rooms/${state.roomId}/messages`, { method: 'POST', body: { body } });
    if (!document.getElementById(`m-${message.id}`)) $('messages').append(renderMessage(message));
    $('composer-input').value = ''; say('chat-status', ''); scrollDown();
  } catch (err) { say('chat-status', err.data?.retryAfterMs ? `${err.message} (try again in ${Math.ceil(err.data.retryAfterMs / 1000)}s)` : err.message, 'error'); }
});
$('composer-input').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('composer').requestSubmit(); } });

// ---------- safety ----------
function openReport(m) { state.reportTarget = m; $('report-dialog').showModal(); }
$('report-form').addEventListener('submit', async e => {
  if (e.submitter?.value !== 'submit') return;
  try { await api('/api/reports', { method: 'POST', body: { messageId: state.reportTarget.id, reason: $('report-reason').value, details: $('report-details').value } }); say('chat-status', 'Report sent to the room moderators. Thank you.', 'ok'); }
  catch (err) { say('chat-status', err.message, 'error'); }
  $('report-details').value = '';
});
async function blockUser(m) {
  try { await api('/api/blocks', { method: 'POST', body: { targetId: m.authorId } }); say('chat-status', `You blocked ${m.authorName}. You won't see their messages.`, 'ok'); await openRoom(state.roomId); }
  catch (err) { say('chat-status', err.message, 'error'); }
}
async function moderate(body) {
  try { await api(`/api/rooms/${state.roomId}/moderation`, { method: 'POST', body }); say('chat-status', 'Moderation action recorded in the room log.', 'ok'); await openRoom(state.roomId); }
  catch (err) { say('chat-status', err.message, 'error'); }
}
$('invite-form').addEventListener('submit', async e => {
  e.preventDefault();
  try { await api(`/api/rooms/${state.roomId}/invites`, { method: 'POST', body: { inviteeId: $('invitee-id').value.trim() } }); $('invitee-id').value = ''; say('chat-status', 'Invitation sent. They must accept before joining.', 'ok'); }
  catch (err) { say('chat-status', err.message, 'error'); }
});
$('reports-btn').addEventListener('click', async () => {
  try { const { reports } = await api(`/api/rooms/${state.roomId}/reports`); $('reports-list').replaceChildren(...(reports.length ? reports.map(r => el('li', { text: `${r.reason} · ${r.status} · “${r.message?.body ?? '[removed]'}”` })) : [el('li', { text: 'No reports.' })])); }
  catch (err) { say('chat-status', err.message, 'error'); }
});
$('slow-btn').addEventListener('click', async () => {
  try { await api(`/api/rooms/${state.roomId}/settings`, { method: 'POST', body: { slowModeMs: 10000 } }); say('chat-status', 'Slow mode on: 10 seconds between messages.', 'ok'); }
  catch (err) { say('chat-status', err.status === 402 ? `${err.message}. Upgrade in Memberships (test mode).` : err.message, 'error'); }
});

// ---------- test-mode checkout ----------
async function startCheckout(body) {
  try {
    const { session } = await api('/api/checkout', { method: 'POST', body: { ...body, landingUrl: location.href } });
    state.checkout = session;
    $('checkout-title').textContent = `Test checkout: ${session.kind === 'product' ? 'Creator launch kit' : `${session.tier === 'creator_studio' ? 'Creator Studio' : 'Community Plus'} (${session.interval})`} · ${money(session.amountCents)}${session.amountCents !== session.listPriceCents ? ` (was ${money(session.listPriceCents)})` : ''}`;
    $('checkout-box').classList.remove('hidden');
    say('billing-status', 'No real payment is taken. Choose what the processor reports.');
  } catch (err) { say('billing-status', err.message, 'error'); }
}
$('plan-form').addEventListener('submit', e => {
  e.preventDefault();
  const code = $('plan-code').value.trim();
  startCheckout({ tier: $('plan-tier').value, interval: $('plan-interval').value, ...(code ? (/^SESH-/i.test(code) ? { referralCode: code } : { promoCode: code }) : {}) });
});
$('kit-btn').addEventListener('click', () => {
  const code = $('plan-code').value.trim();
  startCheckout({ productId: 'creator_launch_kit', ...(code ? (/^SESH-/i.test(code) ? { referralCode: code } : { promoCode: code }) : {}) });
});
document.querySelectorAll('#checkout-box [data-outcome]').forEach(b => b.addEventListener('click', async () => {
  try {
    const out = await api('/api/test-mode/simulate', { method: 'POST', body: { sessionId: state.checkout.id, outcome: b.dataset.outcome } });
    $('checkout-box').classList.add('hidden');
    if (b.dataset.outcome === 'succeeded') { state.lastPaid = state.checkout.id; $('refund-btn').classList.remove('hidden'); }
    say('billing-status', { succeeded: 'Payment succeeded (test). Access is active.', failed: 'Card declined (test). Nothing was unlocked.', canceled: 'Checkout canceled (test). Nothing was unlocked.' }[b.dataset.outcome] + ` [${out.result.action}]`, b.dataset.outcome === 'succeeded' ? 'ok' : 'error');
    await refreshMe();
  } catch (err) { say('billing-status', err.message, 'error'); }
}));
$('refund-btn').addEventListener('click', async () => {
  try { await api('/api/test-mode/simulate', { method: 'POST', body: { sessionId: state.lastPaid, outcome: 'refunded' } }); $('refund-btn').classList.add('hidden'); say('billing-status', 'Refunded (test). Access tied to that order was removed.', 'ok'); await refreshMe(); }
  catch (err) { say('billing-status', err.message, 'error'); }
});
$('cancel-sub-btn').addEventListener('click', async () => {
  try { await api('/api/subscription/cancel', { method: 'POST', body: {} }); say('billing-status', 'Canceled. You keep access until the end of the paid period.', 'ok'); await refreshMe(); }
  catch (err) { say('billing-status', err.message, 'error'); }
});

// ---------- start ----------
state.token = store.get();
if (state.token) boot();
