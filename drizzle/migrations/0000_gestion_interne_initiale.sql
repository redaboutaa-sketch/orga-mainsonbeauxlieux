-- Rôles
create type public.app_role as enum ('admin', 'collaborateur');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  first_name text not null default '',
  job_title text not null default 'Fonction à définir',
  schedule text not null default '',
  weekly_hours numeric not null default 35,
  work_days int[] not null default '{1,2,3,4,5}',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);
create table public.bootstrap_config (
  id boolean primary key default true check (id),
  first_admin_email text not null
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
grant all on public.bootstrap_config to service_role;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.bootstrap_config enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
create or replace function public.is_member()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active)
$$;
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p join public.user_roles r on r.user_id = p.id
                 where p.id = auth.uid() and p.active and r.role = 'admin')
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
revoke execute on function public.is_member() from public, anon;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
grant execute on function public.is_member() to authenticated, service_role;
grant execute on function public.is_admin() to authenticated, service_role;

create policy "Lecture des profils par l'équipe" on public.profiles for select to authenticated
  using ((select public.is_member()) or id = (select auth.uid()));
create policy "Modification du profil" on public.profiles for update to authenticated
  using ((select public.is_admin()) or (id = (select auth.uid()) and (select public.is_member())))
  with check ((select public.is_admin()) or id = (select auth.uid()));
create policy "Lecture des rôles par l'équipe" on public.user_roles for select to authenticated
  using ((select public.is_member()) or user_id = (select auth.uid()));

-- Notifications et historique
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  kind text not null,
  title text not null,
  body text not null default '',
  link text not null default '/tableau-de-bord',
  ref uuid,
  read boolean not null default false,
  at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, at desc);
create table public.activity_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  action text not null,
  detail text not null default '',
  at timestamptz not null default now()
);
create index activity_log_user_idx on public.activity_log (user_id, at desc);
grant select, update, delete on public.notifications to authenticated;
grant all on public.notifications to service_role;
grant select on public.activity_log to authenticated;
grant all on public.activity_log to service_role;
alter table public.notifications enable row level security;
alter table public.activity_log enable row level security;
create policy "Mes notifications" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "Marquer mes notifications" on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Supprimer mes notifications" on public.notifications for delete to authenticated using (user_id = (select auth.uid()));
create policy "Lecture de l'historique" on public.activity_log for select to authenticated
  using ((select public.is_admin()) or (user_id = (select auth.uid()) and (select public.is_member())));

create or replace function public._notify(_user uuid, _kind text, _title text, _body text, _link text, _ref uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if _user is null or _user = auth.uid() then return; end if;
  insert into public.notifications (user_id, kind, title, body, link, ref) values (_user, _kind, _title, coalesce(_body, ''), _link, _ref);
end $$;
create or replace function public._notify_admins(_kind text, _title text, _body text, _link text, _ref uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select p.id from public.profiles p join public.user_roles ur on ur.user_id = p.id where p.active and ur.role = 'admin' loop
    perform public._notify(r.id, _kind, _title, _body, _link, _ref);
  end loop;
end $$;
create or replace function public._log(_action text, _detail text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.activity_log (user_id, action, detail) values (auth.uid(), _action, coalesce(_detail, ''));
end $$;
create or replace function public._my_name()
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select first_name from public.profiles where id = auth.uid()), 'Un collaborateur')
$$;
revoke execute on function public._notify(uuid, text, text, text, text, uuid) from public, anon, authenticated;
revoke execute on function public._notify_admins(text, text, text, text, uuid) from public, anon, authenticated;
revoke execute on function public._log(text, text) from public, anon, authenticated;
revoke execute on function public._my_name() from public, anon, authenticated;

-- Profils : création à l'inscription, protections
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, first_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'first_name', ''), initcap(split_part(new.email, '@', 1))))
  on conflict (id) do nothing;
  if lower(new.email) = (select lower(first_admin_email) from public.bootstrap_config limit 1)
     and not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict do nothing;
    update public.profiles set first_name = 'Nasser', job_title = 'Directeur de structure' where id = new.id;
  end if;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  new.id := old.id; new.created_at := old.created_at;
  if not public.is_admin() then
    new.job_title := old.job_title; new.schedule := old.schedule; new.weekly_hours := old.weekly_hours;
    new.work_days := old.work_days; new.active := old.active;
  elsif new.active is distinct from old.active then
    if old.id = auth.uid() then raise exception 'Vous ne pouvez pas désactiver votre propre compte.'; end if;
    perform public._log(case when new.active then 'Compte réactivé' else 'Compte désactivé' end, new.first_name);
  end if;
  return new;
