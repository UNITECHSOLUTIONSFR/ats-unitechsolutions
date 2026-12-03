-- Retours de l'équipe sur un profil pour une mission : 4 niveaux et un motif (décision de l'utilisatrice du 03/12/2026).
-- « bon » devient « tres_bon » ; « pas » reste « pas ».
alter table public.retours_matching drop constraint if exists retours_matching_avis_check;
update public.retours_matching set avis = 'tres_bon' where avis = 'bon';
alter table public.retours_matching add constraint retours_matching_avis_check check (avis in ('tres_bon', 'partiel', 'moyen', 'pas'));
alter table public.retours_matching add column if not exists motif text;
alter table public.retours_matching drop constraint if exists retours_matching_motif_check;
alter table public.retours_matching add constraint retours_matching_motif_check
  check (motif is null or motif in ('metier', 'junior', 'senior', 'competence', 'localisation', 'disponibilite'));
