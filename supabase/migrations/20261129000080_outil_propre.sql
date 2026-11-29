-- Outil propre (29/11/2026, accord de l'utilisatrice, points 1 à 4) : chaque tâche ne travaille que sur ce qui a changé.

-- 2. Empreintes de sens : seulement les fiches modifiées depuis la dernière vérification (et celles qui n'en ont pas encore),
--    au lieu de recalculer le texte de toute la base (12 s à chaque passage).
create or replace function public.textes_a_empreinter_depuis(p_depuis timestamptz, p_limite integer)
returns table(consultant_id uuid, texte text, empreinte_texte text)
language sql stable set search_path = public as $$
  with candidats as (
    select c.id from consultants c where c.updated_at > p_depuis
    union select p.consultant_id from profils p where p.updated_at > p_depuis
    union select t.consultant_id from textes_consultants t where t.updated_at > p_depuis
    union select cc.consultant_id from consultant_competences cc where cc.updated_at > p_depuis
    union select c.id from consultants c where not exists (select 1 from empreintes_consultants e where e.consultant_id = c.id)
  ),
  textes as (
    select c.id,
      left(concat_ws(E'\n',
        'Poste : ' || nullif(c.intitule_poste, ''),
        'Résumé : ' || nullif(p.resume, ''),
        'Expérience : ' || p.annees_experience || ' ans',
        'Compétences : ' || (select string_agg(k.nom_canonique, ', ' order by cc.annees desc nulls last)
                             from consultant_competences cc join competences k on k.id = cc.competence_id where cc.consultant_id = c.id),
        'CV : ' || nullif(t.texte, '')), 8000) as texte
    from consultants c
    join candidats x on x.id = c.id
    left join profils p on p.consultant_id = c.id
    left join textes_consultants t on t.consultant_id = c.id
    where c.statut <> 'inactif'
  )
  select x.id, x.texte, md5(x.texte)
  from textes x
  left join empreintes_consultants e on e.consultant_id = x.id
  where length(x.texte) > 20 and (e.consultant_id is null or e.empreinte_texte <> md5(x.texte))
  limit greatest(p_limite, 0);
$$;
revoke execute on function public.textes_a_empreinter_depuis(timestamptz, integer) from public, anon, authenticated;
grant execute on function public.textes_a_empreinter_depuis(timestamptz, integer) to service_role;

-- 3. Compétences des missions ouvertes : une fois par nuit (3 h 55, heure de Paris) au lieu de toutes les 3 heures.
do $$
declare v_id bigint;
begin
  if to_regclass('cron.job') is null then return; end if;
  select jobid into v_id from cron.job where jobname = 'ats-competences-textes';
  if v_id is not null then perform cron.alter_job(v_id, schedule := '55 2 * * *'); end if;
end $$;

-- 1. Date de la dernière empreinte lue en une seule question par le matching (index).
create index if not exists empreintes_consultants_maj on public.empreintes_consultants (updated_at desc);
