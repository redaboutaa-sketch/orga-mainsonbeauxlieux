CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  pole_id uuid REFERENCES public.poles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000),
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_pole_at_idx ON public.messages (pole_id, at DESC);
CREATE INDEX messages_author_idx ON public.messages (author_id);
CREATE INDEX messages_at_idx ON public.messages (at DESC);

GRANT SELECT, INSERT, DELETE ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Accès après validation" ON public.messages AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.is_member())) WITH CHECK ((SELECT public.is_member()));
CREATE POLICY "Lecture des messages" ON public.messages FOR SELECT TO authenticated
  USING ((SELECT public.is_member()));
CREATE POLICY "Envoi d'un message" ON public.messages FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_member()) AND author_id = (SELECT auth.uid()));
CREATE POLICY "Retrait d'un message" ON public.messages FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()) OR author_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.messages_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  if auth.uid() is not null then
    new.author_id := auth.uid();
    new.at := now();
  end if;
  new.body := btrim(new.body);
  return new;
end $$;
CREATE TRIGGER messages_guard BEFORE INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.messages_guard();

CREATE OR REPLACE FUNCTION public.messages_after() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare
  _who uuid;
  _where text := coalesce((select name from public.poles where id = new.pole_id), 'Toute l''équipe');
begin
  if auth.uid() is null then return null; end if;
  for _who in
    select p.id from public.profiles p
    where p.active and p.access_approved and p.id <> new.author_id
      and (new.pole_id is null or new.pole_id = any(p.pole_ids))
      and not exists (
        select 1 from public.notifications n
        where n.user_id = p.id and n.kind = 'message' and not n.read and n.ref is not distinct from new.pole_id)
  loop
    perform public._notify(_who, 'message', 'Nouveau message — ' || _where, public._my_name() || ' : ' || left(new.body, 120), '/messages', new.pole_id);
  end loop;
  return null;
end $$;
CREATE TRIGGER messages_after AFTER INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.messages_after();

ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;