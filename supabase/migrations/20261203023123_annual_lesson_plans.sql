ALTER TABLE public.lesson_plans
  ADD COLUMN IF NOT EXISTS "academicYearId" text,
  ADD COLUMN IF NOT EXISTS content text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS observations text,
  ADD COLUMN IF NOT EXISTS "periodPlans" jsonb;

UPDATE public.lesson_plans AS plan
SET "academicYearId" = period."academicYearId"
FROM public.academic_periods AS period
WHERE plan."academicPeriodId" = period.id;

ALTER TABLE public.lesson_plans
  ALTER COLUMN "academicYearId" SET NOT NULL,
  ALTER COLUMN "academicPeriodId" DROP NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'lesson_plans_academicyearid_fkey'
      AND conrelid = 'public.lesson_plans'::regclass
  ) THEN
    ALTER TABLE public.lesson_plans
      ADD CONSTRAINT lesson_plans_academicYearId_fkey
      FOREIGN KEY ("academicYearId")
      REFERENCES public.academic_years (id)
      ON DELETE CASCADE
      ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS lesson_plans_academicYearId_idx
  ON public.lesson_plans ("academicYearId");

CREATE INDEX IF NOT EXISTS lesson_plans_classSubjectId_academicYearId_idx
  ON public.lesson_plans ("classSubjectId", "academicYearId");

CREATE UNIQUE INDEX IF NOT EXISTS lesson_plans_one_annual_plan_per_assignment_idx
  ON public.lesson_plans ("teacherId", "classSubjectId", "academicYearId")
  WHERE "academicPeriodId" IS NULL;
