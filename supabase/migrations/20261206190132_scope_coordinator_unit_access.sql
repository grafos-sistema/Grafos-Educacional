ALTER TABLE public.user_institutions
ADD COLUMN IF NOT EXISTS "managesAllUnits" BOOLEAN NOT NULL DEFAULT FALSE;

-- Keep a primary institution link for existing coordinators so their current
-- institution can be assigned an explicit scope.
INSERT INTO public.user_institutions (
  "id",
  "userId",
  "institutionId",
  "isActive",
  "isPrimary",
  "managesAllUnits",
  "createdAt",
  "updatedAt"
)
SELECT
  gen_random_uuid()::text,
  users."id",
  users."institutionId",
  TRUE,
  TRUE,
  FALSE,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM public.users AS users
WHERE users."role" = 'COORDINATOR'
  AND users."institutionId" IS NOT NULL
ON CONFLICT ("userId", "institutionId") DO NOTHING;

-- Before this migration, coordinators with no unit links were implicitly
-- allowed into every unit. Preserve that behavior only for institutions to
-- which the coordinator has an active membership.
UPDATE public.user_institutions AS memberships
SET
  "managesAllUnits" = TRUE,
  "updatedAt" = CURRENT_TIMESTAMP
FROM public.users AS users
WHERE users."id" = memberships."userId"
  AND users."role" = 'COORDINATOR'
  AND memberships."isActive" = TRUE
  AND NOT EXISTS (
    SELECT 1
    FROM public.user_units AS unit_memberships
    JOIN public.institution_units AS units
      ON units."id" = unit_memberships."unitId"
    WHERE unit_memberships."userId" = memberships."userId"
      AND unit_memberships."isActive" = TRUE
      AND units."institutionId" = memberships."institutionId"
  );
