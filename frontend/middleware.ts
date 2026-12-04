import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { serverCookies } from './src/lib/cookies';

// Public routes that don't require authentication
const publicRoutes = [
  '/',
  '/preview-municipio', // Prévia pública do portal institucional municipal
  '/preview-login-escola', // Prévia visual sem autenticação do login de unidade
  '/preview-forgot-password', // Prévia visual sem autenticação da recuperação de senha
  '/login',
  '/login/super-admin',
  '/login/admin',
  '/login/professor',
  '/login/aluno',
  '/login/responsaveis',
  '/forgot-password',
  '/reset-password',
  '/select-profile', // Allow profile selection after login
  '/institutions', // Public institution selection page for municipality deployments
  '/escola', // Login da unidade selecionada no portal municipal
  '/register', // Public registration page
  '/pending-approval',
];

// Auth routes that should redirect to dashboard if already logged in
const authRoutes = [
  '/login',
  '/login/super-admin',
  '/login/admin',
  '/login/professor',
  '/login/aluno',
  '/login/responsaveis',
  '/forgot-password'
];

// These pages are shared by all authenticated profiles. They must be checked
// independently from the role-specific route prefixes below; otherwise a
// valid user is redirected to their dashboard when opening Meu Perfil or
// Configurações.
const sharedAuthenticatedRoutes = ['/perfil', '/configuracoes'];

// Role-based route access
const roleRoutes: Record<string, string[]> = {
  SUPER_ADMIN_GLOBAL: ['/super-admin', '/admin', '/coordinator', '/professor', '/aluno', '/responsaveis', '/reports', '/communication'],
  SUPER_ADMIN: ['/super-admin', '/admin', '/coordinator', '/professor', '/aluno', '/responsaveis', '/reports', '/communication'],
  DIRECTOR: ['/admin', '/coordinator/monitoring', '/reports', '/super-admin/questions', '/communication'],
  INSTITUTION_ADMIN: ['/admin', '/coordinator', '/professor', '/aluno', '/responsaveis', '/reports', '/communication'],
  // A coordenação usa as telas de disciplinas e turmas compartilhadas com a
  // administração. As permissões de criação/edição continuam sendo validadas
  // pela API, mas o middleware precisa permitir a navegação até essas telas.
  COORDINATOR: ['/coordinator', '/admin/subjects', '/admin/classes', '/professor', '/aluno', '/reports', '/communication'],
  TEACHER: ['/professor', '/reports', '/communication'],
  STUDENT: ['/aluno', '/communication'],
  PARENT: ['/responsaveis', '/communication'],
};

