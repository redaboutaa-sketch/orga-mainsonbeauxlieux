ALTER TABLE public.profiles ADD COLUMN access_approved boolean NOT NULL DEFAULT true, ADD COLUMN access_requested_at timestamptz;
ALTER TABLE public.profiles ALTER COLUMN access_approved SET DEFAULT false;
CREATE OR REPLACE FUNCTION public.is_member() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND active AND access_approved) $$;
CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.profiles p JOIN public.user_roles r ON r.user_id=p.id WHERE p.id=auth.uid() AND p.active AND p.access_approved AND r.role='admin') $$;
CREATE OR REPLACE FUNCTION public.can_use(_module text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.is_admin() OR EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND active AND access_approved AND _module=ANY(modules)) $$;
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
INSERT INTO public.profiles(id,first_name) VALUES(new.id,coalesce(nullif(new.raw_user_meta_data->>'first_name',''),initcap(split_part(new.email,'@',1)))) ON CONFLICT(id) DO NOTHING;
IF lower(new.email)=(SELECT lower(first_admin_email) FROM public.bootstrap_config LIMIT 1) AND NOT EXISTS(SELECT 1 FROM public.user_roles WHERE role='admin') THEN
INSERT INTO public.user_roles(user_id,role) VALUES(new.id,'admin') ON CONFLICT DO NOTHING;
UPDATE public.profiles SET first_name='Nasser',job_title='Directeur de structure',access_approved=true WHERE id=new.id;
END IF; RETURN new; END $$;
CREATE OR REPLACE FUNCTION public.profiles_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF auth.uid() IS NULL THEN RETURN new; END IF;
new.id:=old.id; new.created_at:=old.created_at;
IF NOT public.is_admin() THEN
new.job_title:=old.job_title; new.schedule:=old.schedule; new.weekly_hours:=old.weekly_hours; new.work_days:=old.work_days; new.active:=old.active; new.pole_ids:=old.pole_ids; new.modules:=old.modules; new.access_approved:=old.access_approved;
IF old.id<>auth.uid() OR old.access_requested_at IS NOT NULL OR old.access_approved THEN new.access_requested_at:=old.access_requested_at; END IF;
ELSE
new.access_requested_at:=old.access_requested_at;
IF new.access_approved IS DISTINCT FROM old.access_approved THEN
IF old.id=auth.uid() THEN RAISE EXCEPTION 'Vous ne pouvez pas modifier votre propre validation.'; END IF;
IF new.access_approved AND old.access_requested_at IS NULL THEN RAISE EXCEPTION 'La personne doit d’abord soumettre sa demande.'; END IF;
PERFORM public._log('Accès validé',new.first_name);
ELSIF new.active IS DISTINCT FROM old.active THEN
IF old.id=auth.uid() THEN RAISE EXCEPTION 'Vous ne pouvez pas désactiver votre propre compte.'; END IF;
PERFORM public._log(CASE WHEN new.active THEN 'Compte réactivé' ELSE 'Compte désactivé' END,new.first_name);
ELSIF new.modules IS DISTINCT FROM old.modules OR new.pole_ids IS DISTINCT FROM old.pole_ids THEN PERFORM public._log('Accès modifiés',new.first_name);
END IF; END IF; RETURN new; END $$;
CREATE OR REPLACE FUNCTION public.request_access() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise.'; END IF;
UPDATE public.profiles SET access_requested_at=now() WHERE id=auth.uid() AND NOT access_approved AND active AND access_requested_at IS NULL;
IF FOUND THEN PERFORM public._notify_admins('demande_acces','Demande d’accès à valider',public._my_name() || ' a créé son mot de passe et demande son accès.','/equipe',auth.uid()); END IF;
END $$;
REVOKE ALL ON FUNCTION public.request_access() FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.request_access() TO authenticated;
CREATE OR REPLACE FUNCTION public.approve_member_access(_user uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT public.is_admin() THEN RAISE EXCEPTION 'Réservé aux administrateurs.'; END IF;
UPDATE public.profiles SET access_approved=true WHERE id=_user AND active AND NOT access_approved AND access_requested_at IS NOT NULL;
IF NOT FOUND THEN RAISE EXCEPTION 'Aucune demande active à valider.'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.approve_member_access(uuid) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.approve_member_access(uuid) TO authenticated;
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['absences','activity_log','attachments','bookings','contents','daily_reports','material_requests','mission_templates','missions','notifications','objectives','orders','poles','prospects','settings','stock_items','stock_moves','trainings'] LOOP EXECUTE format('CREATE POLICY "Accès après validation" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT public.is_member())) WITH CHECK ((SELECT public.is_member()))',t); END LOOP; END $$;
CREATE POLICY "Fichiers après validation" ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated USING (bucket_id <> 'pieces-jointes' OR (SELECT public.is_member())) WITH CHECK (bucket_id <> 'pieces-jointes' OR (SELECT public.is_member()));