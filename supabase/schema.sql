-- =====================================================================
--  LAVO — Réservation des machines à laver de la résidence
--  À exécuter en entier dans Supabase > SQL Editor.
--
--  Toutes les règles sont vérifiées ICI (côté serveur), pas seulement
--  dans le site : impossible de tricher en bidouillant le navigateur.
--   • réservation ouverte sur 2 jours (aujourd'hui + demain)
--   • 1 seul créneau actif par étudiant
--   • déplacer / annuler son créneau : seulement jusqu'à la veille
--   • échanger avec quelqu'un : à tout moment avant le début des deux
--     créneaux, si l'autre accepte
--   • laisser tomber le jour même = possible (le créneau redevient libre),
--     mais pas de nouvelle réservation avant minuit (ouverture des
--     nouveaux créneaux)
--   • créneau H = lave-linge H→H+1 puis sèche-linge H+1→H+2
--     (21h = lavage seul, la buanderie ferme à 22h)
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- Réglages (à garder en phase avec src/config.js) ----------
create or replace function public.cfg_machines()  returns int language sql immutable as $$ select 2 $$;
create or replace function public.cfg_first_hour() returns int language sql immutable as $$ select 8 $$;
create or replace function public.cfg_last_hour()  returns int language sql immutable as $$ select 21 $$;
create or replace function public.cfg_window_days() returns int language sql immutable as $$ select 2 $$;

-- ---------- Tables ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users on delete cascade,
  first_name  text not null,
  last_name   text not null,
  room        text not null check (room ~ '^[0-9]{3}$'), -- étage + numéro, ex. 301
  status      text not null default 'pending' check (status in ('pending','approved','rejected','banned')),
  is_admin    boolean not null default false,
  lang        text not null default 'fr' check (lang in ('fr','en','ar','ro')),
  created_at  timestamptz not null default now()
);

create table if not exists public.bookings (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles on delete cascade,
  machine     smallint not null,
  slot_date   date not null,
  slot_hour   smallint not null,
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  -- booked = réservé · cancelled = annulé à temps · released = libéré le jour même
  status      text not null default 'booked' check (status in ('booked','cancelled','released')),
  released_at timestamptz,
  created_at  timestamptz not null default now()
);
create unique index if not exists bookings_slot_unique on public.bookings (machine, slot_date, slot_hour) where status = 'booked';
create index if not exists bookings_user_idx on public.bookings (user_id);
create index if not exists bookings_date_idx on public.bookings (slot_date);

create table if not exists public.swap_requests (
  id            uuid primary key default gen_random_uuid(),
  from_booking  uuid not null references public.bookings on delete cascade,
  to_booking    uuid not null references public.bookings on delete cascade,
  from_user     uuid not null references public.profiles on delete cascade,
  to_user       uuid not null references public.profiles on delete cascade,
  status        text not null default 'pending' check (status in ('pending','accepted','declined','cancelled','expired')),
  created_at    timestamptz not null default now(),
  responded_at  timestamptz
);
create unique index if not exists swap_pending_unique on public.swap_requests (from_booking, to_booking) where status = 'pending';

-- « Viens récupérer ton linge » envoyé par un autre étudiant
create table if not exists public.pings (
  id          uuid primary key default gen_random_uuid(),
  booking_id  uuid not null references public.bookings on delete cascade,
  from_user   uuid references public.profiles on delete set null,
  to_user     uuid not null references public.profiles on delete cascade,
  kind        text not null check (kind in ('washer','dryer')),
  created_at  timestamptz not null default now()
);

create table if not exists public.push_subscriptions (
  endpoint    text primary key,
  user_id     uuid not null references public.profiles on delete cascade,
  p256dh      text not null,
  auth        text not null,
  created_at  timestamptz not null default now()
);

-- File d'attente lue par l'Edge Function send-notifications
create table if not exists public.notification_queue (
  id          bigserial primary key,
  user_id     uuid not null references public.profiles on delete cascade,
  kind        text not null,
  payload     jsonb not null default '{}',
  created_at  timestamptz not null default now(),
  sent_at     timestamptz
);
create index if not exists notification_queue_pending on public.notification_queue (created_at) where sent_at is null;