end $$;
revoke execute on function public.profiles_guard() from public, anon, authenticated;
create trigger profiles_guard before update on public.profiles for each row execute function public.profiles_guard();

-- Référentiels
create table public.poles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tasks text[] not null default '{}'
);
create table public.settings (
  id text primary key default 'main',
  budget_monthly numeric not null default 0,
  reminder_hours int not null default 24,
  due_soon_days int not null default 2
);
grant select, insert, update, delete on public.poles, public.settings to authenticated;
grant all on public.poles, public.settings to service_role;
alter table public.poles enable row level security;
alter table public.settings enable row level security;
create policy "Lecture des pôles" on public.poles for select to authenticated using ((select public.is_member()));
create policy "Ajout des pôles" on public.poles for insert to authenticated with check ((select public.is_admin()));
create policy "Modification des pôles" on public.poles for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Suppression des pôles" on public.poles for delete to authenticated using ((select public.is_admin()));
create policy "Lecture des paramètres" on public.settings for select to authenticated using ((select public.is_member()));
create policy "Modification des paramètres" on public.settings for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Missions
create table public.missions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  pole_id uuid references public.poles(id) on delete set null,
  assignee_id uuid not null references public.profiles(id),
  associate_ids uuid[] not null default '{}',
  start_date date not null default current_date,
  due_date date not null default current_date,
  due_time text,
  estimated_minutes int not null default 0,
  priority text not null default 'normale' check (priority in ('basse','normale','haute','urgente')),
  instructions text not null default '',
  checklist jsonb not null default '[]',
  recurrence text not null default 'aucune' check (recurrence in ('aucune','quotidienne','hebdomadaire','mensuelle','personnalisee')),
  recurrence_days int,
  status text not null default 'a_faire' check (status in ('a_faire','en_cours','en_attente','validee','a_corriger','refusee','bloquee')),
  block_reason text,
  report text,
  time_spent_minutes int,
  links text,
  submitted_at timestamptz,
  submitted_by uuid,
  decided_at timestamptz,
  decided_by uuid,
  decision_note text,
  correction_count int not null default 0,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index missions_assignee_idx on public.missions (assignee_id, due_date);
create index missions_status_idx on public.missions (status);
create index missions_pole_idx on public.missions (pole_id);
grant select, insert, update, delete on public.missions to authenticated;
grant all on public.missions to service_role;
alter table public.missions enable row level security;
create policy "Lecture des missions par l'équipe" on public.missions for select to authenticated using ((select public.is_member()));
create policy "Création des missions" on public.missions for insert to authenticated with check ((select public.is_admin()));
create policy "Mise à jour des missions" on public.missions for update to authenticated
  using ((select public.is_admin()) or ((select public.is_member()) and (assignee_id = (select auth.uid()) or (select auth.uid()) = any (associate_ids))))
  with check ((select public.is_member()));
create policy "Annulation des missions" on public.missions for delete to authenticated using ((select public.is_admin()) and status <> 'validee');

create or replace function public.missions_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  admin boolean;
  mine boolean;
