-- SmokeSesh core schema for a DEDICATED SmokeSesh Supabase project.
-- NOT APPLIED anywhere. Never apply to the CLEAN SOCIAL / SoCleanSocial project.
-- Tested locally against PostgreSQL 16 with an auth.uid() shim: see test/rls.test.js.
--
-- Security model
--   * Row-level security on every table. Clients use the `authenticated` role only.
--   * Billing tables (orders, entitlements, billing_events) are written only by the server's
--     service role from verified webhooks. Clients can read their own rows and nothing else.
--   * Private rooms: membership comes only from an accepted invitation (accept_invitation()).
--   * Basic safety (block, report, remove/mute/ban in your own room) is never gated by billing.

create extension if not exists pgcrypto;

-- ---------- tables ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 32),
  age_confirmed_13_plus boolean not null check (age_confirmed_13_plus),
  created_at timestamptz not null default now()
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,64}$'),
  name text not null check (char_length(name) between 3 and 48),
  description text not null default '' check (char_length(description) <= 160),
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  slow_mode_ms integer not null default 0 check (slow_mode_ms between 0 and 300000),
  blocked_terms text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table public.room_members (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'moderator', 'member')),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table public.room_invitations (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  inviter_id uuid not null references public.profiles(id) on delete cascade,
  invitee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'revoked')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (inviter_id <> invitee_id)
);
create unique index one_pending_invite on public.room_invitations (room_id, invitee_id) where status = 'pending';

