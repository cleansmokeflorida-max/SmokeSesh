import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CommunityService, AUTO_HIDE_REPORTERS, MAX_MESSAGE_CHARS } from '../src/community.js';

const clock = () => { const c = () => c.t; c.t = Date.UTC(2026, 11, 3); c.advance = ms => { c.t += ms; }; return c; };
function setup({ premium = [] } = {}) {
  const now = clock();
  const c = new CommunityService({ now, hasFeature: (u, f) => premium.includes(u) && f === 'moderation.advanced' });
  for (const [id, n] of [['u_owner', 'Owner'], ['u_alice', 'Alice'], ['u_bob', 'Bob'], ['u_cat', 'Cat'], ['u_dan', 'Dan'], ['u_eve', 'Eve']]) c.registerUser({ id, displayName: n });
  return { c, now };
}
const status = code => e => e.status === code;

test('private room: non-member is denied reading, posting, joining and streaming', () => {
  const { c } = setup();
  const room = c.createRoom('u_owner', { name: 'Inner Circle', visibility: 'private' });
  c.postMessage('u_owner', room.id, 'secret plans');
  assert.throws(() => c.listMessages('u_alice', room.id), status(403));
  assert.throws(() => c.postMessage('u_alice', room.id, 'hi'), status(403));
  assert.throws(() => c.joinRoom('u_alice', room.id), status(403));
  assert.throws(() => c.subscribe('u_alice', room.id, () => {}), status(403));
  assert.equal(c.listRooms('u_alice').length, 0, 'private room is not listed to non-members');
});

test('private room requires explicit invitation acceptance; decline and revoke keep access closed', () => {
  const { c } = setup();
  const room = c.createRoom('u_owner', { name: 'Inner Circle', visibility: 'private' });
  assert.throws(() => c.invite('u_alice', room.id, 'u_bob'), status(403), 'non-mods cannot invite');
  const inv = c.invite('u_owner', room.id, 'u_alice');
  assert.throws(() => c.listMessages('u_alice', room.id), status(403), 'an invitation alone grants nothing');
  assert.throws(() => c.respondToInvitation('u_bob', inv.id, true), status(404), 'only the invitee can accept');
  assert.throws(() => c.respondToInvitation('u_alice', inv.id, 'yes'), status(400));
  c.respondToInvitation('u_alice', inv.id, true);
  assert.equal(c.roleIn('u_alice', room.id), 'member');
  c.postMessage('u_alice', room.id, 'thanks for the invite');
  assert.throws(() => c.respondToInvitation('u_alice', inv.id, true), status(409));
  const inv2 = c.invite('u_owner', room.id, 'u_bob');
  c.respondToInvitation('u_bob', inv2.id, false);
  assert.throws(() => c.listMessages('u_bob', room.id), status(403));
  const inv3 = c.invite('u_owner', room.id, 'u_cat');
  c.revokeInvitation('u_owner', inv3.id);
  assert.throws(() => c.respondToInvitation('u_cat', inv3.id, true), status(409));
});

test('public room: join, post, list; must join before posting', () => {
  const { c } = setup();
  const room = c.createRoom('u_owner', { name: 'Game Night' });
  assert.equal(c.listMessages('u_alice', room.id).length, 0);
  assert.throws(() => c.postMessage('u_alice', room.id, 'hi'), status(403));
  c.joinRoom('u_alice', room.id);
  const m = c.postMessage('u_alice', room.id, '  hello‮ room  ');
  assert.equal(m.body, 'hello room', 'control and bidi override characters are stripped');
  assert.throws(() => c.postMessage('u_alice', room.id, '   '), status(400));
  assert.throws(() => c.postMessage('u_alice', room.id, 'x'.repeat(MAX_MESSAGE_CHARS + 1)), status(400));
});

test('block: blocked user messages hidden from blocker in history and realtime; invites auto-declined', () => {
  const { c } = setup();
  const room = c.createRoom('u_owner', { name: 'Game Night' });
  c.joinRoom('u_alice', room.id); c.joinRoom('u_bob', room.id);
  const seen = [];
  c.subscribe('u_alice', room.id, ev => seen.push(ev.message.authorId));
  c.block('u_alice', 'u_bob');
  c.postMessage('u_bob', room.id, 'you cannot see me');
  c.postMessage('u_owner', room.id, 'you can see me');
  assert.deepEqual(seen, ['u_owner']);
  assert.deepEqual(c.listMessages('u_alice', room.id).map(m => m.authorId), ['u_owner']);
  assert.equal(c.listMessages('u_owner', room.id).length, 2, 'block is personal; others still see');
  const priv = c.createRoom('u_bob', { name: 'Bob Room', visibility: 'private' });
  assert.throws(() => c.invite('u_bob', priv.id, 'u_alice'), status(403), 'blocked user cannot invite the blocker');
  assert.throws(() => c.block('u_alice', 'u_alice'), status(400));
  c.unblock('u_alice', 'u_bob');
  assert.equal(c.listMessages('u_alice', room.id).length, 2);
});

