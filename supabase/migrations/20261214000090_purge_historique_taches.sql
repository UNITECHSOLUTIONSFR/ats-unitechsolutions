-- Historique des tâches planifiées (14/12/2026, décision de l'utilisatrice, option A) : chaque nuit, les lignes
-- de plus de 30 jours de cron.job_run_details sont effacées (seul le contrôle du matin les lit, sur 30 h).
select cron.schedule('ats-purge-historique', '40 3 * * *',
  $$delete from cron.job_run_details where start_time < now() - interval '30 days'$$);
