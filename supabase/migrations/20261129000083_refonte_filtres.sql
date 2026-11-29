-- Refonte visuelle (29/11/2026, accord de l'utilisatrice : 2a TJM chiffré, 2b disponibles sous 15 / 30 jours).
-- Filtres rapides ajoutés à la liste Consultants et chiffres du bas de l'écran. Rien n'est modifié dans les données.

-- TJM chiffré lu dans la case libre « TJM / salaire » : premier nombre, seulement s'il ressemble à un tarif journalier
-- (entre 100 et 2 000 €) ; « 45k », « CDI », « ASAP »… ne sont pas des TJM et restent vides.
create or replace function public.tjm_chiffre(t text) returns numeric
language sql immutable parallel safe set search_path = '' as $$
  select case when m[2] is null and m[1]::numeric between 100 and 2000 then m[1]::numeric end
  from (select regexp_match(coalesce(t, ''), '(\d{2,4})(?:[.,]\d+)?\s*([kK])?') as m) x
$$;

CREATE OR REPLACE FUNCTION public.tableau_lignes_retenues(p jsonb)
 RETURNS SETOF tableau_vue
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with crit as materialized (
    select coalesce(p -> 'filtres', '{}'::jsonb) as filtres,
           array(select jsonb_array_elements_text(coalesce(p -> 'mots', '[]'))) as mots,
           array(select jsonb_array_elements_text(coalesce(p -> 'chiffres', '[]'))) as chiffres,
           array_remove(array(select jsonb_array_elements_text(coalesce(p -> 'rapides', '[]'))) || nullif(coalesce(p ->> 'vue', ''), ''), null) as rapides,
           array(select (jsonb_array_elements_text(coalesce(p -> 'ids_cv', '[]'))))::uuid[] as ids_cv,
           p ->> 'sauf' as sauf,
           (now() at time zone 'Europe/Paris')::date as jour
  )
  select t.* from tableau_vue t, crit c
  where (select public.est_utilisateur_actif() or coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') = 'service_role') and
    -- Filtres de colonne (comme Excel) : la valeur affichée doit être cochée ; « (Vides) » = case vide.
    not exists (
      select 1 from jsonb_each(c.filtres) f
      where f.key is distinct from c.sauf
        and not (coalesce(nullif(t.affiche ->> f.key, ''), '(Vides)') in (select jsonb_array_elements_text(f.value)))
    )
    -- Recherche : chaque mot dans une colonne (ou un numéro, quel que soit son format), ou bien le CV contient les mots.
    and (
      cardinality(c.mots) = 0
      or t.consultant_id = any (c.ids_cv)
      or not exists (
        select 1 from generate_subscripts(c.mots, 1) i
        where strpos(t.recherche, c.mots[i]) = 0
          and (coalesce(c.chiffres[i], '') = '' or strpos(t.chiffres, c.chiffres[i]) = 0)
      )
    )
    -- Filtres rapides et vues du jour.
    and (not ('cv' = any (c.rapides)) or t.cv_analyse)
    and (not ('semaine' = any (c.rapides)) or t.cree_le > now() - interval '7 days')
    and (not ('a_verifier' = any (c.rapides)) or t.dispo_maj is null or t.dispo_maj < now() - interval '90 days')
    and (not ('disponibles' = any (c.rapides)) or t.dispo ~* '(imm[ée]diat|asap|^\s*disponible\s*$)' or t.dispo_le <= c.jour)
    and (not ('email_jour' = any (c.rapides)) or (t.source = 'email' and (t.cree_le at time zone 'Europe/Paris')::date = c.jour))
    and (not ('sharepoint_jour' = any (c.rapides)) or (t.source = 'sharepoint' and (t.cree_le at time zone 'Europe/Paris')::date = c.jour))
    -- Statuts de la fiche (26/11/2026) : consultants Unitech en mission, en mission ailleurs, à ne pas contacter.
    and (not ('unitech' = any (c.rapides)) or t.statut = 'en_mission_unitech')
    and (not ('ailleurs' = any (c.rapides)) or t.statut = 'en_mission_ailleurs')
    and (not ('ne_pas_contacter' = any (c.rapides)) or t.statut = 'ne_pas_contacter')
    -- Refonte visuelle (29/11/2026, accord 2a et 2b) : disponibles sous 15 / 30 jours, TJM chiffré inférieur à 650 €.
    and (not ('dispo15' = any (c.rapides)) or t.dispo ~* '(imm[ée]diat|asap|^\s*disponible\s*$)' or t.dispo_le <= c.jour + 15)
    and (not ('dispo30' = any (c.rapides)) or t.dispo ~* '(imm[ée]diat|asap|^\s*disponible\s*$)' or t.dispo_le <= c.jour + 30)
    and (not ('tjm650' = any (c.rapides)) or (select public.tjm_chiffre(k.tjm_salaire) from consultants k where k.id = t.consultant_id) < 650);
$function$;

-- Chiffres du bas de l'écran Consultants : disponibles sous 30 jours, TJM moyen (TJM chiffrés seulement), disponibles maintenant.
create or replace function public.consultants_chiffres() returns jsonb
language sql stable security definer set search_path = 'public' as $$
  select case when public.est_utilisateur_actif() or coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') = 'service_role' then jsonb_build_object(
    'dispo30', (select count(*) from tableau_vue t where t.dispo ~* '(imm[ée]diat|asap|^\s*disponible\s*$)' or t.dispo_le <= (now() at time zone 'Europe/Paris')::date + 30),
    'dispo_maintenant', (select count(*) from tableau_vue t where t.dispo ~* '(imm[ée]diat|asap|^\s*disponible\s*$)' or t.dispo_le <= (now() at time zone 'Europe/Paris')::date),
    'tjm_moyen', (select round(avg(public.tjm_chiffre(tjm_salaire))) from consultants where public.tjm_chiffre(tjm_salaire) is not null),
    'tjm_nombre', (select count(*) from consultants where public.tjm_chiffre(tjm_salaire) is not null)
  ) end
$$;
revoke all on function public.consultants_chiffres() from public, anon;
grant execute on function public.consultants_chiffres() to authenticated, service_role;
grant execute on function public.tjm_chiffre(text) to authenticated, service_role;
