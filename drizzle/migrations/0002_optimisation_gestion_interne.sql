alter table public.missions drop constraint missions_status_check;
alter table public.missions add constraint missions_status_check check (status in ('a_faire','en_cours','en_attente','validee','a_corriger','refusee','bloquee','annulee'));
alter table public.missions add column comment text;
alter table public.profiles add column modules text[] not null default '{formations,coworking,commercial,communication,stocks}';

create or replace function public.can_use(_module text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (select 1 from public.profiles where id = auth.uid() and active and _module = any (modules))
$$;
revoke execute on function public.can_use(text) from public, anon;
grant execute on function public.can_use(text) to authenticated, service_role;

create policy "Accès à l'activité formations" on public.trainings as restrictive for all to authenticated
  using ((select public.can_use('formations'))) with check ((select public.can_use('formations')));
create policy "Accès à l'activité coworking" on public.bookings as restrictive for all to authenticated
  using ((select public.can_use('coworking'))) with check ((select public.can_use('coworking')));
create policy "Accès à l'activité commerciale" on public.prospects as restrictive for all to authenticated
  using ((select public.can_use('commercial'))) with check ((select public.can_use('commercial')));
create policy "Accès à l'activité communication" on public.contents as restrictive for all to authenticated
  using ((select public.can_use('communication'))) with check ((select public.can_use('communication')));
create policy "Accès aux stocks" on public.stock_items as restrictive for all to authenticated
  using ((select public.can_use('stocks'))) with check ((select public.can_use('stocks')));
create policy "Accès aux mouvements de stock" on public.stock_moves as restrictive for all to authenticated
  using ((select public.can_use('stocks'))) with check ((select public.can_use('stocks')));

create or replace function public.profiles_guard()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  if auth.uid() is null then return new; end if;
  new.id := old.id; new.created_at := old.created_at;
  if not public.is_admin() then
    new.job_title := old.job_title; new.schedule := old.schedule; new.weekly_hours := old.weekly_hours;
    new.work_days := old.work_days; new.active := old.active; new.pole_ids := old.pole_ids; new.modules := old.modules;
  elsif new.active is distinct from old.active then
    if old.id = auth.uid() then raise exception 'Vous ne pouvez pas désactiver votre propre compte.'; end if;
    perform public._log(case when new.active then 'Compte réactivé' else 'Compte désactivé' end, new.first_name);
  elsif new.modules is distinct from old.modules or new.pole_ids is distinct from old.pole_ids then
    perform public._log('Accès modifiés', new.first_name);
  end if;
  return new;
end $function$;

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
    new.comment := null;
    new.submitted_at := null; new.submitted_by := null; new.decided_at := null; new.decided_by := null;
    new.decision_note := null; new.correction_count := 0; new.created_by := uid; new.created_at := now();
    if new.due_date < new.start_date then new.due_date := new.start_date; end if;
    return new;
  end if;

  mine := (uid = old.assignee_id or uid = any (old.associate_ids));

  if new.status is distinct from old.status and new.status = 'annulee' then
    if not admin then raise exception 'Seul un administrateur peut annuler une mission.'; end if;
    if old.status = 'validee' then raise exception 'Une mission validée ne peut pas être annulée.'; end if;
    new := old; new.status := 'annulee';
    return new;
  end if;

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
    new.assignee_id := old.assignee_id; new.report := old.report; new.links := old.links; new.comment := old.comment;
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
    if old.status in ('refusee', 'annulee') and not admin then raise exception 'Seul un administrateur peut rouvrir cette mission.'; end if;
    if not admin and not mine then raise exception 'Cette mission ne vous est pas attribuée.'; end if;
    new.submitted_at := old.submitted_at; new.submitted_by := old.submitted_by; new.decided_at := old.decided_at;
    new.decided_by := old.decided_by; new.correction_count := old.correction_count;
    if new.status <> 'bloquee' then new.block_reason := null; end if;
  else
    new.submitted_at := old.submitted_at; new.submitted_by := old.submitted_by; new.decided_at := old.decided_at;
    new.decided_by := old.decided_by; new.correction_count := old.correction_count; new.decision_note := old.decision_note;
    if old.status in ('en_attente', 'validee', 'refusee', 'annulee') then
      new.report := old.report; new.links := old.links; new.time_spent_minutes := old.time_spent_minutes; new.comment := old.comment;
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

create or replace function public.missions_after()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare
  a uuid;
  nxt_start date;
  nxt_due date;
  step interval;
  pole_name text;
  r record;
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
    elsif new.status = 'annulee' then
      perform public._notify(new.assignee_id, 'mission', 'Mission annulée', new.title, '/missions', new.id);
      perform public._log('Annulation de mission', new.title);
    elsif new.status = 'validee' then
      select name into pole_name from public.poles where id = new.pole_id;
      perform public._notify(new.assignee_id, 'validation', 'Mission validée', new.title, '/missions', new.id);
      if pole_name is not null then
        for r in select p.id from public.profiles p where p.active and new.pole_id = any (p.pole_ids) and p.id <> new.assignee_id loop
          perform public._notify(r.id, 'transmission', 'Mission validée transmise au service ' || pole_name, new.title, '/missions', new.id);
        end loop;
        perform public._log('Mission validée', new.title || ' — transmise au service ' || pole_name);
      else
        perform public._log('Mission validée', new.title);
      end if;
      if new.recurrence <> 'aucune' then
        step := case new.recurrence when 'quotidienne' then interval '1 day' when 'hebdomadaire' then interval '7 days'
                  when 'mensuelle' then interval '1 month' else make_interval(days => greatest(1, coalesce(new.recurrence_days, 1))) end;
        nxt_start := (new.start_date + step)::date; nxt_due := (new.due_date + step)::date;
        -- Report au prochain jour travaillé, hors absences.
        for i in 1..14 loop
          exit when exists (select 1 from public.profiles p where p.id = new.assignee_id
                              and (cardinality(p.work_days) = 0 or extract(isodow from nxt_due)::int = any (p.work_days)))
                and not exists (select 1 from public.absences ab where ab.user_id = new.assignee_id and nxt_due between ab.start_date and ab.end_date);
          nxt_due := nxt_due + 1;
        end loop;
        if nxt_start > nxt_due then nxt_start := nxt_due; end if;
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
  elsif (new.due_date, new.due_time) is distinct from (old.due_date, old.due_time) then
    perform public._notify(new.assignee_id, 'mission', 'Échéance modifiée', new.title || ' — nouvelle échéance le ' || to_char(new.due_date, 'DD/MM/YYYY') || coalesce(' à ' || new.due_time, ''), '/missions', new.id);
    perform public._log('Échéance modifiée', new.title);
  elsif (new.title, new.start_date, new.priority, new.description, new.instructions)
        is distinct from (old.title, old.start_date, old.priority, old.description, old.instructions) then
    perform public._log('Modification de mission', new.title);
  end if;
  return null;
end $function$;

create or replace function public.orders_notify_requester()
returns trigger language plpgsql security definer set search_path = public as $$
declare req uuid; t text;
begin
  if auth.uid() is null or new.request_id is null then return null; end if;
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then return null; end if;
  t := case new.status when 'commandee' then 'Votre matériel a été commandé' when 'partielle' then 'Votre matériel est partiellement livré'
         when 'receptionnee' then 'Votre matériel est réceptionné et disponible' else null end;
  if t is null then return null; end if;
  select requester_id into req from public.material_requests where id = new.request_id;
  perform public._notify(req, 'achat', t, new.supplier || ' — commande ' || new.number, '/materiel', new.request_id);
  return null;
end $$;
revoke execute on function public.orders_notify_requester() from public, anon, authenticated;
create trigger orders_notify_requester after insert or update on public.orders for each row execute function public.orders_notify_requester();

create table public.mission_templates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  instructions text not null default '',
  pole_id uuid references public.poles(id) on delete set null,
  estimated_minutes int not null default 60,
  priority text not null default 'normale' check (priority in ('basse','normale','haute','urgente')),
  checklist jsonb not null default '[]'::jsonb,
  recurrence text not null default 'aucune' check (recurrence in ('aucune','quotidienne','hebdomadaire','mensuelle','personnalisee')),
  recurrence_days int,
  created_at timestamptz not null default now()
);
create index mission_templates_pole_idx on public.mission_templates (pole_id);
grant select, insert, update, delete on public.mission_templates to authenticated;
grant all on public.mission_templates to service_role;
alter table public.mission_templates enable row level security;
create policy "Lecture des modèles" on public.mission_templates for select to authenticated using ((select public.is_member()));
create policy "Ajout des modèles" on public.mission_templates for insert to authenticated with check ((select public.is_admin()));
create policy "Modification des modèles" on public.mission_templates for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Suppression des modèles" on public.mission_templates for delete to authenticated using ((select public.is_admin()));

