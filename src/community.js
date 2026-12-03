// SmokeSesh community core: rooms, explicit invitations for private rooms, messages,
// realtime fan-out, block, report and a moderation workflow with an audit log.
// In-memory reference implementation; the database version with RLS is in supabase/migrations.
import crypto from 'node:crypto';
import { RateLimiter } from './ratelimit.js';

export const MAX_MESSAGE_CHARS = 2000;
export const MESSAGE_RATE = Object.freeze({ limit: 5, windowMs: 10_000 });    // per user per room
export const USER_MESSAGE_RATE = Object.freeze({ limit: 12, windowMs: 10_000 }); // per user, all rooms
export const ROOM_CREATE_RATE = Object.freeze({ limit: 5, windowMs: 3_600_000 });
export const DUPLICATE_WINDOW_MS = 30_000;
export const AUTO_HIDE_REPORTERS = 3; // distinct reporters hide a message pending moderator review
export const REPORT_REASONS = Object.freeze(['spam', 'harassment', 'hate', 'sexual_content', 'violence', 'self_harm',
  'impersonation', 'copyright', 'minor_safety', 'other']);

const err = (status, message, extra = {}) => Object.assign(new Error(message), { status, ...extra });
const rid = p => `${p}_${crypto.randomBytes(8).toString('base64url')}`;
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F‪-‮⁦-⁩]/g;
const clean = (v, max) => String(v ?? '').replace(CONTROL, '').trim().slice(0, max);

export class CommunityService {
  /**
   * @param {{ now?: () => number, hasFeature?: (userId: string, feature: string) => boolean }} opts
   * hasFeature connects premium moderation tools to billing entitlements; basic moderation is always free.
   */
  constructor({ now = () => Date.now(), hasFeature = () => false } = {}) {
    this.now = now; this.hasFeature = hasFeature;
    this.users = new Map();
    this.rooms = new Map();
    this.members = new Map();      // roomId -> Map<userId, 'owner'|'moderator'|'member'>
    this.invitations = new Map();
    this.messages = new Map();     // roomId -> message[]
    this.messageIndex = new Map(); // messageId -> message
    this.blocks = new Map();       // userId -> Set<blockedUserId>
    this.reports = new Map();
    this.modLog = [];
    this.bans = new Map();         // roomId -> Set<userId>
    this.mutes = new Map();        // roomId -> Map<userId, untilMs>
    this.listeners = new Map();    // roomId -> Set<{ viewerId, fn }>
    this.roomLimiter = new RateLimiter({ ...MESSAGE_RATE, now });
    this.userLimiter = new RateLimiter({ ...USER_MESSAGE_RATE, now });
    this.createLimiter = new RateLimiter({ ...ROOM_CREATE_RATE, now });
  }

  // ---------- users ----------
  registerUser({ id, displayName }) {
    if (typeof id !== 'string' || !/^[\w-]{3,64}$/.test(id)) throw err(400, 'Invalid user id');
    const name = clean(displayName, 32);
    if (name.length < 2) throw err(400, 'Display name must be 2-32 characters');
    const existing = this.users.get(id);
    const user = { id, displayName: name, createdAt: existing?.createdAt ?? this.now() };
    this.users.set(id, user);
    return user;
  }

  #user(id) { const u = this.users.get(id); if (!u) throw err(401, 'Sign in required'); return u; }
  #room(id) { const r = this.rooms.get(id); if (!r) throw err(404, 'Room not found'); return r; }
  roleIn(userId, roomId) { return this.members.get(roomId)?.get(userId) || null; }
  #isMod(userId, roomId) { return ['owner', 'moderator'].includes(this.roleIn(userId, roomId)); }
  #banned(userId, roomId) { return !!this.bans.get(roomId)?.has(userId); }
  #blocked(userId, targetId) { return !!this.blocks.get(userId)?.has(targetId); }
  #log(entry) { const row = { id: rid('mod'), at: this.now(), ...entry }; this.modLog.push(row); return row; }

