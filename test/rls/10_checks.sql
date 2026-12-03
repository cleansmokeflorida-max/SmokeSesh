-- RLS acceptance checks. Every check raises on failure; psql runs with ON_ERROR_STOP.
\set ON_ERROR_STOP 1
\set owner '11111111-1111-1111-1111-111111111111'
\set alice '22222222-2222-2222-2222-222222222222'
\set bob '33333333-3333-3333-3333-333333333333'
\set outsider '44444444-4444-4444-4444-444444444444'
\set priv 'aaaaaaaa-0000-0000-0000-000000000001'
\set pub 'aaaaaaaa-0000-0000-0000-000000000002'

create schema t;
create table t.results (n serial, label text);
grant usage on schema t to authenticated, anon, service_role; grant insert on t.results to authenticated, anon, service_role; grant usage on sequence t.results_n_seq to authenticated, anon, service_role;
create function t.ok(cond boolean, label text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'FAIL: %', label; end if; insert into t.results(label) values (label); end $$;
create function t.fails(q text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then insert into t.results(label) values (label || ' [' || sqlerrm || ']'); return; end;
  raise exception 'FAIL (no error): %', label;
end $$;
create function t.rows(q text, expected int, label text) returns void language plpgsql as $$
declare n int; begin execute q; get diagnostics n = row_count;
  if n <> expected then raise exception 'FAIL: % (affected % rows, expected %)', label, n, expected; end if;
  insert into t.results(label) values (label); end $$;
grant execute on all functions in schema t to authenticated, anon, service_role;

insert into auth.users values (:'owner'), (:'alice'), (:'bob'), (:'outsider');

-- ---------- profiles ----------
set role authenticated;
select set_config('request.jwt.claim.sub', :'alice', false);
select t.fails($$insert into profiles values ('33333333-3333-3333-3333-333333333333', 'Forged', true)$$, 'cannot create a profile for someone else');
select t.fails($$insert into profiles values ('22222222-2222-2222-2222-222222222222', 'Alice', false)$$, '13+ confirmation is required');
insert into profiles values (:'alice', 'Alice', true);
reset role;
insert into profiles values (:'owner', 'Owner', true), (:'bob', 'Bob', true), (:'outsider', 'Outsider', true);

-- ---------- owner creates rooms (trigger adds owner membership) ----------
set role authenticated;
select set_config('request.jwt.claim.sub', :'owner', false);
insert into rooms (id, slug, name, visibility, owner_id) values (:'priv', 'vip-lounge', 'VIP Lounge', 'private', :'owner'), (:'pub', 'game-night', 'Game Night', 'public', :'owner');
select t.fails($$insert into rooms (slug, name, owner_id) values ('stolen', 'Stolen', '22222222-2222-2222-2222-222222222222')$$, 'cannot create a room owned by someone else');
insert into messages (room_id, author_id, body) values (:'priv', :'owner', 'members only secret');
select t.ok((select role from room_members where room_id = :'priv' and user_id = :'owner') = 'owner', 'owner membership created by trigger');

-- ---------- non-member: private room is invisible and closed ----------
select set_config('request.jwt.claim.sub', :'outsider', false);
select t.ok((select count(*) from messages where room_id = :'priv') = 0, 'non-member cannot read private messages');
select t.ok((select count(*) from rooms where id = :'priv') = 0, 'non-member cannot see the private room');
select t.ok((select count(*) from room_members where room_id = :'priv') = 0, 'non-member cannot list private membership');
select t.fails($$insert into messages (room_id, author_id, body) values ('aaaaaaaa-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'let me in')$$, 'non-member cannot post to private room');
select t.fails($$insert into room_members (room_id, user_id) values ('aaaaaaaa-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444')$$, 'non-member cannot self-join a private room');
select t.fails($$insert into room_invitations (room_id, inviter_id, invitee_id) values ('aaaaaaaa-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', '33333333-3333-3333-3333-333333333333')$$, 'non-member cannot send invitations');
select t.fails($$insert into messages (room_id, author_id, body) values ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'impersonation')$$, 'cannot post as another user');

-- ---------- explicit invitation acceptance ----------
select set_config('request.jwt.claim.sub', :'owner', false);
insert into room_invitations (room_id, inviter_id, invitee_id) values (:'priv', :'owner', :'alice');
select set_config('request.jwt.claim.sub', :'alice', false);
select t.ok((select count(*) from messages where room_id = :'priv') = 0, 'pending invitation grants no read access');
select t.fails($$insert into room_members (room_id, user_id) values ('aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222')$$, 'invitee cannot bypass acceptance by inserting membership');
select set_config('request.jwt.claim.sub', :'bob', false);
select t.fails(format('select respond_to_invitation(%L, true)', (select id from room_invitations limit 1)), 'only the invitee can accept');
select set_config('request.jwt.claim.sub', :'alice', false);
select t.ok((select count(*) from room_invitations where invitee_id = :'alice') = 1, 'invitee can see their invitation');
select respond_to_invitation((select id from room_invitations where invitee_id = :'alice'), true);
select t.ok((select count(*) from messages where room_id = :'priv') = 1, 'accepted member reads private messages');
insert into messages (room_id, author_id, body) values (:'priv', :'alice', 'thanks for the invite');
select t.fails(format('select respond_to_invitation(%L, true)', (select id from room_invitations where invitee_id = :'alice')), 'an invitation cannot be accepted twice');
select t.fails($$insert into room_invitations (room_id, inviter_id, invitee_id) values ('aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333')$$, 'plain members cannot invite');

-- ---------- public room, roles, spam limits ----------
select set_config('request.jwt.claim.sub', :'bob', false);
select t.fails($$insert into room_members (room_id, user_id, role) values ('aaaaaaaa-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', 'owner')$$, 'cannot self-join as owner');
insert into room_members (room_id, user_id) values (:'pub', :'bob');
insert into messages (room_id, author_id, body) values (:'pub', :'bob', 'spam 1'), (:'pub', :'bob', 'spam 2');
select t.fails($$insert into messages (room_id, author_id, body) values ('aaaaaaaa-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', 'SPAM 2')$$, 'duplicate message guard');
insert into messages (room_id, author_id, body) values (:'pub', :'bob', 'spam 3'), (:'pub', :'bob', 'spam 4'), (:'pub', :'bob', 'spam 5');
select t.fails($$insert into messages (room_id, author_id, body) values ('aaaaaaaa-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', 'spam 6')$$, 'rate limit: 6th message in 10 seconds is rejected');
select t.fails($$update messages set removed = false$$, 'clients cannot change moderation flags');

-- ---------- block and report ----------
select set_config('request.jwt.claim.sub', :'alice', false);
insert into room_members (room_id, user_id) values (:'pub', :'alice');
select t.ok((select count(*) from messages where room_id = :'pub' and author_id = :'bob') = 5, 'member sees public messages before blocking');
insert into reports (room_id, message_id, reporter_id, reason) select :'pub', id, :'alice', 'spam' from messages where body = 'spam 1';
select t.fails(format('insert into reports (room_id, message_id, reporter_id, reason) values (%L, %L, %L, %L)', :'priv', (select id from messages where body = 'thanks for the invite'), :'alice', 'spam'), 'cannot report your own message');
insert into user_blocks values (:'alice', :'bob');
select t.ok((select count(*) from messages where room_id = :'pub' and author_id = :'bob') = 0, 'blocked author is hidden from the blocker');
select t.ok((select count(*) from reports) = 1, 'reporter can read their own report');
select t.ok((select count(*) from moderation_log) = 0, 'non-moderators cannot read the moderation log');
select set_config('request.jwt.claim.sub', :'outsider', false);
select t.ok((select count(*) from user_blocks) = 0, 'blocks are private to the blocker');
select t.ok((select count(*) from reports) = 0, 'other users cannot read reports');
select t.fails(format('select moderate(%L, %L, %L)', :'pub', 'remove_message', (select id from messages where body = 'spam 1')), 'non-moderator cannot moderate');

-- ---------- moderation (free) ----------
select set_config('request.jwt.claim.sub', :'owner', false);
select moderate(:'pub', 'remove_message', (select id from messages where body = 'spam 1'), null, 'spam');
select t.ok((select status from reports limit 1) = 'actioned', 'report marked actioned');
select t.fails(format('select moderate(%L, %L, null, %L)', :'pub', 'ban', :'owner'), 'owner cannot be moderated');
select moderate(:'pub', 'ban', null, :'bob', 'spam');
select t.ok((select count(*) from moderation_log where room_id = :'pub' and action in ('remove_message', 'ban', 'report_filed')) = 3, 'moderation actions are logged');
select set_config('request.jwt.claim.sub', :'bob', false);
select t.ok((select count(*) from messages where room_id = :'pub') = 0, 'banned user cannot read the room');
select t.fails($$insert into room_members (room_id, user_id) values ('aaaaaaaa-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333')$$, 'banned user cannot rejoin');
select set_config('request.jwt.claim.sub', :'outsider', false);
insert into room_members (room_id, user_id) values (:'pub', :'outsider');
select t.ok((select count(*) from messages where body = 'spam 1') = 0, 'removed message hidden from regular members');

-- ---------- premium features gated in the database ----------
select set_config('request.jwt.claim.sub', :'owner', false);
select t.fails($$update rooms set slow_mode_ms = 5000 where slug = 'game-night'$$, 'slow mode needs Creator Studio (402)');
update room_members set role = 'moderator' where room_id = :'pub' and user_id = :'alice';
select t.fails($$update room_members set role = 'moderator' where room_id = 'aaaaaaaa-0000-0000-0000-000000000002' and user_id = '44444444-4444-4444-4444-444444444444'$$, 'second moderator needs Creator Studio');

-- ---------- billing tables: read-own only, no client writes ----------
select set_config('request.jwt.claim.sub', :'alice', false);
select t.fails($$insert into entitlements (user_id, tier) values ('22222222-2222-2222-2222-222222222222', 'creator_studio')$$, 'clients cannot grant themselves entitlements');
select t.fails($$insert into orders (id, user_id, kind, item_id, amount_cents, status) values ('cs_x', '22222222-2222-2222-2222-222222222222', 'product', 'creator_launch_kit', 0, 'paid')$$, 'clients cannot create paid orders');
select t.fails($$select * from billing_events$$, 'clients cannot read webhook idempotency store');
reset role;
set role service_role;
insert into entitlements (user_id, tier, billing_interval, current_period_end) values (:'owner', 'creator_studio', 'monthly', now() + interval '30 days');
insert into orders (id, user_id, kind, item_id, amount_cents, status, utm_source, utm_medium, utm_campaign) values ('cs_test_1', :'owner', 'subscription', 'creator_studio', 3499, 'paid', 'tiktok', 'referral', 'blackwell_smokesesh_launch');
insert into billing_events values ('evt_test_1', 'checkout.session.completed');
select t.fails($$insert into billing_events values ('evt_test_1', 'checkout.session.completed')$$, 'duplicate webhook event id is rejected by the unique key');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', :'alice', false);
select t.ok((select count(*) from entitlements) = 0 and (select count(*) from orders) = 0, 'users cannot see other users billing rows');
select set_config('request.jwt.claim.sub', :'owner', false);
select t.ok((select count(*) from orders) = 1, 'owner sees their own order');
update rooms set slow_mode_ms = 5000 where slug = 'game-night';
select t.ok((select slow_mode_ms from rooms where slug = 'game-night') = 5000, 'Creator Studio unlocks slow mode');
update room_members set role = 'moderator' where room_id = :'pub' and user_id = :'outsider';
select t.ok((select count(*) from room_members where room_id = :'pub' and role = 'moderator') = 2, 'Creator Studio unlocks a second moderator');
reset role;

-- ---------- anonymous ----------
set role anon;
select t.fails($$select * from messages$$, 'anonymous visitors have no table access');
reset role;

select 'RLS_CHECKS_PASSED ' || count(*) from t.results;