begin
  if uid is null then return new; end if;
  admin := public.is_admin();
  if tg_op = 'INSERT' then
    if not admin then raise exception 'Seuls les administrateurs peuvent créer une mission.'; end if;
    new.status := 'a_faire'; new.block_reason := null; new.report := null; new.time_spent_minutes := null; new.links := null;
    new.submitted_at := null; new.submitted_by := null; new.decided_at := null; new.decided_by := null;
    new.decision_note := null; new.correction_count := 0; new.created_by := uid; new.created_at := now();
    if new.due_date < new.start_date then new.due_date := new.start_date; end if;
    return new;
  end if;

  mine := (uid = old.assignee_id or uid = any (old.associate_ids));
  new.id := old.id; new.created_by := old.created_by; new.created_at := old.created_at;

  if new.status is distinct from old.status and new.status in ('validee', 'a_corriger', 'refusee') then
    if not admin then raise exception 'Seuls les administrateurs peuvent valider le travail.'; end if;
    if old.status <> 'en_attente' then raise exception 'Cette mission a déjà été traitée.'; end if;
    if uid = old.assignee_id or uid = old.submitted_by then raise exception 'Vous ne pouvez pas valider votre propre mission.'; end if;
    if new.status in ('a_corriger', 'refusee') and coalesce(btrim(new.decision_note), '') = '' then
      raise exception 'Le motif est obligatoire.';
    end if;
    new.decided_at := now(); new.decided_by := uid;
    new.correction_count := old.correction_count + (case when new.status = 'a_corriger' then 1 else 0 end);
    new.assignee_id := old.assignee_id; new.report := old.report; new.links := old.links;
    new.time_spent_minutes := old.time_spent_minutes; new.submitted_at := old.submitted_at; new.submitted_by := old.submitted_by;
    return new;
  end if;

  if new.status is distinct from old.status and new.status = 'en_attente' then
    if not mine then raise exception 'Seul un collaborateur de la mission peut la soumettre.'; end if;
    if old.status not in ('a_faire', 'en_cours', 'a_corriger', 'bloquee') then raise exception 'Cette mission ne peut plus être soumise.'; end if;
    if coalesce(btrim(new.report), '') = '' then raise exception 'Le compte rendu du travail réalisé est obligatoire.'; end if;
    new.submitted_at := now(); new.submitted_by := uid; new.decided_at := null; new.decided_by := null;
    new.decision_note := old.decision_note; new.correction_count := old.correction_count; new.block_reason := null;
  elsif new.status is distinct from old.status then
    if old.status in ('en_attente', 'validee') then raise exception 'Cette mission attend une décision ou est déjà validée.'; end if;
    if old.status = 'refusee' and not admin then raise exception 'Seul un administrateur peut rouvrir une mission refusée.'; end if;
    if not admin and not mine then raise exception 'Cette mission ne vous est pas attribuée.'; end if;
    new.submitted_at := old.submitted_at; new.submitted_by := old.submitted_by; new.decided_at := old.decided_at;
    new.decided_by := old.decided_by; new.correction_count := old.correction_count;
    if new.status <> 'bloquee' then new.block_reason := null; end if;
  else
    new.submitted_at := old.submitted_at; new.submitted_by := old.submitted_by; new.decided_at := old.decided_at;
    new.decided_by := old.decided_by; new.correction_count := old.correction_count; new.decision_note := old.decision_note;
    if old.status in ('en_attente', 'validee', 'refusee') then
      new.report := old.report; new.links := old.links; new.time_spent_minutes := old.time_spent_minutes;
    end if;
  end if;

  if not admin then
    if not mine then raise exception 'Cette mission ne vous est pas attribuée.'; end if;
    new.title := old.title; new.description := old.description; new.pole_id := old.pole_id;
    new.assignee_id := old.assignee_id; new.associate_ids := old.associate_ids; new.start_date := old.start_date;
    new.due_date := old.due_date; new.due_time := old.due_time; new.estimated_minutes := old.estimated_minutes;
    new.priority := old.priority; new.instructions := old.instructions; new.recurrence := old.recurrence;
    new.recurrence_days := old.recurrence_days; new.decision_note := old.decision_note;
  end if;
  return new;
end $$;
revoke execute on function public.missions_guard() from public, anon, authenticated;
create trigger missions_guard before insert or update on public.missions for each row execute function public.missions_guard();

create or replace function public.missions_after()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  a uuid;
  nxt_start date;
  nxt_due date;
  step interval;
begin
  if auth.uid() is null then return null; end if;
  if tg_op = 'DELETE' then
    perform public._notify(old.assignee_id, 'mission', 'Mission annulée', old.title, '/missions', old.id);
    perform public._log('Annulation de mission', old.title);
    return null;
  end if;
  if tg_op = 'INSERT' then
    perform public._notify(new.assignee_id, 'mission', 'Nouvelle mission', new.title, '/missions', new.id);
    foreach a in array new.associate_ids loop
      perform public._notify(a, 'mission', 'Nouvelle mission', new.title, '/missions', new.id);
    end loop;
    perform public._log('Création de mission', new.title);
    return null;
  end if;
  if new.status is distinct from old.status then
    if new.status = 'en_attente' then
      perform public._notify_admins('soumission', 'Travail soumis par ' || public._my_name(), new.title, '/validations', new.id);
      perform public._log('Soumission pour validation', new.title);
    elsif new.status = 'validee' then
      perform public._notify(new.assignee_id, 'validation', 'Mission validée', new.title, '/missions', new.id);
      perform public._log('Mission validée', new.title);
      if new.recurrence <> 'aucune' then
        step := case new.recurrence when 'quotidienne' then interval '1 day' when 'hebdomadaire' then interval '7 days'
                  when 'mensuelle' then interval '1 month' else make_interval(days => greatest(1, coalesce(new.recurrence_days, 1))) end;
        nxt_start := (new.start_date + step)::date; nxt_due := (new.due_date + step)::date;
        insert into public.missions (title, description, pole_id, assignee_id, associate_ids, start_date, due_date, due_time,
          estimated_minutes, priority, instructions, checklist, recurrence, recurrence_days)
        select new.title, new.description, new.pole_id, new.assignee_id, new.associate_ids, nxt_start, nxt_due, new.due_time,
          new.estimated_minutes, new.priority, new.instructions,
          coalesce((select jsonb_agg(jsonb_set(e, '{done}', 'false'::jsonb)) from jsonb_array_elements(new.checklist) e), '[]'::jsonb),
          new.recurrence, new.recurrence_days;
      end if;
    elsif new.status = 'a_corriger' then
      perform public._notify(new.assignee_id, 'correction', 'Correction demandée', new.title || ' — ' || new.decision_note, '/missions', new.id);
      perform public._log('Correction demandée', new.title);
    elsif new.status = 'refusee' then
      perform public._notify(new.assignee_id, 'refus', 'Mission refusée', new.title || ' — ' || new.decision_note, '/missions', new.id);
      perform public._log('Mission refusée', new.title);
    elsif new.status = 'bloquee' then
      perform public._notify_admins('difficulte', 'Difficulté signalée par ' || public._my_name(), new.title || coalesce(' — ' || new.block_reason, ''), '/missions', new.id);
      perform public._log('Difficulté signalée', new.title || coalesce(' — ' || new.block_reason, ''));
    elsif new.status = 'en_cours' then
      perform public._log('Mission commencée', new.title);
    end if;
  elsif new.assignee_id is distinct from old.assignee_id then
    perform public._notify(new.assignee_id, 'mission', 'Mission attribuée', new.title, '/missions', new.id);
    perform public._log('Réattribution de mission', new.title);
  elsif (new.title, new.due_date, new.start_date, new.priority, new.description, new.instructions)
        is distinct from (old.title, old.due_date, old.start_date, old.priority, old.description, old.instructions) then
    perform public._log('Modification de mission', new.title);
  end if;
  return null;