insert into public.mission_templates (title, description, pole_id, estimated_minutes, priority, checklist, recurrence) values
 ('Préparation d''une salle de formation', 'Mettre la salle en état avant l''arrivée des stagiaires.', (select id from public.poles where name = 'Formation' limit 1), 45, 'normale', '[{"label":"Aérer et ranger la salle","done":false},{"label":"Installer les postes de travail","done":false},{"label":"Vérifier le matériel et l''éclairage","done":false},{"label":"Préparer la feuille d''émargement","done":false}]', 'aucune'),
 ('Préparation des kits pédagogiques', 'Préparer un kit complet par stagiaire.', (select id from public.poles where name = 'Formation' limit 1), 60, 'normale', '[{"label":"Compter les stagiaires inscrits","done":false},{"label":"Assembler les kits","done":false},{"label":"Signaler les produits manquants","done":false}]', 'aucune'),
 ('Contrôle des stocks', 'Vérifier les quantités et signaler les articles sous le seuil.', (select id from public.poles where name = 'Entretien et logistique' limit 1), 45, 'normale', '[{"label":"Compter les consommables","done":false},{"label":"Relever les articles sous le seuil","done":false},{"label":"Faire une demande de matériel si besoin","done":false}]', 'hebdomadaire'),
 ('Nettoyage des espaces', 'Nettoyage et désinfection des cabines et des espaces communs.', (select id from public.poles where name = 'Entretien et logistique' limit 1), 60, 'normale', '[{"label":"Cabines","done":false},{"label":"Salle de formation","done":false},{"label":"Accueil et sanitaires","done":false}]', 'quotidienne'),
 ('Relance des prospects', 'Relancer les prospects à recontacter et noter le résultat.', (select id from public.poles where name = 'Commercial' limit 1), 60, 'haute', '[{"label":"Ouvrir la liste des prospects à relancer","done":false},{"label":"Appeler ou écrire à chacun","done":false},{"label":"Noter la prochaine action","done":false}]', 'hebdomadaire'),
 ('Réponse aux demandes de formation', 'Répondre aux demandes reçues par téléphone, e-mail et réseaux sociaux.', (select id from public.poles where name = 'Commercial' limit 1), 30, 'haute', '[{"label":"Relever les nouvelles demandes","done":false},{"label":"Répondre et envoyer le programme","done":false},{"label":"Enregistrer le prospect","done":false}]', 'quotidienne'),
 ('Gestion du coworking', 'Suivre les réservations et préparer les cabines.', (select id from public.poles where name = 'Coworking' limit 1), 30, 'normale', '[{"label":"Vérifier les réservations du jour","done":false},{"label":"Préparer les cabines","done":false},{"label":"Accueillir les professionnels","done":false}]', 'quotidienne'),
 ('Publication Instagram', 'Publier le contenu validé selon le programme éditorial.', (select id from public.poles where name = 'Communication' limit 1), 30, 'normale', '[{"label":"Vérifier que le contenu est validé","done":false},{"label":"Publier à l''heure prévue","done":false},{"label":"Coller le lien de la publication","done":false}]', 'aucune'),
 ('Création de contenus', 'Créer les visuels, Reels ou stories de la semaine.', (select id from public.poles where name = 'Communication' limit 1), 120, 'normale', '[{"label":"Choisir le sujet","done":false},{"label":"Filmer ou photographier","done":false},{"label":"Monter et rédiger le texte","done":false},{"label":"Soumettre pour validation","done":false}]', 'hebdomadaire'),
 ('Préparation des dossiers administratifs', 'Préparer les dossiers des stagiaires avant la session.', (select id from public.poles where name = 'Administration' limit 1), 60, 'normale', '[{"label":"Conventions de formation","done":false},{"label":"Devis et inscriptions","done":false},{"label":"Feuilles d''émargement","done":false}]', 'aucune'),
 ('Contrôle des documents Qualiopi', 'Vérifier que les preuves qualité sont complètes et à jour.', (select id from public.poles where name = 'Qualiopi' limit 1), 90, 'haute', '[{"label":"Contrôler les dossiers de la session","done":false},{"label":"Vérifier les évaluations","done":false},{"label":"Classer les preuves","done":false}]', 'mensuelle'),
 ('Suivi des stagiaires', 'Prendre des nouvelles des stagiaires après la formation.', (select id from public.poles where name = 'Formation' limit 1), 45, 'normale', '[{"label":"Contacter les stagiaires de la dernière session","done":false},{"label":"Recueillir les avis","done":false},{"label":"Noter les besoins complémentaires","done":false}]', 'mensuelle'),
 ('Compte rendu hebdomadaire', 'Résumer la semaine : réalisé, difficultés, besoins.', null, 30, 'normale', '[{"label":"Travail réalisé","done":false},{"label":"Difficultés rencontrées","done":false},{"label":"Priorités de la semaine suivante","done":false}]', 'hebdomadaire');