-- Pour ne jamais envoyer deux fois le même rappel
create table if not exists public.reminder_log (
  booking_id  uuid not null references public.bookings on delete cascade,
  kind        text not null,
  primary key (booking_id, kind)
);

-- ---------- Helpers ----------
create or replace function public.local_today() returns date
language sql stable as $$ select (now() at time zone 'Africa/Algiers')::date $$;

create or replace function public.slot_start(d date, h int) returns timestamptz
language sql stable as $$ select (d + make_time(h, 0, 0)) at time zone 'Africa/Algiers' $$;

create or replace function public.me_approved() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'approved')
$$;

create or replace function public.me_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'approved' and is_admin)
$$;

create or replace function public.check_slot(p_machine int, p_date date, p_hour int) returns void
language plpgsql stable as $$
begin
  if p_machine not between 1 and cfg_machines() or p_hour not between cfg_first_hour() and cfg_last_hour() then
    raise exception 'invalid_slot';
  end if;
  if p_date < local_today() or p_date > local_today() + (cfg_window_days() - 1) then
    raise exception 'outside_window';
  end if;
  if slot_start(p_date, p_hour) <= now() then
    raise exception 'slot_past';
  end if;
end $$;

create or replace function public.slot_end(d date, h int) returns timestamptz
language sql stable as $$
  select slot_start(d, h) + case when h >= cfg_last_hour() then interval '1 hour' else interval '2 hours' end
$$;

-- ---------- Création automatique du profil à l'inscription ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, first_name, last_name, room, lang)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'first_name', ''),
    coalesce(new.raw_user_meta_data->>'last_name', ''),
    regexp_replace(coalesce(new.raw_user_meta_data->>'room', ''), '[^0-9]', '', 'g'),
    case when new.raw_user_meta_data->>'lang' in ('fr','en','ar','ro') then new.raw_user_meta_data->>'lang' else 'fr' end
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- =====================================================================
--  ACTIONS ÉTUDIANT (RPC)
-- =====================================================================

create or replace function public.book_slot(p_machine int, p_date date, p_hour int) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not me_approved() then raise exception 'not_approved'; end if;
  perform 1 from profiles where id = auth.uid() for update; -- évite le double-clic simultané
  perform check_slot(p_machine, p_date, p_hour);
  if exists (select 1 from bookings where user_id = auth.uid() and status = 'booked' and ends_at > now()) then
    raise exception 'already_booked';
  end if;
  -- A laissé tomber un créneau aujourd'hui → attendre minuit (nouveaux créneaux)
  if exists (select 1 from bookings where user_id = auth.uid() and status = 'released'
             and (released_at at time zone 'Africa/Algiers')::date = local_today()) then
    raise exception 'released_wait';
  end if;
  begin
    insert into bookings (user_id, machine, slot_date, slot_hour, starts_at, ends_at)
    values (auth.uid(), p_machine, p_date, p_hour, slot_start(p_date, p_hour), slot_end(p_date, p_hour))
    returning id into v_id;
  exception when unique_violation then
    raise exception 'slot_taken';
  end;
  return v_id;
end $$;

create or replace function public.move_booking(p_machine int, p_date date, p_hour int) returns void
language plpgsql security definer set search_path = public as $$
declare b bookings;
begin
  if not me_approved() then raise exception 'not_approved'; end if;
  select * into b from bookings where user_id = auth.uid() and status = 'booked' and ends_at > now() for update;
  if not found then raise exception 'no_booking'; end if;
  if b.slot_date <= local_today() then raise exception 'change_locked'; end if;
  perform check_slot(p_machine, p_date, p_hour);
  begin
    update bookings set machine = p_machine, slot_date = p_date, slot_hour = p_hour,
      starts_at = slot_start(p_date, p_hour), ends_at = slot_end(p_date, p_hour)
    where id = b.id;
  exception when unique_violation then
    raise exception 'slot_taken';
  end;
  delete from reminder_log where booking_id = b.id;
  update swap_requests set status = 'expired', responded_at = now()
    where status = 'pending' and (from_booking = b.id or to_booking = b.id);