  canRead(userId, roomId) {
    const room = this.rooms.get(roomId);
    if (!room || !this.users.has(userId) || this.#banned(userId, roomId)) return false;
    return room.visibility === 'public' || this.roleIn(userId, roomId) !== null;
  }

  #assertRead(userId, roomId) {
    this.#user(userId);
    const room = this.#room(roomId);
    if (this.#banned(userId, roomId)) throw err(403, 'You are banned from this room');
    if (!this.canRead(userId, roomId)) {
      // Do not reveal private room contents or membership to non-members.
      throw err(403, room.visibility === 'private' ? 'Private room: accept an invitation to join' : 'Access denied');
    }
    return room;
  }

  // ---------- rooms ----------
  createRoom(ownerId, { name, description = '', visibility = 'public' } = {}) {
    this.#user(ownerId);
    const n = clean(name, 48);
    if (n.length < 3) throw err(400, 'Room name must be 3-48 characters');
    if (!['public', 'private'].includes(visibility)) throw err(400, 'Visibility must be public or private');
    const rl = this.createLimiter.hit(ownerId);
    if (!rl.allowed) throw err(429, 'Too many rooms created; try again later', { retryAfterMs: rl.retryAfterMs });
    const slugBase = n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'room';
    const room = {
      id: rid('room'), slug: `${slugBase}-${crypto.randomBytes(2).toString('hex')}`, name: n,
      description: clean(description, 160), visibility, ownerId, createdAt: this.now(), slowModeMs: 0, blockedTerms: [],
    };
    this.rooms.set(room.id, room);
    this.members.set(room.id, new Map([[ownerId, 'owner']]));
    this.messages.set(room.id, []);
    this.#log({ actorId: ownerId, roomId: room.id, action: 'room_created' });
    return { ...room };
  }

  listRooms(userId) {
    this.#user(userId);
    return [...this.rooms.values()]
      .filter(r => this.canRead(userId, r.id))
      .map(r => ({ id: r.id, slug: r.slug, name: r.name, description: r.description, visibility: r.visibility,
        memberCount: this.members.get(r.id).size, myRole: this.roleIn(userId, r.id) }));
  }

  joinRoom(userId, roomId) {
    this.#user(userId);
    const room = this.#room(roomId);
    if (this.#banned(userId, roomId)) throw err(403, 'You are banned from this room');
    if (room.visibility === 'private' && !this.roleIn(userId, roomId)) throw err(403, 'Private room: invitation required');
    if (!this.roleIn(userId, roomId)) this.members.get(roomId).set(userId, 'member');
    return { roomId, role: this.roleIn(userId, roomId) };
  }

  leaveRoom(userId, roomId) {
    if (this.roleIn(userId, roomId) === 'owner') throw err(400, 'Owners cannot leave their own room');
    this.members.get(roomId)?.delete(userId);
    return { roomId, left: true };
  }

  // ---------- invitations (private rooms require explicit acceptance) ----------
  invite(inviterId, roomId, inviteeId) {
    this.#user(inviterId);
    this.#room(roomId);
    if (!this.#isMod(inviterId, roomId)) throw err(403, 'Only room owners and moderators can invite');
    if (!this.users.has(inviteeId)) throw err(404, 'User not found');
    if (inviteeId === inviterId) throw err(400, 'You are already in this room');
    if (this.roleIn(inviteeId, roomId)) throw err(409, 'User is already a member');
    if (this.#banned(inviteeId, roomId)) throw err(403, 'User is banned from this room');
    if (this.#blocked(inviteeId, inviterId)) throw err(403, 'This user is not accepting invitations from you');
    if (this.#blocked(inviterId, inviteeId)) throw err(400, 'Unblock this user before inviting them');
    for (const inv of this.invitations.values()) {
      if (inv.roomId === roomId && inv.inviteeId === inviteeId && inv.status === 'pending') throw err(409, 'Invitation already pending');
    }
    const inv = { id: rid('inv'), roomId, inviterId, inviteeId, status: 'pending', createdAt: this.now(), respondedAt: null };
    this.invitations.set(inv.id, inv);
    return { ...inv };
  }

  listInvitations(userId) {
    this.#user(userId);
    return [...this.invitations.values()]
      .filter(i => i.inviteeId === userId && i.status === 'pending')
      .map(i => ({ ...i, roomName: this.rooms.get(i.roomId)?.name, inviterName: this.users.get(i.inviterId)?.displayName }));
  }

  respondToInvitation(userId, invitationId, accept) {
    this.#user(userId);
    const inv = this.invitations.get(invitationId);
    if (!inv || inv.inviteeId !== userId) throw err(404, 'Invitation not found');
    if (inv.status !== 'pending') throw err(409, `Invitation already ${inv.status}`);
    if (typeof accept !== 'boolean') throw err(400, 'accept must be true or false');
    if (accept && this.#banned(userId, inv.roomId)) throw err(403, 'You are banned from this room');
    inv.status = accept ? 'accepted' : 'declined';
    inv.respondedAt = this.now();
    if (accept) this.members.get(inv.roomId).set(userId, 'member');
    return { ...inv };
  }

  revokeInvitation(actorId, invitationId) {
    const inv = this.invitations.get(invitationId);
    if (!inv || !this.#isMod(actorId, inv.roomId)) throw err(404, 'Invitation not found');
    if (inv.status !== 'pending') throw err(409, `Invitation already ${inv.status}`);
    inv.status = 'revoked'; inv.respondedAt = this.now();
    return { ...inv };
  }

  // ---------- messages ----------
  postMessage(userId, roomId, body) {
    const user = this.#user(userId);
    const room = this.#room(roomId);
    if (this.#banned(userId, roomId)) throw err(403, 'You are banned from this room');
    if (!this.roleIn(userId, roomId)) {
      throw err(403, room.visibility === 'private' ? 'Private room: accept an invitation to join' : 'Join the room to post');
    }
    const mutedUntil = this.mutes.get(roomId)?.get(userId) || 0;
    if (mutedUntil > this.now()) throw err(403, 'You are muted in this room', { mutedUntil });
    const text = clean(body, MAX_MESSAGE_CHARS + 1);
    if (text.length === 0) throw err(400, 'Message cannot be empty');
    if (text.length > MAX_MESSAGE_CHARS) throw err(400, `Message must be ${MAX_MESSAGE_CHARS} characters or fewer`);
    const lower = text.toLowerCase();
    if (room.blockedTerms.some(t => lower.includes(t))) throw err(400, 'Message contains a term blocked in this room');
    const list = this.messages.get(roomId);
    const mine = list.filter(m => m.authorId === userId);
    const last = mine[mine.length - 1];
    if (room.slowModeMs && last && this.now() - last.createdAt < room.slowModeMs) {
      throw err(429, 'Slow mode is on in this room', { retryAfterMs: room.slowModeMs - (this.now() - last.createdAt) });
    }
    if (mine.some(m => this.now() - m.createdAt < DUPLICATE_WINDOW_MS && m.body.toLowerCase() === lower)) {
      throw err(429, 'Duplicate message: wait before repeating yourself', { retryAfterMs: DUPLICATE_WINDOW_MS });
    }
    for (const [limiter, key] of [[this.roomLimiter, `${userId}:${roomId}`], [this.userLimiter, userId]]) {
      const rl = limiter.hit(key);
      if (!rl.allowed) throw err(429, 'You are sending messages too fast', { retryAfterMs: rl.retryAfterMs });
    }
    const msg = { id: rid('msg'), roomId, authorId: userId, authorName: user.displayName, body: text,
      createdAt: this.now(), removed: false, hiddenPendingReview: false };
    list.push(msg);
    this.messageIndex.set(msg.id, msg);
    if (list.length > 5000) this.messageIndex.delete(list.shift().id);
    this.#emit(roomId, viewerId => !this.#blocked(viewerId, userId), { type: 'message', message: this.#view(msg) });
    return this.#view(msg);
  }

  #view(m) {
    return { id: m.id, roomId: m.roomId, authorId: m.authorId, authorName: m.authorName,
      body: m.removed ? null : m.body, createdAt: m.createdAt, removed: m.removed, hiddenPendingReview: m.hiddenPendingReview };
  }

  listMessages(viewerId, roomId, { limit = 50 } = {}) {
    this.#assertRead(viewerId, roomId);
    const isMod = this.#isMod(viewerId, roomId);
    return this.messages.get(roomId)
      .filter(m => !this.#blocked(viewerId, m.authorId))
      .filter(m => isMod || (!m.removed && !m.hiddenPendingReview))
      .slice(-Math.min(Math.max(1, limit | 0), 200))
      .map(m => this.#view(m));
  }

  subscribe(viewerId, roomId, fn) {
    this.#assertRead(viewerId, roomId);
    if (!this.listeners.has(roomId)) this.listeners.set(roomId, new Set());
    const entry = { viewerId, fn };
    this.listeners.get(roomId).add(entry);
    return () => this.listeners.get(roomId)?.delete(entry);
  }

  #emit(roomId, allow, event) {
    for (const l of this.listeners.get(roomId) || []) {
      if (!this.canRead(l.viewerId, roomId) || !allow(l.viewerId)) continue;
      try { l.fn(event); } catch { /* a broken listener must not break posting */ }
    }
  }

  // ---------- safety: block ----------
  block(userId, targetId) {
    this.#user(userId);
    if (!this.users.has(targetId)) throw err(404, 'User not found');
    if (userId === targetId) throw err(400, 'You cannot block yourself');
    if (!this.blocks.has(userId)) this.blocks.set(userId, new Set());
    this.blocks.get(userId).add(targetId);
    for (const inv of this.invitations.values()) {
      if (inv.inviteeId === userId && inv.inviterId === targetId && inv.status === 'pending') { inv.status = 'declined'; inv.respondedAt = this.now(); }
    }
    return { blocked: targetId };
  }

  unblock(userId, targetId) {
    this.blocks.get(userId)?.delete(targetId);
    return { unblocked: targetId };
  }

  blockedUsers(userId) { return [...(this.blocks.get(userId) || [])]; }

  // ---------- safety: report ----------
  report(reporterId, messageId, reason, details = '') {
    this.#user(reporterId);
    const msg = this.messageIndex.get(messageId);
    if (!msg || !this.canRead(reporterId, msg.roomId)) throw err(404, 'Message not found');
    if (msg.authorId === reporterId) throw err(400, 'You cannot report your own message');
    if (!REPORT_REASONS.includes(reason)) throw err(400, `Reason must be one of: ${REPORT_REASONS.join(', ')}`);
    for (const r of this.reports.values()) {
      if (r.messageId === messageId && r.reporterId === reporterId && r.status === 'open') throw err(409, 'You already reported this message');
    }
    const rep = { id: rid('rep'), roomId: msg.roomId, messageId, reporterId, reportedUserId: msg.authorId, reason,
      details: clean(details, 500), status: 'open', createdAt: this.now(), resolution: null };
    this.reports.set(rep.id, rep);
    const reporters = new Set([...this.reports.values()].filter(r => r.messageId === messageId && r.status === 'open').map(r => r.reporterId));
    if (reporters.size >= AUTO_HIDE_REPORTERS && !msg.hiddenPendingReview) {
      msg.hiddenPendingReview = true;
      this.#log({ actorId: 'system', roomId: msg.roomId, action: 'auto_hidden_pending_review', messageId });
    }
    this.#log({ actorId: reporterId, roomId: msg.roomId, action: 'report_filed', messageId, reportId: rep.id, reason });
    return { ...rep };
  }

  listReports(actorId, roomId) {
    this.#room(roomId);
    if (!this.#isMod(actorId, roomId)) throw err(403, 'Moderators only');
    return [...this.reports.values()].filter(r => r.roomId === roomId).map(r => ({ ...r, message: this.#view(this.messageIndex.get(r.messageId) || {}) }));
  }

  // ---------- moderation (basic tools are free for every room owner) ----------
  moderate(actorId, roomId, { action, messageId, targetUserId, reportId, reason = '', durationMs } = {}) {
    this.#user(actorId);
    const room = this.#room(roomId);
    if (!this.#isMod(actorId, roomId)) throw err(403, 'Moderators only');
    const actorRole = this.roleIn(actorId, roomId);
    const protect = target => {
      const role = this.roleIn(target, roomId);
      if (target === room.ownerId) throw err(403, 'The room owner cannot be moderated');
      if (role === 'moderator' && actorRole !== 'owner') throw err(403, 'Only the owner can moderate a moderator');
    };
    const msg = messageId ? this.messageIndex.get(messageId) : null;
    if (messageId && (!msg || msg.roomId !== roomId)) throw err(404, 'Message not found');
    const rep = reportId ? this.reports.get(reportId) : null;
    if (reportId && (!rep || rep.roomId !== roomId)) throw err(404, 'Report not found');
    switch (action) {
      case 'remove_message':
        if (!msg) throw err(400, 'messageId required');
        msg.removed = true; msg.hiddenPendingReview = false;
        this.#emit(roomId, () => true, { type: 'message_removed', messageId });
        break;
      case 'restore_message':
        if (!msg) throw err(400, 'messageId required');
        msg.removed = false; msg.hiddenPendingReview = false;
        break;
      case 'mute': {
        if (!targetUserId) throw err(400, 'targetUserId required');
        protect(targetUserId);
        const ms = Math.min(Math.max(60_000, Number(durationMs) || 600_000), 7 * 864e5);
        if (!this.mutes.has(roomId)) this.mutes.set(roomId, new Map());
        this.mutes.get(roomId).set(targetUserId, this.now() + ms);
        break;
      }
      case 'ban':
        if (!targetUserId) throw err(400, 'targetUserId required');
        protect(targetUserId);
        if (!this.bans.has(roomId)) this.bans.set(roomId, new Set());
        this.bans.get(roomId).add(targetUserId);
        this.members.get(roomId).delete(targetUserId);
        for (const inv of this.invitations.values()) if (inv.roomId === roomId && inv.inviteeId === targetUserId && inv.status === 'pending') inv.status = 'revoked';
        break;
      case 'unban':
        this.bans.get(roomId)?.delete(targetUserId);
        break;
      case 'dismiss_report':
        if (!rep) throw err(400, 'reportId required');
        break;
      default:
        throw err(400, 'Unknown moderation action');
    }
    if (rep) { rep.status = action === 'dismiss_report' ? 'dismissed' : 'actioned'; rep.resolution = action; }
    if (action === 'dismiss_report' && rep) {
      const m = this.messageIndex.get(rep.messageId);
      if (m && ![...this.reports.values()].some(r => r.messageId === m.id && r.status === 'open')) m.hiddenPendingReview = false;
    }
    return this.#log({ actorId, roomId, action, messageId: messageId || null, targetUserId: targetUserId || null,
      reportId: reportId || null, reason: clean(reason, 300) });
  }

  setModerator(ownerId, roomId, userId, enabled = true) {
    this.#room(roomId);
    if (this.roleIn(ownerId, roomId) !== 'owner') throw err(403, 'Only the room owner can appoint moderators');
    const role = this.roleIn(userId, roomId);
    if (!role || role === 'owner') throw err(400, 'User must be a member of this room');
    if (enabled) {
      const mods = [...this.members.get(roomId).values()].filter(r => r === 'moderator').length;
      if (role !== 'moderator' && mods >= 1 && !this.hasFeature(ownerId, 'moderation.advanced')) {
        throw err(402, 'More than one moderator is a Creator Studio feature', { feature: 'moderation.advanced' });
      }
    }
    this.members.get(roomId).set(userId, enabled ? 'moderator' : 'member');
    this.#log({ actorId: ownerId, roomId, action: enabled ? 'moderator_added' : 'moderator_removed', targetUserId: userId });
    return { userId, role: this.roleIn(userId, roomId) };
  }

  setSlowMode(ownerId, roomId, ms) {
    const room = this.#room(roomId);
    if (this.roleIn(ownerId, roomId) !== 'owner') throw err(403, 'Only the room owner can change slow mode');
    if (!this.hasFeature(ownerId, 'moderation.advanced')) throw err(402, 'Slow mode is a Creator Studio feature', { feature: 'moderation.advanced' });
    const v = Number(ms);
    if (!(v >= 0 && v <= 300_000)) throw err(400, 'Slow mode must be 0-300000 ms');
    room.slowModeMs = v;
    this.#log({ actorId: ownerId, roomId, action: 'slow_mode_set', reason: String(v) });
    return { slowModeMs: v };
  }

  setBlockedTerms(ownerId, roomId, terms) {
    const room = this.#room(roomId);
    if (this.roleIn(ownerId, roomId) !== 'owner') throw err(403, 'Only the room owner can change blocked terms');
    if (!this.hasFeature(ownerId, 'moderation.advanced')) throw err(402, 'Blocked terms are a Creator Studio feature', { feature: 'moderation.advanced' });
    if (!Array.isArray(terms) || terms.length > 50) throw err(400, 'Up to 50 terms');
    room.blockedTerms = [...new Set(terms.map(t => clean(t, 40).toLowerCase()).filter(t => t.length >= 2))];
    this.#log({ actorId: ownerId, roomId, action: 'blocked_terms_set', reason: `${room.blockedTerms.length} terms` });
    return { blockedTerms: room.blockedTerms };
  }

  moderationLog(actorId, roomId) {
    if (!this.#isMod(actorId, roomId)) throw err(403, 'Moderators only');
    return this.modLog.filter(e => e.roomId === roomId);
  }
}