create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  mission_id uuid not null references public.missions(id) on delete cascade,
  path text not null unique,
  name text not null,
  mime text not null default '',
  size bigint not null default 0,
  uploaded_by uuid not null,
  at timestamptz not null default now()
);
create index attachments_mission_idx on public.attachments (mission_id);
grant select, insert, delete on public.attachments to authenticated;
grant all on public.attachments to service_role;
alter table public.attachments enable row level security;
create policy "Lecture des pièces jointes" on public.attachments for select to authenticated using ((select public.is_member()));
create policy "Ajout d'une pièce jointe" on public.attachments for insert to authenticated
  with check (uploaded_by = (select auth.uid()) and ((select public.is_admin()) or exists (
    select 1 from public.missions m where m.id = mission_id and ((select auth.uid()) = m.assignee_id or (select auth.uid()) = any (m.associate_ids)))));
create policy "Suppression d'une pièce jointe" on public.attachments for delete to authenticated
  using ((select public.is_admin()) or uploaded_by = (select auth.uid()));

create policy "Lecture des fichiers joints" on storage.objects for select to authenticated
  using (bucket_id = 'pieces-jointes' and (select public.is_member()));
create policy "Ajout des fichiers joints" on storage.objects for insert to authenticated
  with check (bucket_id = 'pieces-jointes' and (select public.is_member()));
create policy "Suppression des fichiers joints" on storage.objects for delete to authenticated
  using (bucket_id = 'pieces-jointes' and ((select public.is_admin()) or owner_id = (select auth.uid())::text));