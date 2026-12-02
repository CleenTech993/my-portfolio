alter table public.projects
  add column if not exists problem_statement text,
  add column if not exists proposed_solution text,
  add column if not exists key_features text[] not null default '{}',
  add column if not exists my_role text,
  add column if not exists development_challenges text,
  add column if not exists technical_decisions text,
  add column if not exists project_outcomes text;
