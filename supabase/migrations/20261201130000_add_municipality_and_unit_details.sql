alter table public.institutions
  add column if not exists "displayName" text,
  add column if not exists "ibgeCode" text,
  add column if not exists "academicSettings" jsonb,
  add column if not exists "brandPrimaryColor" text,
  add column if not exists "brandSecondaryColor" text;

alter table public.institution_units
  add column if not exists "displayName" text,
  add column if not exists "inepCode" text,
  add column if not exists "educationLevels" text[] not null default '{}',
  add column if not exists "shifts" text[] not null default '{}',
  add column if not exists "logo" text;
