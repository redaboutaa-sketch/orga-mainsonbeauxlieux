alter table public.profiles add column pole_ids uuid[] not null default '{}';
create index profiles_pole_ids_idx on public.profiles using gin (pole_ids);

create or replace function public.profiles_guard()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if auth.uid() is null then return new; end if;
  new.id := old.id; new.created_at := old.created_at;
  if not public.is_admin() then
    new.job_title := old.job_title; new.schedule := old.schedule; new.weekly_hours := old.weekly_hours;
    new.work_days := old.work_days; new.active := old.active; new.pole_ids := old.pole_ids;
  elsif new.active is distinct from old.active then
    if old.id = auth.uid() then raise exception 'Vous ne pouvez pas désactiver votre propre compte.'; end if;
    perform public._log(case when new.active then 'Compte réactivé' else 'Compte désactivé' end, new.first_name);
  end if;
  return new;
end $function$;

create or replace function public.missions_after()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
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
end $function$;