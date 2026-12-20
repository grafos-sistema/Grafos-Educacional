import TeacherPortalPreview, { type SectionId } from './TeacherPortalPreview';

const SECTIONS = new Set<SectionId>([
  'dashboard', 'schedule', 'classes', 'subjects', 'attendance', 'contents', 'activities',
  'reports', 'grades', 'rankings', 'plans', 'questions', 'communication', 'settings',
]);

export default async function TeacherPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ menu?: string | string[] }>;
}) {
  const { menu } = await searchParams;
  const initialSection = typeof menu === 'string' && SECTIONS.has(menu as SectionId)
    ? menu as SectionId
    : 'dashboard';

  return <TeacherPortalPreview initialSection={initialSection} />;
}