end $$;

-- Retourne 'cancelled' (la veille, sans pénalité) ou 'released' (le jour même)
create or replace function public.release_booking() returns text
language plpgsql security definer set search_path = public as $$
declare b bookings; v text;
begin
  select * into b from bookings where user_id = auth.uid() and status = 'booked' and ends_at > now() for update;
  if not found then raise exception 'no_booking'; end if;
  if b.starts_at <= now() then raise exception 'slot_started'; end if;
  v := case when b.slot_date > local_today() then 'cancelled' else 'released' end;
  update bookings set status = v, released_at = now() where id = b.id;
  update swap_requests set status = 'expired', responded_at = now()
    where status = 'pending' and (from_booking = b.id or to_booking = b.id);
  return v;
end $$;

create or replace function public.request_swap(p_target uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m bookings; t bookings; me profiles;
begin
  if not me_approved() then raise exception 'not_approved'; end if;
  select * into me from profiles where id = auth.uid();
  select * into m from bookings where user_id = auth.uid() and status = 'booked' and ends_at > now();
  if not found then raise exception 'no_booking'; end if;
  select * into t from bookings where id = p_target and status = 'booked';
  if not found or t.user_id = auth.uid() then raise exception 'swap_invalid'; end if;
  -- Échange possible même le jour même, tant qu'aucun des deux créneaux n'a commencé
  if m.starts_at <= now() or t.starts_at <= now() then raise exception 'swap_locked'; end if;
  if exists (select 1 from swap_requests where from_booking = m.id and to_booking = t.id and status = 'pending') then
    raise exception 'swap_exists';
  end if;
  insert into swap_requests (from_booking, to_booking, from_user, to_user) values (m.id, t.id, auth.uid(), t.user_id);
  insert into notification_queue (user_id, kind, payload) values (t.user_id, 'swap_request', jsonb_build_object(
    'name', me.first_name, 'room', me.room,
    'their_hour', m.slot_hour, 'their_machine', m.machine,
    'your_hour', t.slot_hour, 'your_machine', t.machine));
end $$;

create or replace function public.respond_swap(p_id uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare s swap_requests; a bookings; b bookings; me profiles;
begin
  select * into s from swap_requests where id = p_id and to_user = auth.uid() and status = 'pending' for update;
  if not found then raise exception 'swap_invalid'; end if;
  select * into me from profiles where id = auth.uid();

  if not p_accept then
    update swap_requests set status = 'declined', responded_at = now() where id = s.id;
    insert into notification_queue (user_id, kind, payload)
      values (s.from_user, 'swap_declined', jsonb_build_object('name', me.first_name));
    return;
  end if;

  select * into a from bookings where id = s.from_booking for update;
  select * into b from bookings where id = s.to_booking for update;
  if a.status <> 'booked' or b.status <> 'booked' or a.user_id <> s.from_user or b.user_id <> s.to_user then
    update swap_requests set status = 'expired', responded_at = now() where id = s.id;
    raise exception 'swap_invalid';
  end if;
  if a.starts_at <= now() or b.starts_at <= now() then raise exception 'swap_locked'; end if;

  update bookings set user_id = case when id = a.id then s.to_user else s.from_user end where id in (a.id, b.id);
  delete from reminder_log where booking_id in (a.id, b.id);
  update swap_requests set status = 'accepted', responded_at = now() where id = s.id;
  update swap_requests set status = 'expired', responded_at = now()
    where status = 'pending' and id <> s.id
      and (from_booking in (a.id, b.id) or to_booking in (a.id, b.id));
  insert into notification_queue (user_id, kind, payload) values (s.from_user, 'swap_accepted',
    jsonb_build_object('name', me.first_name, 'hour', b.slot_hour, 'machine', b.machine));
end $$;

create or replace function public.cancel_swap(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update swap_requests set status = 'cancelled', responded_at = now()
    where id = p_id and from_user = auth.uid() and status = 'pending';
end $$;

-- « Viens chercher ton linge » — limité à 1 rappel / 10 min / machine
create or replace function public.send_ping(p_booking uuid, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
declare b bookings; v_room text;
begin
  if not me_approved() then raise exception 'not_approved'; end if;
  if p_kind not in ('washer','dryer') then raise exception 'ping_invalid'; end if;
  select * into b from bookings where id = p_booking and status = 'booked';
  if not found or b.user_id = auth.uid() then raise exception 'ping_invalid'; end if;
  if now() < b.starts_at + interval '30 minutes' or now() > b.ends_at + interval '4 hours' then
    raise exception 'ping_invalid';
  end if;
  if exists (select 1 from pings where booking_id = p_booking and kind = p_kind and created_at > now() - interval '10 minutes') then
    raise exception 'ping_too_soon';
  end if;
  select room into v_room from profiles where id = auth.uid();
  insert into pings (booking_id, from_user, to_user, kind) values (p_booking, auth.uid(), b.user_id, p_kind);
  insert into notification_queue (user_id, kind, payload)
    values (b.user_id, 'ping_' || p_kind, jsonb_build_object('machine', b.machine, 'room', v_room));
end $$;

create or replace function public.set_my_lang(p_lang text) returns void
language sql security definer set search_path = public as $$
  update profiles set lang = p_lang where id = auth.uid() and p_lang in ('fr','en','ar','ro')
$$;

create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_approved'; end if;
  insert into push_subscriptions (endpoint, user_id, p256dh, auth)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

create or replace function public.remove_push_subscription(p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from push_subscriptions where endpoint = p_endpoint and user_id = auth.uid()
$$;

-- =====================================================================
--  ACTIONS ADMIN
-- =====================================================================

create or replace function public.admin_set_status(p_user uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not me_admin() then raise exception 'not_admin'; end if;
  if p_status not in ('pending','approved','rejected','banned') then raise exception 'invalid'; end if;
  update profiles set status = p_status where id = p_user;
  if p_status in ('rejected','banned') then
    update bookings set status = 'cancelled' where user_id = p_user and status = 'booked' and ends_at > now();
  end if;
end $$;

create or replace function public.admin_set_admin(p_user uuid, p_value boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not me_admin() then raise exception 'not_admin'; end if;
  if p_user = auth.uid() then raise exception 'cannot_self'; end if;
  update profiles set is_admin = p_value where id = p_user;
end $$;

-- L'étudiant a oublié son mot de passe → l'admin lui en donne un nouveau
create or replace function public.admin_reset_password(p_user uuid, p_password text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not me_admin() then raise exception 'not_admin'; end if;
  if length(p_password) < 6 then raise exception 'weak_password'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
    where id = p_user;
end $$;

create or replace function public.admin_delete_user(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not me_admin() then raise exception 'not_admin'; end if;
  if p_user = auth.uid() then raise exception 'cannot_self'; end if;
  delete from auth.users where id = p_user;
end $$;

create or replace function public.admin_cancel_booking(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b bookings;
begin
  if not me_admin() then raise exception 'not_admin'; end if;
  update bookings set status = 'cancelled' where id = p_id and status = 'booked' returning * into b;
  if found then
    insert into notification_queue (user_id, kind, payload)
      values (b.user_id, 'admin_cancel', jsonb_build_object('hour', b.slot_hour, 'machine', b.machine));
  end if;
end $$;

-- =====================================================================
--  NOTIFICATIONS (appelé chaque minute par l'Edge Function)
--  Rappels : 5 min avant le début · 5 min avant la fin du lavage
--            · 5 min avant la fin du séchage
-- =====================================================================
create or replace function public.claim_notifications()
returns table (id bigint, user_id uuid, kind text, payload jsonb, lang text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  with due as (
    select b.id as booking_id, r.kind
    from bookings b
    cross join lateral (values
      ('start',    b.starts_at - interval '5 minutes'),
      ('wash_end', b.starts_at + interval '55 minutes'),
      ('dry_end',  b.starts_at + interval '115 minutes')
    ) as r(kind, at)
    where b.status = 'booked'
      and b.starts_at between now() - interval '3 hours' and now() + interval '1 hour'
      and now() >= r.at and now() < r.at + interval '10 minutes'
      and not (r.kind = 'dry_end' and b.slot_hour >= cfg_last_hour())
  ), ins as (
    insert into reminder_log (booking_id, kind)
    select booking_id, kind from due
    on conflict do nothing
    returning booking_id, kind
  )
  insert into notification_queue (user_id, kind, payload)
  select b.user_id, 'reminder_' || ins.kind,
         jsonb_build_object('machine', b.machine, 'hour', b.slot_hour, 'last', b.slot_hour >= cfg_last_hour())
  from ins join bookings b on b.id = ins.booking_id;

  return query
  with c as (
    update notification_queue q set sent_at = now()
    where q.sent_at is null and q.created_at > now() - interval '30 minutes'
    returning q.id, q.user_id, q.kind, q.payload
  )
  select c.id, c.user_id, c.kind, c.payload, p.lang from c join profiles p on p.id = c.user_id;
end $$;

-- =====================================================================
--  SÉCURITÉ (Row Level Security)
-- =====================================================================
alter table public.profiles           enable row level security;
alter table public.bookings           enable row level security;
alter table public.swap_requests      enable row level security;
alter table public.pings              enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.notification_queue enable row level security;
alter table public.reminder_log       enable row level security;

drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select
  using (id = auth.uid() or public.me_approved());

drop policy if exists "bookings read" on public.bookings;
create policy "bookings read" on public.bookings for select
  using (public.me_approved());

drop policy if exists "swaps read" on public.swap_requests;
create policy "swaps read" on public.swap_requests for select
  using (from_user = auth.uid() or to_user = auth.uid() or public.me_admin());

drop policy if exists "pings read" on public.pings;
create policy "pings read" on public.pings for select
  using (to_user = auth.uid() or from_user = auth.uid());

-- Aucune écriture directe : tout passe par les fonctions ci-dessus.
-- notification_queue / reminder_log / push_subscriptions : aucun accès client.

revoke execute on function public.claim_notifications() from public, anon, authenticated;
grant execute on function public.claim_notifications() to service_role;

-- Temps réel (le planning se met à jour tout seul chez tout le monde)
do $$
begin
  begin alter publication supabase_realtime add table public.bookings; exception when others then null; end;
  begin alter publication supabase_realtime add table public.swap_requests; exception when others then null; end;
  begin alter publication supabase_realtime add table public.pings; exception when others then null; end;
end $$;

-- =====================================================================
--  APRÈS TA PROPRE INSCRIPTION SUR LE SITE, deviens admin :
--  update public.profiles set status = 'approved', is_admin = true
--  where room = 'TA-CHAMBRE' and first_name = 'Yacine';
-- =====================================================================

-- =====================================================================
grant usage on schema public to anon, authenticated, service_role;

-- Lecture pour les étudiants connectés (filtrée par les policies RLS)
grant select on public.profiles, public.bookings, public.swap_requests, public.pings to authenticated;

-- Actions du site (toutes vérifient les règles côté serveur)
grant execute on function
  public.me_approved(),
  public.me_admin(),
  public.book_slot(int, date, int),
  public.move_booking(int, date, int),
  public.release_booking(),
  public.request_swap(uuid),
  public.respond_swap(uuid, boolean),
  public.cancel_swap(uuid),
  public.send_ping(uuid, text),
  public.set_my_lang(text),
  public.save_push_subscription(text, text, text),
  public.remove_push_subscription(text),
  public.admin_set_status(uuid, text),
  public.admin_set_admin(uuid, boolean),
  public.admin_reset_password(uuid, text),
  public.admin_delete_user(uuid),
  public.admin_cancel_booking(uuid)
to authenticated;

-- Fonction de notifications (Edge Function, clé serveur)
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on function public.claim_notifications() to service_role;
revoke execute on function public.claim_notifications() from public, anon, authenticated;