end $$;
revoke execute on function public.missions_after() from public, anon, authenticated;
create trigger missions_after after insert or update or delete on public.missions for each row execute function public.missions_after();

-- Objectifs, prospects, contenus
create table public.objectives (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  metric text not null default 'missions',
  period text not null default 'semaine' check (period in ('jour','semaine','mois')),
  owner_id uuid references public.profiles(id) on delete cascade,
  target numeric not null default 0,
  manual_done numeric not null default 0,
  start_date date not null default current_date
);
create index objectives_owner_idx on public.objectives (owner_id);
create table public.prospects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact text not null default '',
  source text not null default '',
  wish text not null default '',
  owner_id uuid references public.profiles(id) on delete set null,
  first_contact date not null default current_date,
  last_followup date,
  next_action text not null default '',
  next_action_date date,
  notes text not null default '',
  amount numeric not null default 0,
  status text not null default 'nouveau' check (status in ('nouveau','contacte','a_relancer','rdv','devis','converti','perdu')),
  converted_at date,
  invoiced numeric not null default 0,
  cashed numeric not null default 0
);
create index prospects_owner_idx on public.prospects (owner_id);
create table public.contents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  channel text not null default 'Instagram et Facebook',
  kind text not null default 'Publication',
  owner_id uuid references public.profiles(id) on delete set null,
  created_date date not null default current_date,
  publish_at text not null,
  text text not null default '',
  media_url text not null default '',
  post_url text not null default '',
  status text not null default 'a_creer' check (status in ('a_creer','en_creation','en_attente','valide','programme','publie')),
  validated_by uuid
);
create index contents_publish_idx on public.contents (publish_at);
create index contents_owner_idx on public.contents (owner_id);
grant select, insert, update, delete on public.objectives, public.prospects, public.contents to authenticated;
grant all on public.objectives, public.prospects, public.contents to service_role;
alter table public.objectives enable row level security;
alter table public.prospects enable row level security;
alter table public.contents enable row level security;
create policy "Lecture des objectifs" on public.objectives for select to authenticated
  using ((select public.is_admin()) or ((select public.is_member()) and (owner_id is null or owner_id = (select auth.uid()))));
create policy "Ajout des objectifs" on public.objectives for insert to authenticated with check ((select public.is_admin()));
create policy "Modification des objectifs" on public.objectives for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Suppression des objectifs" on public.objectives for delete to authenticated using ((select public.is_admin()));
create policy "Lecture des prospects" on public.prospects for select to authenticated using ((select public.is_member()));
create policy "Ajout des prospects" on public.prospects for insert to authenticated with check ((select public.is_member()));
create policy "Modification des prospects" on public.prospects for update to authenticated using ((select public.is_member())) with check ((select public.is_member()));
create policy "Suppression des prospects" on public.prospects for delete to authenticated using ((select public.is_admin()));
create policy "Lecture des contenus" on public.contents for select to authenticated using ((select public.is_member()));
create policy "Ajout des contenus" on public.contents for insert to authenticated with check ((select public.is_member()));
create policy "Modification des contenus" on public.contents for update to authenticated using ((select public.is_member())) with check ((select public.is_member()));
create policy "Suppression des contenus" on public.contents for delete to authenticated using ((select public.is_member()));

