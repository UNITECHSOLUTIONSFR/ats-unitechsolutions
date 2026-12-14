-- Lancements de tâches perdus (14/12/2026, décision de l'utilisatrice, option A).
-- Constat : un appel de la base vers le site envoyé entre ~75 et ~115 s après le précédent échoue
-- (« Error in the HTTP2 framing layer » : la base réutilise une connexion que le site a déjà fermée).
-- Correction : chaque lancement est noté ; chaque minute, un lancement revenu avec cette erreur est refait UNE fois.

create table if not exists public.lancements_taches (
  requete_id bigint primary key,          -- identifiant de l'appel (net._http_response.id)
  tache text not null,
  lance_le timestamptz not null default now(),
  relance_de bigint,                      -- rempli si ce lancement est la relance d'un lancement perdu
  relance_le timestamptz                  -- rempli quand ce lancement perdu a été relancé
);
alter table public.lancements_taches enable row level security; -- aucune règle : lecture et écriture réservées au serveur

create or replace function public.lancer_tache_planifiee(p_tache text, p_relance_de bigint default null)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_secret text;
  v_id bigint;
begin
  if p_tache not in ('excel', 'cv', 'emails', 'sauvegarde', 'trello', 'matching', 'excel_lecture', 'collective') then
    raise exception 'Tâche inconnue : %', p_tache;
  end if;
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cron_secret' limit 1;
  if v_secret is null or v_secret = '' then
    return; -- secret pas encore enregistré : rien n'est lancé
  end if;
  v_id := net.http_get(
    url := 'https://ats-unitechsolutions.vercel.app/api/cron/' || p_tache,
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret),
    timeout_milliseconds := 330000
  );
  insert into public.lancements_taches (requete_id, tache, relance_de) values (v_id, p_tache, p_relance_de)
    on conflict (requete_id) do nothing;
end;
$function$;

-- L'ancienne version (un seul paramètre) est remplacée par celle-ci (le 2e paramètre a une valeur par défaut).
drop function if exists public.lancer_tache_planifiee(text);
revoke all on function public.lancer_tache_planifiee(text, bigint) from public, anon, authenticated;
grant execute on function public.lancer_tache_planifiee(text, bigint) to service_role;

-- Relance une fois les lancements perdus (erreur de connexion, aucune réponse du site) de la dernière heure.
-- Une relance n'est jamais relancée.
create or replace function public.relancer_lancements_perdus()
returns integer
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  l record;
  n integer := 0;
begin
  for l in
    select t.requete_id, t.tache
    from public.lancements_taches t
    join net._http_response r on r.id = t.requete_id
    where t.lance_le > now() - interval '1 hour'
      and t.relance_le is null
      and t.relance_de is null
      and r.status_code is null
      and r.error_msg ilike '%HTTP2 framing%'
  loop
    update public.lancements_taches set relance_le = now() where requete_id = l.requete_id;
    perform public.lancer_tache_planifiee(l.tache, l.requete_id);
    n := n + 1;
  end loop;
  delete from public.lancements_taches where lance_le < now() - interval '7 days';
  return n;
end;
$function$;
revoke all on function public.relancer_lancements_perdus() from public, anon, authenticated;

select cron.schedule('ats-relance-lancements', '* * * * *', 'select public.relancer_lancements_perdus()');