export function middleware(request: NextRequest) {
  const incomingPathname = request.nextUrl.pathname;
  const configuredDocsHost = process.env.DOCS_HOST || process.env.NEXT_PUBLIC_DOCS_HOST;
  const docsHost = (configuredDocsHost || 'docs.grafoseducacional.com.br')
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split(':')[0]
    .toLowerCase();
  const requestHost = request.headers.get('host')?.split(':')[0];
  const isDocsHost = requestHost?.toLowerCase() === docsHost;
  const appDomain = (process.env.APP_DOMAIN || process.env.NEXT_PUBLIC_APP_DOMAIN || 'grafoseducacional.com.br')
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split(':')[0]
    .toLowerCase();
  const normalizedHost = requestHost?.toLowerCase() || '';
  const isMainDomain =
    normalizedHost === appDomain ||
    normalizedHost === 'localhost' ||
    normalizedHost === '127.0.0.1';
  const isSecurityRoute =
    incomingPathname === '/security' || incomingPathname.startsWith('/security/');

  // A área de segurança é o acesso exclusivo do administrador global. Ela
  // não deve ser exposta nos domínios de municípios/escolas.
  if (isSecurityRoute && !isMainDomain) {
    const securityUrl = new URL('https://grafoseducacional.com.br/security');
    securityUrl.search = request.nextUrl.search;
    return NextResponse.redirect(securityUrl);
  }
  const isTenantHost =
    !isDocsHost &&
    normalizedHost.endsWith(`.${appDomain}`) &&
    normalizedHost !== `www.${appDomain}` &&
    normalizedHost !== `api.${appDomain}`;
  const tenantSlug = isTenantHost
    ? normalizedHost.slice(0, -(`.${appDomain}`).length)
    : '';
  const tenantSchoolPath =
    isTenantHost && /^\/escola\/[^/]+\/?$/.test(incomingPathname);

  // O endereço público da unidade deve sempre levar ao login da própria escola.
  // Mantém os parâmetros da URL, por exemplo para preservar retornos de login.
  if (tenantSchoolPath) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = `${incomingPathname.replace(/\/$/, '')}/login`;
    return NextResponse.redirect(loginUrl);
  }

  const isTenantSchoolLogin =
    isTenantHost && /^\/escola\/[^/]+\/login\/?$/.test(incomingPathname);
  const isDocumentationPath =
    incomingPathname === '/documentacao' || incomingPathname.startsWith('/documentacao/');

  // Documentation is served only from its dedicated host. Keep the old path
  // as a convenience redirect when the host is configured, but do not expose
  // the documentation route as part of the application shell.
  if (!isDocsHost && isDocumentationPath) {
    const docsUrl = new URL(request.url);
    docsUrl.protocol = 'https:';
    docsUrl.host = docsHost;
    docsUrl.pathname = incomingPathname.replace(/^\/documentacao/, '') || '/';
    return NextResponse.redirect(docsUrl);
  }

  // No subdomínio municipal, o acesso ao portal começa pela escolha da escola.
  // Evita que as antigas rotas de login da instituição ignorem a unidade escolhida.
  if (isTenantHost && /^\/login(?:\/|$)/.test(incomingPathname)) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  const tenantPathname =
    isTenantHost && incomingPathname === '/'
      ? `/${tenantSlug}`
      : incomingPathname;

  const pathname = isDocsHost
    ? incomingPathname === '/' || incomingPathname === '/documentacao' || incomingPathname === '/documentacao/login'
      ? '/documentacao'
      : incomingPathname.startsWith('/documentacao')
        ? incomingPathname
        : `/documentacao${incomingPathname}`
    : tenantPathname;

  if (
    pathname === '/sw.js' ||
    pathname.startsWith('/workbox-') ||
    pathname === '/site.webmanifest' ||
    pathname === '/manifest.json'
  ) {
    return NextResponse.next();
  }

  // Get tokens from cookies
  const cookieHeader = request.headers.get('cookie') || '';
  const { accessToken } = serverCookies.getAuthTokens(cookieHeader);
  const roleFromCookie = serverCookies.getUserRole(cookieHeader);

  const isTenantLanding = isTenantHost && pathname === `/${tenantSlug}`;
  const isPublicRoute =
    (isDocsHost && (pathname === '/documentacao' || pathname.startsWith('/documentacao/'))) ||
    isTenantLanding ||
    isTenantSchoolLogin ||
    (isSecurityRoute && isMainDomain) ||
    publicRoutes.some((route) => pathname === route || pathname.startsWith(route + '/'));
  const isAuthRoute = authRoutes.some((route) => pathname === route || pathname.startsWith(route + '/'));
  const isEffectiveAuthRoute = isAuthRoute || isTenantSchoolLogin;

  const userRole = roleFromCookie;

  // If user is authenticated and trying to access auth pages, redirect based on role
  if (accessToken && userRole && isEffectiveAuthRoute) {
    const redirectPath = getRedirectPathByRole(userRole);
    return NextResponse.redirect(new URL(redirectPath, request.url));
  }

  // If user is not authenticated and trying to access protected route
  if (!accessToken && !isPublicRoute) {
    // Store the attempted URL to redirect back after login
    const loginUrl = new URL('/', request.url);
    loginUrl.searchParams.set('from', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Check role-based access for protected routes
  if (accessToken && userRole && !isPublicRoute) {
    const canAccessSharedRoute = sharedAuthenticatedRoutes.some(
      (route) => pathname === route || pathname.startsWith(route + '/'),
    );

    if (canAccessSharedRoute) {
      return NextResponse.next();
    }

    const hasAccess = checkRoleAccess(pathname, userRole);
    if (!hasAccess) {
      // User doesn't have access to this route, redirect to their dashboard
      const redirectPath = getRedirectPathByRole(userRole);
      return NextResponse.redirect(new URL(redirectPath, request.url));
    }
  }

  if (isDocsHost || isTenantLanding || (isTenantHost && pathname === `/login/${tenantSlug}`)) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = pathname;
    return NextResponse.rewrite(rewriteUrl);
  }

  return NextResponse.next();
}

function getRedirectPathByRole(role: string): string {
  switch (role) {
    case 'SUPER_ADMIN_GLOBAL':
      return '/admin/dashboard';
    case 'SUPER_ADMIN':
      return '/admin/dashboard';
    case 'INSTITUTION_ADMIN':
      return '/admin/dashboard';
    case 'DIRECTOR':
      return '/admin/dashboard';
    case 'COORDINATOR':
      return '/coordinator/dashboard';
    case 'TEACHER':
      return '/professor/dashboard';
    case 'STUDENT':
      return '/aluno/dashboard';
    case 'PARENT':
      return '/responsaveis/dashboard';
    default:
      return '/dashboard';
  }
}

function checkRoleAccess(pathname: string, role: string): boolean {
  const allowedRoutes = roleRoutes[role] || [];

  // Check if any allowed route matches the pathname
  return allowedRoutes.some(route => pathname.startsWith(route));
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (images, etc.)
     */
    '/((?!api|_next/static|_next/image|favicon.ico|sw\\.js|workbox-.*\\.js|site\\.webmanifest|manifest\\.json|.*\\.png|.*\\.jpg|.*\\.jpeg|.*\\.svg|.*\\.webp).*)',
  ],
};
