-- Export de la configuration (29/11/2026) : nom, horaire et état des tâches planifiées, sans la commande (qui contient
-- l'adresse appelée) ; lisible seulement avec la clé serveur. En plpgsql : se crée aussi sur une base sans pg_cron (tests).
create or replace function public.taches_planifiees_resume() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  if to_regclass('cron.job') is null then return '[]'::jsonb; end if;
  execute $q$select coalesce(jsonb_agg(jsonb_build_object('nom', jobname, 'horaire_utc', schedule, 'active', active) order by jobname), '[]'::jsonb) from cron.job$q$ into r;
  return r;
end
$$;
revoke all on function public.taches_planifiees_resume() from public, anon, authenticated;
grant execute on function public.taches_planifiees_resume() to service_role;