create table public.room_bans (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table public.room_mutes (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  muted_until timestamptz not null,
  primary key (room_id, user_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  removed boolean not null default false,
  hidden_pending_review boolean not null default false
);
create index messages_room_time on public.messages (room_id, created_at desc);
create index messages_author_time on public.messages (author_id, created_at desc);

create table public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  message_id uuid not null references public.messages(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('spam','harassment','hate','sexual_content','violence','self_harm','impersonation','copyright','minor_safety','other')),
  details text not null default '' check (char_length(details) <= 500),
  status text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  created_at timestamptz not null default now()
);
create unique index one_open_report_per_reporter on public.reports (message_id, reporter_id) where status = 'open';

create table public.moderation_log (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null, -- null = system
  action text not null,
  message_id uuid,
  target_user_id uuid,
  reason text not null default '',
  created_at timestamptz not null default now()
);

-- Billing (service role writes only; test mode until the owner approves a brand-scoped processor)
create table public.orders (
  id text primary key,                         -- processor checkout session id
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('subscription', 'product')),
  item_id text not null,
  amount_cents integer not null check (amount_cents >= 0),
  status text not null check (status in ('open', 'paid', 'failed', 'canceled', 'refunded')),
  livemode boolean not null default false,
  utm_source text, utm_medium text, utm_campaign text, referral_code text, promo_code text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.entitlements (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  tier text not null default 'free' check (tier in ('free', 'community_plus', 'creator_studio')),
  billing_interval text check (billing_interval in ('weekly', 'monthly')),
  products text[] not null default '{}',
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.billing_events (
  event_id text primary key,                   -- idempotency: duplicate deliveries hit the unique key
  type text not null,
  received_at timestamptz not null default now()
);

-- ---------- helper functions (security definer, fixed search_path, no recursion through RLS) ----------
create function public.room_role(p_room uuid, p_user uuid default auth.uid()) returns text
language sql stable security definer set search_path = public as $$
  select role from public.room_members where room_id = p_room and user_id = p_user
$$;

create function public.is_banned(p_room uuid, p_user uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.room_bans where room_id = p_room and user_id = p_user)
$$;

create function public.can_read_room(p_room uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and not public.is_banned(p_room) and exists (
    select 1 from public.rooms r where r.id = p_room
      and (r.visibility = 'public' or public.room_role(p_room) is not null))
$$;

create function public.is_room_mod(p_room uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.room_role(p_room) in ('owner', 'moderator'), false)
$$;

create function public.has_feature(p_feature text, p_user uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when p_feature in ('chat.public_rooms','chat.private_rooms_by_invitation','rooms.create','safety.block','safety.report','accessibility.all','moderation.basic') then true
    when p_feature = 'moderation.advanced' then exists (select 1 from public.entitlements e where e.user_id = p_user and e.tier = 'creator_studio'
      and (e.current_period_end is null or e.current_period_end > now()))
    else false end
$$;

create function public.moderator_count(p_room uuid) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.room_members where room_id = p_room and role = 'moderator'
$$;

-- ---------- triggers ----------
create function public.rooms_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.room_members (room_id, user_id, role) values (new.id, new.owner_id, 'owner');
  insert into public.moderation_log (room_id, actor_id, action) values (new.id, new.owner_id, 'room_created');
  return new;
end $$;
create trigger rooms_after_insert after insert on public.rooms for each row execute function public.rooms_after_insert();

-- Spam controls enforced in the database: 5 messages / 10 s per user per room, 30 s duplicate guard,
-- slow mode, blocked terms and mutes. These cannot be bypassed by calling the API directly.
create function public.messages_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare r public.rooms; recent int; last_at timestamptz;
begin
  select * into r from public.rooms where id = new.room_id;
  new.body := btrim(regexp_replace(new.body, '[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F‪-‮⁦-⁩]', '', 'g'));
  new.created_at := now(); new.removed := false; new.hidden_pending_review := false;
  if exists (select 1 from public.room_mutes where room_id = new.room_id and user_id = new.author_id and muted_until > now()) then
    raise exception 'You are muted in this room' using errcode = '42501';
  end if;
  if exists (select 1 from unnest(r.blocked_terms) t where position(t in lower(new.body)) > 0) then
    raise exception 'Message contains a term blocked in this room' using errcode = '22023';
  end if;
  select count(*), max(created_at) into recent, last_at from public.messages
    where room_id = new.room_id and author_id = new.author_id and created_at > now() - interval '10 seconds';
  if recent >= 5 then raise exception 'You are sending messages too fast' using errcode = 'P0429'; end if;
  if r.slow_mode_ms > 0 and exists (select 1 from public.messages where room_id = new.room_id and author_id = new.author_id
      and created_at > now() - make_interval(secs => r.slow_mode_ms / 1000.0)) then
    raise exception 'Slow mode is on in this room' using errcode = 'P0429';
  end if;
  if exists (select 1 from public.messages where room_id = new.room_id and author_id = new.author_id
      and created_at > now() - interval '30 seconds' and lower(body) = lower(new.body)) then
    raise exception 'Duplicate message: wait before repeating yourself' using errcode = 'P0429';
  end if;
  return new;
end $$;
create trigger messages_before_insert before insert on public.messages for each row execute function public.messages_before_insert();

-- Three distinct open reports hide a message pending moderator review.
create function public.reports_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.moderation_log (room_id, actor_id, action, message_id, reason) values (new.room_id, new.reporter_id, 'report_filed', new.message_id, new.reason);
  if (select count(distinct reporter_id) from public.reports where message_id = new.message_id and status = 'open') >= 3 then
    update public.messages set hidden_pending_review = true where id = new.message_id and not hidden_pending_review;
    if found then insert into public.moderation_log (room_id, actor_id, action, message_id) values (new.room_id, null, 'auto_hidden_pending_review', new.message_id); end if;
  end if;
  return new;
end $$;
create trigger reports_after_insert after insert on public.reports for each row execute function public.reports_after_insert();

-- Premium room settings (slow mode, blocked terms) need Creator Studio; checked in the database.
create function public.rooms_before_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.slow_mode_ms is distinct from old.slow_mode_ms or new.blocked_terms is distinct from old.blocked_terms)
     and not public.has_feature('moderation.advanced', old.owner_id) then
    raise exception 'Creator Studio feature' using errcode = 'P0402';
  end if;
  if new.owner_id <> old.owner_id or new.id <> old.id then raise exception 'Immutable column' using errcode = '42501'; end if;
  return new;
end $$;
create trigger rooms_before_update before update on public.rooms for each row execute function public.rooms_before_update();

-- ---------- RPCs ----------
create function public.respond_to_invitation(p_invitation uuid, p_accept boolean) returns public.room_invitations
language plpgsql security definer set search_path = public as $$
declare inv public.room_invitations;
begin
  select * into inv from public.room_invitations where id = p_invitation and invitee_id = auth.uid() for update;
  if not found then raise exception 'Invitation not found' using errcode = 'P0404'; end if;
  if inv.status <> 'pending' then raise exception 'Invitation already %', inv.status using errcode = 'P0409'; end if;
  if p_accept and public.is_banned(inv.room_id) then raise exception 'You are banned from this room' using errcode = '42501'; end if;
  update public.room_invitations set status = case when p_accept then 'accepted' else 'declined' end, responded_at = now()
    where id = p_invitation returning * into inv;
  if p_accept then insert into public.room_members (room_id, user_id, role) values (inv.room_id, inv.invitee_id, 'member') on conflict do nothing; end if;
  return inv;
end $$;

create function public.moderate(p_room uuid, p_action text, p_message uuid default null, p_target uuid default null,
  p_reason text default '', p_minutes integer default 10) returns public.moderation_log
language plpgsql security definer set search_path = public as $$
declare row public.moderation_log; target_role text;
begin
  if not public.is_room_mod(p_room) then raise exception 'Moderators only' using errcode = '42501'; end if;
  if p_target is not null then
    target_role := public.room_role(p_room, p_target);
    if target_role = 'owner' then raise exception 'The room owner cannot be moderated' using errcode = '42501'; end if;
    if target_role = 'moderator' and public.room_role(p_room) <> 'owner' then raise exception 'Only the owner can moderate a moderator' using errcode = '42501'; end if;
  end if;
  case p_action
    when 'remove_message' then update public.messages set removed = true where id = p_message and room_id = p_room;
    when 'restore_message' then update public.messages set removed = false, hidden_pending_review = false where id = p_message and room_id = p_room;
    when 'mute' then insert into public.room_mutes values (p_room, p_target, now() + make_interval(mins => least(greatest(p_minutes, 1), 10080)))
                     on conflict (room_id, user_id) do update set muted_until = excluded.muted_until;
    when 'ban' then insert into public.room_bans (room_id, user_id) values (p_room, p_target) on conflict do nothing;
                    delete from public.room_members where room_id = p_room and user_id = p_target;
    when 'unban' then delete from public.room_bans where room_id = p_room and user_id = p_target;
    when 'dismiss_report' then null;
    else raise exception 'Unknown action' using errcode = '22023';
  end case;
  if p_message is not null then
    update public.reports set status = case when p_action = 'dismiss_report' then 'dismissed' else 'actioned' end
      where message_id = p_message and room_id = p_room and status = 'open';
  end if;
  insert into public.moderation_log (room_id, actor_id, action, message_id, target_user_id, reason)
    values (p_room, auth.uid(), p_action, p_message, p_target, left(coalesce(p_reason, ''), 300)) returning * into row;
  return row;
end $$;

-- ---------- row-level security ----------
alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.room_invitations enable row level security;
alter table public.room_bans enable row level security;
alter table public.room_mutes enable row level security;
alter table public.messages enable row level security;
alter table public.user_blocks enable row level security;
alter table public.reports enable row level security;
alter table public.moderation_log enable row level security;
alter table public.orders enable row level security;
alter table public.entitlements enable row level security;
alter table public.billing_events enable row level security;

create policy profiles_read on public.profiles for select to authenticated using (true);
create policy profiles_insert_self on public.profiles for insert to authenticated with check (id = auth.uid());
create policy profiles_update_self on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy rooms_read on public.rooms for select to authenticated using (public.can_read_room(id));
create policy rooms_create on public.rooms for insert to authenticated with check (owner_id = auth.uid());
create policy rooms_owner_update on public.rooms for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy rooms_owner_delete on public.rooms for delete to authenticated using (owner_id = auth.uid());

create policy members_read on public.room_members for select to authenticated using (public.can_read_room(room_id));
-- Self-join is only possible for PUBLIC rooms you are not banned from, and only as a plain member.
create policy members_join_public on public.room_members for insert to authenticated with check (
  user_id = auth.uid() and role = 'member' and not public.is_banned(room_id)
  and exists (select 1 from public.rooms r where r.id = room_id and r.visibility = 'public'));
create policy members_leave_or_mod_remove on public.room_members for delete to authenticated using (
  (user_id = auth.uid() and role <> 'owner') or (public.room_role(room_id) = 'owner' and role <> 'owner'));
-- Owners appoint moderators. A second moderator needs Creator Studio.
create policy members_owner_set_role on public.room_members for update to authenticated
  using (public.room_role(room_id) = 'owner' and role <> 'owner')
  with check (role in ('member', 'moderator') and (role = 'member' or public.has_feature('moderation.advanced')
    or public.moderator_count(room_id) = 0));

create policy invites_read on public.room_invitations for select to authenticated using (invitee_id = auth.uid() or public.is_room_mod(room_id));
create policy invites_create on public.room_invitations for insert to authenticated with check (
  inviter_id = auth.uid() and status = 'pending' and public.is_room_mod(room_id)
  and public.room_role(room_id, invitee_id) is null and not public.is_banned(room_id, invitee_id)
  and not exists (select 1 from public.user_blocks b where (b.blocker_id = invitee_id and b.blocked_id = auth.uid())
                                                     or (b.blocker_id = auth.uid() and b.blocked_id = invitee_id)));
create policy invites_revoke on public.room_invitations for update to authenticated
  using (public.is_room_mod(room_id) and status = 'pending') with check (status = 'revoked');

create policy bans_mod_read on public.room_bans for select to authenticated using (public.is_room_mod(room_id) or user_id = auth.uid());
create policy mutes_mod_read on public.room_mutes for select to authenticated using (public.is_room_mod(room_id) or user_id = auth.uid());

create policy messages_read on public.messages for select to authenticated using (
  public.can_read_room(room_id)
  and not exists (select 1 from public.user_blocks b where b.blocker_id = auth.uid() and b.blocked_id = author_id)
  and ((not removed and not hidden_pending_review) or public.is_room_mod(room_id)));
create policy messages_post on public.messages for insert to authenticated with check (
  author_id = auth.uid() and public.room_role(room_id) is not null and not public.is_banned(room_id));

create policy blocks_own on public.user_blocks for all to authenticated using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

create policy reports_create on public.reports for insert to authenticated with check (
  reporter_id = auth.uid() and status = 'open' and public.can_read_room(room_id)
  and exists (select 1 from public.messages m where m.id = message_id and m.room_id = reports.room_id and m.author_id <> auth.uid()));
create policy reports_read on public.reports for select to authenticated using (reporter_id = auth.uid() or public.is_room_mod(room_id));

create policy modlog_read on public.moderation_log for select to authenticated using (public.is_room_mod(room_id));

-- Billing: read-only to the owner of the rows; no client writes at all.
create policy orders_read_own on public.orders for select to authenticated using (user_id = auth.uid());
create policy entitlements_read_own on public.entitlements for select to authenticated using (user_id = auth.uid());
-- billing_events: no policies -> no client access.

revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on public.orders, public.entitlements, public.billing_events, public.moderation_log,
  public.room_bans, public.room_mutes from authenticated;
revoke all on public.billing_events from authenticated; -- server-only idempotency store
-- Messages and reports have no UPDATE policy: edits to moderation state go through moderate() only.
revoke update on public.messages, public.reports from authenticated;
revoke execute on all functions in schema public from public, anon;
grant execute on function public.respond_to_invitation(uuid, boolean), public.moderate(uuid, text, uuid, uuid, text, integer),
  public.can_read_room(uuid), public.is_room_mod(uuid), public.room_role(uuid, uuid), public.is_banned(uuid, uuid),
  public.has_feature(text, uuid), public.moderator_count(uuid) to authenticated;

-- The server (service role) owns billing writes; Supabase grants this by default, stated here for portability.
grant all on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;
