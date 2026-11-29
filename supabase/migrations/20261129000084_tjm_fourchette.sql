-- Règle du TJM chiffré (décision de l'utilisatrice, 29/11/2026) :
-- une fourchette donne la moyenne (« 500-600 », « 500 / 600 », « 500 à 600 » → 550) ;
-- un montant avec « k » est un salaire annuel, jamais un TJM (« 45k », « 52-55k ») ;
-- « 1 200 € » : l'espace des milliers est retiré ;
-- on garde le premier montant (ou la première fourchette) entre 100 et 2 000 € (« 35K - 40K / 350 - 400 » → 375).
create or replace function public.tjm_chiffre(t text) returns numeric
language sql immutable parallel safe set search_path = '' as $$
  select v from (
    select case when m[2] is null and m[4] is null
                then round(case when m[3] is null then m[1]::numeric else (m[1]::numeric + m[3]::numeric) / 2 end) end as v, n
    from regexp_matches(regexp_replace(coalesce(t, ''), '(\d)\s(?=\d{3}\M)', '\1', 'g'),
      '(\d{2,4})(?:[.,]\d+)?\s*([kK])?(?:\s*(?:€|euros?)?\s*(?:-|–|/|à)\s*(\d{2,4})(?:[.,]\d+)?\s*([kK])?)?', 'g')
      with ordinality as x(m, n)
  ) y
  where v between 100 and 2000
  order by n
  limit 1
$$;
