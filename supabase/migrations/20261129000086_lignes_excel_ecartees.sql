-- Lignes de l'Excel écartées de l'outil (décision 3B de l'utilisatrice, 29/11/2026) : fiches sans coordonnées ou sans CV
-- supprimées de l'outil ; l'Excel d'origine les garde, mais la synchronisation de nuit ne recrée plus ni la fiche ni la
-- ligne dans la liste Consultants. Clé = contenu de la ligne (sans son numéro) : si quelqu'un modifie la ligne dans
-- l'Excel, elle revient (quelqu'un s'en occupe à nouveau).
create table if not exists public.lignes_excel_ecartees (
  cle text primary key,
  consultant_id uuid,
  nom text,
  motif text,
  ecarte_le timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.lignes_excel_ecartees enable row level security;
drop policy if exists lignes_excel_ecartees_lecture on public.lignes_excel_ecartees;
create policy lignes_excel_ecartees_lecture on public.lignes_excel_ecartees for select to authenticated using ((select public.est_utilisateur_actif()));
