-- Suivi au quotidien (29/12/2026, liste validée par l'utilisatrice) : rappels, type de contact sur les notes, viviers,
-- et lectures des écrans « Suivi » (dossiers incomplets, doublons probables, envois sans réponse, missions sans envoi).
-- Aucune IA, aucune donnée existante modifiée : uniquement des ajouts.

-- 1. Rappels : « à rappeler le … » sur une fiche, pour une personne de l'équipe.
create table if not exists rappels (
  id             uuid primary key default gen_random_uuid(),
  consultant_id  uuid not null references consultants (id) on delete cascade,
  pour           uuid not null references utilisateurs (id) on delete cascade default auth.uid(),
  le             date not null,
  motif          text not null default '' check (length(motif) <= 300),
  fait_le        timestamptz,
  cree_par       uuid references utilisateurs (id) on delete set null default auth.uid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists rappels_a_faire_idx on rappels (pour, le) where fait_le is null;
create index if not exists rappels_fiche_idx on rappels (consultant_id);
alter table rappels enable row level security;
create policy rappels_lecture on rappels for select to authenticated using (est_utilisateur_actif());
create policy rappels_ajout on rappels for insert to authenticated with check (est_utilisateur_actif() and cree_par = auth.uid());
create policy rappels_maj on rappels for update to authenticated using (est_utilisateur_actif()) with check (est_utilisateur_actif());
create policy rappels_retrait on rappels for delete to authenticated using (cree_par = auth.uid() or pour = auth.uid() or est_admin());
grant select, insert, update, delete on rappels to authenticated;
create trigger rappels_maj_date before update on rappels for each row execute function maj_updated_at();

-- 2. Journal des contacts : chaque note dit si c'était un appel, un email, un rendez-vous ou une simple note.
alter table notes_consultant add column if not exists type text not null default 'note'
  check (type in ('note', 'appel', 'email', 'rendez_vous'));

-- 3. Viviers : listes de consultants nommées par l'équipe et partagées (« Java dispo Paris »).
create table if not exists viviers (
  id          uuid primary key default gen_random_uuid(),
  nom         text not null unique check (length(trim(nom)) between 1 and 80),
  cree_par    uuid references utilisateurs (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create table if not exists viviers_consultants (
  vivier_id      uuid not null references viviers (id) on delete cascade,
  consultant_id  uuid not null references consultants (id) on delete cascade,
  ajoute_par     uuid references utilisateurs (id) on delete set null default auth.uid(),
  created_at     timestamptz not null default now(),
  primary key (vivier_id, consultant_id)
);
create index if not exists viviers_consultants_fiche_idx on viviers_consultants (consultant_id);
alter table viviers enable row level security;
alter table viviers_consultants enable row level security;
create policy viviers_lecture on viviers for select to authenticated using (est_utilisateur_actif());
create policy viviers_ajout on viviers for insert to authenticated with check (est_utilisateur_actif() and cree_par = auth.uid());
create policy viviers_maj on viviers for update to authenticated using (est_utilisateur_actif()) with check (est_utilisateur_actif());
-- Un vivier n'est supprimé que par celui qui l'a créé ou par un administrateur (les fiches, elles, ne sont jamais touchées).
create policy viviers_retrait on viviers for delete to authenticated using (cree_par = auth.uid() or est_admin());
create policy viviers_membres_lecture on viviers_consultants for select to authenticated using (est_utilisateur_actif());
create policy viviers_membres_ajout on viviers_consultants for insert to authenticated with check (est_utilisateur_actif());
create policy viviers_membres_retrait on viviers_consultants for delete to authenticated using (est_utilisateur_actif());
grant select, insert, update, delete on viviers to authenticated;
grant select, insert, delete on viviers_consultants to authenticated;
create trigger viviers_maj_date before update on viviers for each row execute function maj_updated_at();

-- 4. Dossiers incomplets : même règle que le taux de dossiers complets (29/11/2026) : CV, coordonnées, disponibilité, TJM.
create or replace function public.dossiers_incomplets(p_debut integer, p_nombre integer)
returns table (id uuid, prenom text, nom text, statut text, sans_cv boolean, sans_coordonnees boolean, sans_dispo boolean, sans_tjm boolean, total bigint)
language sql stable security definer set search_path = 'public' as $$
  with f as (
    select k.id, k.prenom, k.nom, k.statut::text as statut, k.updated_at,
      not exists (select 1 from documents d where d.consultant_id = k.id and not coalesce(d.supprime_sharepoint, false)) as sans_cv,
      coalesce(k.email, '') = '' and coalesce(k.telephone_e164, '') = '' as sans_coordonnees,
      coalesce(k.disponibilite, '') = '' and k.disponible_le is null as sans_dispo,
      coalesce(k.tjm_salaire, '') = '' as sans_tjm
    from consultants k
    where public.est_utilisateur_actif() and k.statut <> 'ne_pas_contacter'
  ), g as (select * from f where sans_cv or sans_coordonnees or sans_dispo or sans_tjm)
  select g.id, g.prenom, g.nom, g.statut, g.sans_cv, g.sans_coordonnees, g.sans_dispo, g.sans_tjm, count(*) over ()
  from g order by g.updated_at desc offset greatest(p_debut, 0) limit greatest(p_nombre, 0)
$$;
grant execute on function public.dossiers_incomplets(integer, integer) to authenticated;

-- 5. Doublons probables, règle générale : même prénom + nom, même email ou même téléphone (toute la base, à chaque lecture).
create or replace function public.doublons_probables()
returns table (motif text, valeur text, ids uuid[])
language sql stable security definer set search_path = 'public' as $$
  select * from (
    select 'nom'::text, lower(trim(prenom)) || ' ' || lower(trim(nom)), array_agg(id order by created_at)
      from consultants where public.est_utilisateur_actif() and trim(coalesce(nom, '')) <> '' and trim(coalesce(prenom, '')) <> ''
      group by lower(trim(prenom)), lower(trim(nom)) having count(*) > 1
    union all
    select 'email', lower(trim(email)), array_agg(id order by created_at)
      from consultants where public.est_utilisateur_actif() and trim(coalesce(email, '')) <> ''
      group by lower(trim(email)) having count(*) > 1
    union all
    select 'telephone', telephone_e164, array_agg(id order by created_at)
      from consultants where public.est_utilisateur_actif() and coalesce(telephone_e164, '') <> ''
      group by telephone_e164 having count(*) > 1
  ) d order by 1, 2
$$;
grant execute on function public.doublons_probables() to authenticated;

-- 6. Envois au client sans réponse : profils « envoyé au client », avec la date de l'envoi (dernier passage à ce statut).
create or replace function public.envois_en_attente()
returns table (proposition_id uuid, mission_id uuid, intitule text, client text, consultant_id uuid, prenom text, nom text, envoye_le timestamptz)
language sql stable security definer set search_path = 'public' as $$
  select p.id, m.id, m.intitule, m.client, k.id, k.prenom, k.nom,
    coalesce((select max(h.created_at) from propositions_historique h where h.proposition_id = p.id and h.nouveau_statut = 'envoye_client'), p.updated_at)
  from propositions p join missions m on m.id = p.mission_id join consultants k on k.id = p.consultant_id
  where public.est_utilisateur_actif() and p.statut = 'envoye_client' and m.statut in ('ouverte', 'chez_client', 'en_pause')
  order by 8 asc
$$;
grant execute on function public.envois_en_attente() to authenticated;

-- 7. Missions ouvertes sans aucun profil envoyé au client (ni retenu), des plus anciennes aux plus récentes.
create or replace function public.missions_sans_envoi()
returns table (id uuid, intitule text, client text, trello_colonne text, responsable_id uuid, created_at timestamptz, proposes bigint)
language sql stable security definer set search_path = 'public' as $$
  select m.id, m.intitule, m.client, m.trello_colonne, m.responsable_id, m.created_at,
    (select count(*) from propositions p where p.mission_id = m.id)
  from missions m
  where public.est_utilisateur_actif() and m.statut = 'ouverte'
    and not exists (select 1 from propositions p where p.mission_id = m.id and p.statut in ('envoye_client', 'retenu'))
    and not exists (select 1 from propositions_historique h join propositions p on p.id = h.proposition_id
                    where p.mission_id = m.id and h.nouveau_statut in ('envoye_client', 'retenu'))
  order by m.created_at asc
$$;
grant execute on function public.missions_sans_envoi() to authenticated;