create or replace function public.prospects_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'converti' then
    if tg_op = 'INSERT' or old.status <> 'converti' then
      new.converted_at := coalesce(new.converted_at, current_date);
      perform public._log('Prospect converti', new.name);
    end if;
  else
    new.converted_at := null;
  end if;
  return new;
end $$;
revoke execute on function public.prospects_guard() from public, anon, authenticated;
create trigger prospects_guard before insert or update on public.prospects for each row execute function public.prospects_guard();

create or replace function public.contents_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); admin boolean;
begin
  if uid is null then return new; end if;
  admin := public.is_admin();
  if tg_op = 'INSERT' then
    if new.status in ('valide', 'programme', 'publie') then
      if not admin then raise exception 'Ce contenu doit d''abord être validé par la direction.'; end if;
      new.validated_by := uid;
    else
      new.validated_by := null;
    end if;
    return new;
  end if;
  if new.status = 'valide' and old.status <> 'valide' and old.validated_by is null then
    if not admin then raise exception 'Seule la direction peut valider un contenu.'; end if;
    new.validated_by := uid;
  elsif new.status in ('valide', 'programme', 'publie') then
    if old.validated_by is null then
      if not admin then raise exception 'Ce contenu doit d''abord être validé par la direction.'; end if;
      new.validated_by := uid;
    else
      new.validated_by := old.validated_by;
    end if;
  else
    new.validated_by := null;
  end if;
  return new;
end $$;
revoke execute on function public.contents_guard() from public, anon, authenticated;
create trigger contents_guard before insert or update on public.contents for each row execute function public.contents_guard();

create or replace function public.contents_after()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return null; end if;
  if new.status = 'en_attente' and (tg_op = 'INSERT' or old.status <> 'en_attente') then
    perform public._notify_admins('contenu', 'Contenu à valider (' || public._my_name() || ')', new.title, '/communication', new.id);
  elsif tg_op = 'UPDATE' and new.validated_by is not null and old.validated_by is null then
    perform public._notify(new.owner_id, 'validation', 'Contenu validé', new.title, '/communication', new.id);
  end if;
  return null;
end $$;
revoke execute on function public.contents_after() from public, anon, authenticated;
create trigger contents_after after insert or update on public.contents for each row execute function public.contents_after();

-- Matériel, commandes, stocks
create table public.material_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  reason text not null default '',
  activity text not null default '',
  wanted_date date,
  urgency text not null default 'normale' check (urgency in ('faible','normale','urgente')),
  comments text not null default '',
  status text not null default 'en_attente' check (status in ('en_attente','acceptee','partielle','infos','refusee')),
  decided_by uuid,
  decided_at timestamptz,
  decision_note text,
  items jsonb not null default '[]'
);
create index material_requests_requester_idx on public.material_requests (requester_id, created_at desc);
create table public.stock_items (
  id uuid primary key default gen_random_uuid(),
  ref text not null,
  label text not null,
  category text not null default '',
  supplier text not null default '',
  qty numeric not null default 0 check (qty >= 0),
  reserved numeric not null default 0 check (reserved >= 0),
  min_qty numeric not null default 0,
  location text not null default '',
  price numeric not null default 0
);
create table public.stock_moves (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.stock_items(id) on delete cascade,
  kind text not null check (kind in ('entree','sortie','reservation','liberation')),
  qty numeric not null,
  note text not null default '',
  user_id uuid not null,
  at timestamptz not null default now()
);
create index stock_moves_item_idx on public.stock_moves (item_id, at desc);
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  request_id uuid references public.material_requests(id) on delete set null,
  supplier text not null default '',
  number text not null default '',
  items jsonb not null default '[]',
  vat_rate numeric not null default 20,
  order_date date,
  expected_date date,
  status text not null default 'commandee' check (status in ('a_commander','commandee','partielle','receptionnee','annulee')),
  invoice_ref text not null default '',
  delivery_ref text not null default '',
  invoice_ht numeric,
  activity text not null default ''
);
create unique index orders_one_per_request on public.orders (request_id) where status <> 'annulee';
grant select, insert, update, delete on public.material_requests, public.stock_items, public.orders to authenticated;
grant select on public.stock_moves to authenticated;
grant all on public.material_requests, public.stock_items, public.stock_moves, public.orders to service_role;
alter table public.material_requests enable row level security;
alter table public.stock_items enable row level security;
alter table public.stock_moves enable row level security;
alter table public.orders enable row level security;
create policy "Lecture des demandes" on public.material_requests for select to authenticated
  using ((select public.is_admin()) or ((select public.is_member()) and requester_id = (select auth.uid())));
