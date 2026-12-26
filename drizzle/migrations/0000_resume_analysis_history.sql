CREATE TABLE public.resume_analyses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  target_role text,
  ats_score integer NOT NULL,
  job_match_score integer,
  summary text NOT NULL,
  analysis jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX resume_analyses_user_created_idx ON public.resume_analyses (user_id, created_at DESC);

ALTER TABLE public.resume_analyses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own resume analyses"
  ON public.resume_analyses FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));

CREATE POLICY "Users can create their own resume analyses"
  ON public.resume_analyses FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Users can delete their own resume analyses"
  ON public.resume_analyses FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));