test('report: validation, no duplicates, auto-hide after distinct reporters, moderator review', () => {
  const { c } = setup();
  const room = c.createRoom('u_owner', { name: 'Game Night' });
  for (const u of ['u_alice', 'u_bob', 'u_cat', 'u_dan']) c.joinRoom(u, room.id);
  const bad = c.postMessage('u_dan', room.id, 'spammy link spam');
  assert.throws(() => c.report('u_dan', bad.id, 'spam'), status(400), 'cannot report yourself');
  assert.throws(() => c.report('u_alice', bad.id, 'because'), status(400));
  c.report('u_alice', bad.id, 'spam');
  assert.throws(() => c.report('u_alice', bad.id, 'spam'), status(409));
  c.report('u_bob', bad.id, 'spam');
  assert.equal(c.listMessages('u_cat', room.id).length, 1);
  c.report('u_cat', bad.id, 'harassment');
  assert.equal(AUTO_HIDE_REPORTERS, 3);
  assert.equal(c.listMessages('u_eve', room.id).length, 0, 'hidden pending review for regular viewers');
  assert.equal(c.listMessages('u_owner', room.id)[0].hiddenPendingReview, true, 'moderators still see it');
  assert.throws(() => c.listReports('u_alice', room.id), status(403));
  assert.equal(c.listReports('u_owner', room.id).length, 3);
  c.moderate('u_owner', room.id, { action: 'remove_message', messageId: bad.id, reason: 'spam' });
  assert.equal(c.listMessages('u_owner', room.id)[0].body, null);
  assert.ok(c.moderationLog('u_owner', room.id).some(e => e.action === 'auto_hidden_pending_review'));
});

test('spam controls: per-room rate limit, duplicate guard and recovery after the window', () => {
  const { c, now } = setup();
  const room = c.createRoom('u_owner', { name: 'Game Night' });
  c.joinRoom('u_alice', room.id);
  for (let i = 0; i < 5; i++) c.postMessage('u_alice', room.id, `message ${i}`);
  assert.throws(() => c.postMessage('u_alice', room.id, 'one more'), e => e.status === 429 && e.retryAfterMs > 0);
  now.advance(10_001);
  c.postMessage('u_alice', room.id, 'back again');
  assert.throws(() => c.postMessage('u_alice', room.id, 'BACK AGAIN'), e => e.status === 429 && /Duplicate/.test(e.message));
  now.advance(30_001);
  c.postMessage('u_alice', room.id, 'back again');
});

test('moderation: mute, ban, owner protection and audit log', () => {
  const { c, now } = setup();
  const room = c.createRoom('u_owner', { name: 'Game Night' });
  c.joinRoom('u_alice', room.id); c.joinRoom('u_bob', room.id);
  assert.throws(() => c.moderate('u_alice', room.id, { action: 'mute', targetUserId: 'u_bob', durationMs: 60_000 }), status(403));
  c.moderate('u_owner', room.id, { action: 'mute', targetUserId: 'u_bob', durationMs: 60_000 });
  assert.throws(() => c.postMessage('u_bob', room.id, 'hello'), status(403));
  now.advance(60_001);
  c.postMessage('u_bob', room.id, 'hello');
  c.setModerator('u_owner', room.id, 'u_alice');
  assert.throws(() => c.moderate('u_alice', room.id, { action: 'ban', targetUserId: 'u_owner' }), status(403));
  c.moderate('u_alice', room.id, { action: 'ban', targetUserId: 'u_bob', reason: 'harassment' });
  assert.throws(() => c.listMessages('u_bob', room.id), status(403));
  assert.throws(() => c.joinRoom('u_bob', room.id), status(403));
  const actions = c.moderationLog('u_owner', room.id).map(e => e.action);
  for (const a of ['room_created', 'mute', 'moderator_added', 'ban']) assert.ok(actions.includes(a), a);
});

test('premium moderation tools return 402 without Creator Studio; basic tools stay free', () => {
  const { c } = setup({ premium: ['u_alice'] });
  const free = c.createRoom('u_owner', { name: 'Free Room' });
  c.joinRoom('u_bob', free.id); c.joinRoom('u_cat', free.id);
  c.setModerator('u_owner', free.id, 'u_bob'); // the first moderator is free
  assert.throws(() => c.setModerator('u_owner', free.id, 'u_cat'), status(402));
  assert.throws(() => c.setSlowMode('u_owner', free.id, 5000), status(402));
  assert.throws(() => c.setBlockedTerms('u_owner', free.id, ['spoiler']), status(402));
  const pro = c.createRoom('u_alice', { name: 'Pro Room' });
  c.joinRoom('u_bob', pro.id); c.joinRoom('u_cat', pro.id);
  c.setModerator('u_alice', pro.id, 'u_bob'); c.setModerator('u_alice', pro.id, 'u_cat');
  c.setBlockedTerms('u_alice', pro.id, ['Spoiler']);
  assert.throws(() => c.postMessage('u_bob', pro.id, 'big SPOILER ahead'), status(400));
  c.setSlowMode('u_alice', pro.id, 5000);
  c.postMessage('u_bob', pro.id, 'first');
  assert.throws(() => c.postMessage('u_bob', pro.id, 'second'), status(429));
});