create policy "Création d'une demande" on public.material_requests for insert to authenticated
  with check ((select public.is_member()) and requester_id = (select auth.uid()));
create policy "Décision sur une demande" on public.material_requests for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Lecture du stock" on public.stock_items for select to authenticated using ((select public.is_member()));
create policy "Ajout au stock" on public.stock_items for insert to authenticated with check ((select public.is_admin()));
create policy "Modification du stock" on public.stock_items for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Suppression du stock" on public.stock_items for delete to authenticated using ((select public.is_admin()));
create policy "Lecture des mouvements" on public.stock_moves for select to authenticated using ((select public.is_member()));
create policy "Lecture des commandes" on public.orders for select to authenticated using ((select public.is_admin()));
create policy "Ajout des commandes" on public.orders for insert to authenticated with check ((select public.is_admin()));
create policy "Modification des commandes" on public.orders for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create or replace function public.requests_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return new; end if;
  if tg_op = 'INSERT' then
    if jsonb_array_length(new.items) = 0 then raise exception 'Ajoutez au moins un article.'; end if;
    new.requester_id := uid; new.created_at := now(); new.status := 'en_attente';
    new.decided_by := null; new.decided_at := null; new.decision_note := null;
    return new;
  end if;
  if old.status not in ('en_attente', 'infos') then raise exception 'Cette demande a déjà été traitée.'; end if;
  if new.status in ('refusee', 'infos') and coalesce(btrim(new.decision_note), '') = '' then
    raise exception 'Un commentaire est obligatoire pour refuser ou demander des informations.';
  end if;
  new.requester_id := old.requester_id; new.created_at := old.created_at;
  new.decided_by := uid; new.decided_at := now();
  return new;
end $$;
revoke execute on function public.requests_guard() from public, anon, authenticated;
create trigger requests_guard before insert or update on public.material_requests for each row execute function public.requests_guard();

create or replace function public.requests_after()
returns trigger language plpgsql security definer set search_path = public as $$
declare labels text; title text;
begin
  if auth.uid() is null then return null; end if;
  select string_agg((e ->> 'qty') || ' × ' || (e ->> 'label'), ', ') into labels from jsonb_array_elements(new.items) e;
  if tg_op = 'INSERT' then
    perform public._notify_admins('materiel', 'Demande de matériel de ' || public._my_name(), labels, '/materiel', new.id);
    perform public._log('Demande de matériel', labels);
  else
    title := case new.status when 'acceptee' then 'Demande de matériel validée' when 'partielle' then 'Demande acceptée partiellement'
               when 'infos' then 'Informations demandées' when 'refusee' then 'Demande de matériel refusée' else 'Demande mise à jour' end;
    perform public._notify(new.requester_id, 'achat', title, coalesce(nullif(new.decision_note, ''), labels), '/materiel', new.id);
    perform public._log(title, labels);
  end if;
  return null;
end $$;
revoke execute on function public.requests_after() from public, anon, authenticated;
create trigger requests_after after insert or update on public.material_requests for each row execute function public.requests_after();

create or replace function public.stock_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.qty := 0; new.reserved := 0;
  elsif (new.qty, new.reserved) is distinct from (old.qty, old.reserved)
        and coalesce(current_setting('app.stock_move', true), '') <> '1' then
    raise exception 'Le stock ne se modifie que par une réception ou un mouvement enregistré.';
  end if;
  return new;
end $$;
revoke execute on function public.stock_guard() from public, anon, authenticated;
create trigger stock_guard before insert or update on public.stock_items for each row execute function public.stock_guard();

create or replace function public.stock_after()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.qty < new.min_qty and old.qty >= old.min_qty then
    perform public._notify_admins('stock', 'Stock insuffisant', new.label || ' : ' || new.qty || ' restant(s)', '/commandes', new.id);
  end if;
  return null;
end $$;
revoke execute on function public.stock_after() from public, anon, authenticated;
create trigger stock_after after update on public.stock_items for each row execute function public.stock_after();

