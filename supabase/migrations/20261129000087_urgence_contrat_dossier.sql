-- 29/11/2026, règles de l'utilisatrice :
-- 1) Mission urgente : date limite pour positionner quelqu'un (lue dans la description Trello « Date limite de réponse »,
--    « Deadline réponse », sinon date limite de la carte Trello, sinon demandée à l'équipe à l'arrivée de la mission).
-- 2) Type de contrat du consultant (Freelance / Régie, CDI ESN / Portage, les deux) : demandé à l'ouverture de la fiche.
-- 3) Dossier complet = CV + coordonnées + disponibilité + TJM : taux affiché dans l'écran Consultants.
alter table public.missions add column if not exists date_limite date;
alter table public.missions add column if not exists date_limite_source text check (date_limite_source in ('description', 'trello', 'equipe'));
alter table public.consultants add column if not exists type_contrat text check (type_contrat in ('freelance', 'cdi', 'les_deux'));

create or replace function public.consultants_chiffres() returns jsonb
language sql stable security definer set search_path = 'public' as $$
  select case when public.est_utilisateur_actif() or coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') = 'service_role' then jsonb_build_object(
    'dispo30', (select count(*) from tableau_vue t where t.dispo ~* '(imm[ée]diat|asap|^\s*disponible\s*$)' or t.dispo_le <= (now() at time zone 'Europe/Paris')::date + 30),
    'dispo_maintenant', (select count(*) from tableau_vue t where t.dispo ~* '(imm[ée]diat|asap|^\s*disponible\s*$)' or t.dispo_le <= (now() at time zone 'Europe/Paris')::date),
    'tjm_moyen', (select round(avg(public.tjm_chiffre(tjm_salaire))) from consultants where public.tjm_chiffre(tjm_salaire) is not null),
    'tjm_nombre', (select count(*) from consultants where public.tjm_chiffre(tjm_salaire) is not null),
    -- Dossier complet : CV (document actif), coordonnées (email ou téléphone), disponibilité (texte ou date), TJM renseigné.
    'dossiers_complets', (select count(*) from consultants k
       where (coalesce(k.email, '') <> '' or coalesce(k.telephone_e164, '') <> '')
         and (coalesce(k.disponibilite, '') <> '' or k.disponible_le is not null)
         and coalesce(k.tjm_salaire, '') <> ''
         and exists (select 1 from documents d where d.consultant_id = k.id and not coalesce(d.supprime_sharepoint, false))),
    'dossiers_total', (select count(*) from consultants)
  ) end
$$;
