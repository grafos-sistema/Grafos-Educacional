-- A municipality is represented by the existing institution tenant.
-- Keep the existing logo column as the Prefeitura/municipality logo and add
-- an optional SEMED logo for reports and institutional surfaces.
ALTER TABLE public.institutions
  ADD COLUMN IF NOT EXISTS "semedLogo" text;

COMMENT ON COLUMN public.institutions.logo IS
  'Logo principal da Prefeitura/Município';

COMMENT ON COLUMN public.institutions."semedLogo" IS
  'Logo complementar da Secretaria Municipal de Educação (SEMED)';