create or replace function public.stock_move(_item uuid, _kind text, _qty numeric, _note text)
returns void language plpgsql security definer set search_path = public as $$
declare it public.stock_items;
begin
  if not public.is_member() then raise exception 'Accès refusé.'; end if;
  if _qty is null or _qty <= 0 then raise exception 'Indiquez une quantité supérieure à zéro.'; end if;
  select * into it from public.stock_items where id = _item for update;
  if not found then raise exception 'Article introuvable.'; end if;
  perform set_config('app.stock_move', '1', true);
  if _kind = 'entree' then
    update public.stock_items set qty = qty + _qty where id = _item;
  elsif _kind = 'sortie' then
    if _qty > it.qty then raise exception 'Quantité supérieure au stock disponible.'; end if;
    update public.stock_items set qty = qty - _qty, reserved = least(reserved, qty - _qty) where id = _item;
  elsif _kind = 'reservation' then
    if _qty > it.qty - it.reserved then raise exception 'Quantité supérieure au stock non réservé.'; end if;
    update public.stock_items set reserved = reserved + _qty where id = _item;
  elsif _kind = 'liberation' then
    if _qty > it.reserved then raise exception 'Quantité supérieure à la réserve.'; end if;
    update public.stock_items set reserved = reserved - _qty where id = _item;
  else
    raise exception 'Type de mouvement inconnu.';
  end if;
  perform set_config('app.stock_move', '', true);
  insert into public.stock_moves (item_id, kind, qty, note, user_id) values (_item, _kind, _qty, coalesce(_note, ''), auth.uid());
  perform public._log('Mouvement de stock', _kind || ' ' || _qty || ' × ' || it.label);
end $$;
revoke execute on function public.stock_move(uuid, text, numeric, text) from public, anon;
grant execute on function public.stock_move(uuid, text, numeric, text) to authenticated;

create or replace function public.receive_order(_order uuid, _received numeric[], _invoice_ref text, _delivery_ref text, _invoice_ht numeric)
returns void language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
  e jsonb;
  i int := 0;
  new_items jsonb := '[]'::jsonb;
  was numeric; qty numeric; got numeric; delta numeric;
  all_in boolean := true; some_in boolean := false;
  summary text := '';
  requester uuid;
begin
  if not public.is_admin() then raise exception 'Seuls les administrateurs peuvent enregistrer une réception.'; end if;
  select * into o from public.orders where id = _order for update;
  if not found then raise exception 'Commande introuvable.'; end if;
  if o.status = 'annulee' then raise exception 'Cette commande est annulée.'; end if;
  for e in select * from jsonb_array_elements(o.items) loop
    i := i + 1;
    was := coalesce((e ->> 'received')::numeric, 0);
    qty := coalesce((e ->> 'qty')::numeric, 0);
    got := greatest(was, least(qty, coalesce(_received[i], was)));
    delta := got - was;
    if delta > 0 and nullif(e ->> 'stock_item_id', '') is not null then
      perform set_config('app.stock_move', '1', true);
      update public.stock_items set qty = stock_items.qty + delta where id = (e ->> 'stock_item_id')::uuid;
      perform set_config('app.stock_move', '', true);
      if found then
        insert into public.stock_moves (item_id, kind, qty, note, user_id)
        values ((e ->> 'stock_item_id')::uuid, 'entree', delta, 'Réception commande ' || o.number, auth.uid());
      end if;
    end if;
    if got < qty then all_in := false; end if;
    if got > 0 then some_in := true; end if;
    summary := summary || case when summary = '' then '' else ', ' end || got || '/' || qty || ' ' || (e ->> 'label');
    new_items := new_items || jsonb_build_array(jsonb_set(e, '{received}', to_jsonb(got)));
  end loop;
  update public.orders set items = new_items,
    status = case when all_in then 'receptionnee' when some_in then 'partielle' else status end,
    invoice_ref = coalesce(_invoice_ref, ''), delivery_ref = coalesce(_delivery_ref, ''), invoice_ht = _invoice_ht
  where id = _order;
  if some_in and o.request_id is not null then
    select requester_id into requester from public.material_requests where id = o.request_id;
    perform public._notify(requester, 'livraison', case when all_in then 'Matériel réceptionné' else 'Matériel partiellement réceptionné' end, summary, '/materiel', o.id);
  end if;
  perform public._log('Réception de commande', o.supplier || ' ' || o.number);
end $$;
revoke execute on function public.receive_order(uuid, numeric[], text, text, numeric) from public, anon;
grant execute on function public.receive_order(uuid, numeric[], text, text, numeric) to authenticated;

create or replace function public.orders_after()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then perform public._log('Commande enregistrée', new.supplier || ' ' || new.number);
  elsif new.status = 'annulee' and old.status <> 'annulee' then perform public._log('Commande annulée', new.supplier || ' ' || new.number);
  end if;
  return null;
end $$;
revoke execute on function public.orders_after() from public, anon, authenticated;
create trigger orders_after after insert or update on public.orders for each row execute function public.orders_after();

