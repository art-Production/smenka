CREATE TABLE IF NOT EXISTS smenka_plan_versions (
  id text PRIMARY KEY,
  program text NOT NULL CHECK (program IN ('biu', 'beg')),
  filename text NOT NULL,
  active boolean NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX IF NOT EXISTS smenka_one_active_plan
  ON smenka_plan_versions (program) WHERE active;

CREATE TABLE IF NOT EXISTS smenka_plan_rows (
  plan_id text REFERENCES smenka_plan_versions(id),
  row_number integer CHECK (row_number > 0),
  discipline text NOT NULL,
  source_text text NOT NULL,
  PRIMARY KEY (plan_id, row_number)
);

CREATE TABLE IF NOT EXISTS smenka_learning_links (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  task_id text NOT NULL,
  skill_id text NOT NULL,
  plan_id text NOT NULL,
  row_number integer NOT NULL,
  quote text NOT NULL,
  explanation text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_at timestamptz,
  FOREIGN KEY (plan_id, row_number) REFERENCES smenka_plan_rows(plan_id, row_number),
  UNIQUE (task_id, plan_id, row_number)
);
