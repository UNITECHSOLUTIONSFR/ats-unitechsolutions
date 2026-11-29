-- Synchronisation Excel (29/11/2026, accord de l'utilisatrice) : une seule copie par ligne Excel dans chaque fiche.
-- Sauvegarde d'abord des copies actuelles (rien n'est perdu), puis on garde la copie la plus récente de chaque ligne.
create table if not exists public.sauvegarde_donnees_excel (
  consultant_id uuid primary key,
  donnees_excel jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.sauvegarde_donnees_excel enable row level security;
-- Aucun accès depuis l'application : lecture réservée au serveur (clé de service).

insert into public.sauvegarde_donnees_excel (consultant_id, donnees_excel)
select c.id, c.donnees_excel from public.consultants c
where jsonb_typeof(c.donnees_excel) = 'array'
  and jsonb_array_length(c.donnees_excel) > (select count(distinct e ->> 'ligne') from jsonb_array_elements(c.donnees_excel) e)
on conflict (consultant_id) do nothing;

update public.consultants c
set donnees_excel = (
  select jsonb_agg(x.e order by x.ord)
  from (
    select distinct on (t.e ->> 'ligne') t.e, t.ord
    from jsonb_array_elements(c.donnees_excel) with ordinality t(e, ord)
    order by t.e ->> 'ligne', t.ord desc
  ) x
)
where c.id in (select consultant_id from public.sauvegarde_donnees_excel);