-- Comptes rendus, formations, coworking, absences
create table public.daily_reports (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id),
  date date not null default current_date,
  done text not null default '',
  not_done text not null default '',
  issues text not null default '',
  contacted int not null default 0,
  converted int not null default 0,
  results text not null default '',
  needs text not null default '',
  tomorrow text not null default '',
  comments text not null default '',
  created_at timestamptz not null default now()
);
create index daily_reports_author_idx on public.daily_reports (author_id, created_at desc);
create table public.trainings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  start_date date not null,
  end_date date not null,
  trainer_id uuid references public.profiles(id) on delete set null,
  room text not null default '',
  seats int not null default 0,
  enrolled int not null default 0,
  notes text not null default ''
);
create index trainings_trainer_idx on public.trainings (trainer_id);
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  client text not null,
  space text not null default '',
  date date not null,
  start_time text not null default '09:00',
  end_time text not null default '12:00',
  kind text not null default 'reservation' check (kind in ('reservation','visite','abonnement')),
  status text not null default 'confirmee' check (status in ('confirmee','en_attente','annulee')),
  notes text not null default ''
);
create index bookings_date_idx on public.bookings (date);
create table public.absences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  reason text not null default ''
);
create index absences_user_idx on public.absences (user_id);
grant select, insert on public.daily_reports to authenticated;
grant select, insert, update, delete on public.trainings, public.bookings, public.absences to authenticated;
grant all on public.daily_reports, public.trainings, public.bookings, public.absences to service_role;
alter table public.daily_reports enable row level security;
alter table public.trainings enable row level security;
alter table public.bookings enable row level security;
alter table public.absences enable row level security;
create policy "Lecture des comptes rendus" on public.daily_reports for select to authenticated
  using ((select public.is_admin()) or ((select public.is_member()) and author_id = (select auth.uid())));
create policy "Transmission d'un compte rendu" on public.daily_reports for insert to authenticated
  with check ((select public.is_member()) and author_id = (select auth.uid()));
create policy "Lecture des formations" on public.trainings for select to authenticated using ((select public.is_member()));
create policy "Ajout des formations" on public.trainings for insert to authenticated with check ((select public.is_admin()));
create policy "Modification des formations" on public.trainings for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Suppression des formations" on public.trainings for delete to authenticated using ((select public.is_admin()));
create policy "Lecture des réservations" on public.bookings for select to authenticated using ((select public.is_member()));
create policy "Ajout des réservations" on public.bookings for insert to authenticated with check ((select public.is_member()));
create policy "Modification des réservations" on public.bookings for update to authenticated using ((select public.is_member())) with check ((select public.is_member()));
create policy "Suppression des réservations" on public.bookings for delete to authenticated using ((select public.is_member()));
create policy "Lecture des absences" on public.absences for select to authenticated using ((select public.is_member()));
create policy "Ajout des absences" on public.absences for insert to authenticated with check ((select public.is_admin()));
create policy "Modification des absences" on public.absences for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Suppression des absences" on public.absences for delete to authenticated using ((select public.is_admin()));

create or replace function public.reports_after()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return null; end if;
  perform public._notify_admins('compte_rendu', 'Compte rendu de ' || public._my_name(), to_char(new.date, 'DD/MM/YYYY'), '/comptes-rendus', new.id);
  perform public._log('Compte rendu transmis', to_char(new.date, 'DD/MM/YYYY'));
  return null;
end $$;
revoke execute on function public.reports_after() from public, anon, authenticated;
create trigger reports_after after insert on public.daily_reports for each row execute function public.reports_after();

-- Données de départ
insert into public.bootstrap_config (first_admin_email) values ('contact.techformation@gmail.com');
insert into public.settings (id, budget_monthly, reminder_hours, due_soon_days) values ('main', 0, 24, 2);
insert into public.poles (name, tasks) values
  ('Formation', array['Préparation des salles','Préparation du matériel','Préparation des supports pédagogiques','Animation des formations','Évaluation des stagiaires','Suivi après formation']),
  ('Administration', array['Gestion des dossiers stagiaires','Conventions de formation','Émargements','Devis','Inscriptions','Suivi des financements','Classement administratif']),
  ('Coworking', array['Gestion des réservations','Accueil des professionnels','Visites des espaces','Suivi des abonnements','Contrôle des disponibilités','Préparation des cabines']),
  ('Communication', array['Création de publications','Réalisation de Reels','Stories Instagram','Gestion de Facebook','Programmation des publications','Collecte des témoignages','Création de supports marketing']),
  ('Commercial', array['Recherche de prospects','Appels téléphoniques','Relances','Rendez-vous','Devis commerciaux','Conversion des prospects','Fidélisation des clients']),
  ('Entretien et logistique', array['Nettoyage et désinfection','Contrôle des cabines','Vérification du matériel','Gestion des consommables','Rangement des espaces','Réapprovisionnement']),
  ('Qualiopi', array['Contrôle des dossiers','Suivi des évaluations','Collecte des preuves qualité','Mise à jour des documents','Suivi des réclamations','Actions d''amélioration']);
