DO $$
BEGIN
  CREATE TYPE public."GradeAssessmentKind" AS ENUM (
    'REGULAR',
    'SECOND_CALL',
    'RECOVERY',
    'FINAL'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.grades
  ADD COLUMN IF NOT EXISTS "assessmentKind" public."GradeAssessmentKind"
    NOT NULL DEFAULT 'REGULAR',
  ADD COLUMN IF NOT EXISTS "replacesSlot" public."AssessmentSlot";

CREATE INDEX IF NOT EXISTS "grades_assessmentKind_idx"
  ON public.grades ("assessmentKind");

CREATE INDEX IF NOT EXISTS "grades_replacesSlot_idx"
  ON public.grades ("replacesSlot");
