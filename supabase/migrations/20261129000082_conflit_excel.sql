-- Règle « la dernière modification gagne » (29/11/2026) : une case changée à la fois dans l'outil et dans l'Excel n'est
-- jamais écrasée ; une alerte « Conflit avec l'Excel » propose de garder l'une ou l'autre valeur en un clic.
alter type public.type_alerte add value if not exists 'conflit_excel';
