'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeftIcon, EnvelopeIcon, LockClosedIcon } from '@heroicons/react/24/outline';
import { useAuth } from '@/contexts/AuthContext';
import { useAccessibleForm } from '@/hooks/useAccessibleForm';
import { useFormWithToast } from '@/hooks/useFormWithToast';
import { loginSchema, type LoginFormData } from '@/lib/validations/auth';
import styles from '@/components/auth/InstitutionLoginForm.module.css';

interface Institution {
  id: string;
  name: string;
  displayName?: string | null;
  slug: string;
  email?: string | null;
  phone?: string | null;
  city?: string | null;
  state?: string | null;
  logo?: string | null;
  semedLogo?: string | null;
}

interface SelectedUnit {
  id: string;
  name: string;
  slug: string;
  city?: string | null;
  state?: string | null;
  bannerImage?: string | null;
  slogan?: string | null;
}

interface InstitutionLoginFormProps {
  institution: Institution;
  selectedUnit?: SelectedUnit;
}

const DEFAULT_SCHOOL_SLOGAN = 'Seu espaço para acompanhar de perto a vida escolar.';

export default function InstitutionLoginForm({
  institution,
  selectedUnit,
}: InstitutionLoginFormProps) {
  const { login } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const { getFieldProps, getInputProps } = useAccessibleForm('login');
  const municipalityName = institution.displayName || institution.name;
  const city = selectedUnit?.city || institution.city;
  const state = selectedUnit?.state || institution.state;

  const municipalityLogos = [
    institution.logo
      ? { source: institution.logo, alt: `Logo da Prefeitura de ${municipalityName}` }
      : null,
    institution.semedLogo
      ? {
          source: institution.semedLogo,
          alt: `Logo da Secretaria Municipal de Educação de ${municipalityName}`,
        }
      : null,
  ].filter((logo): logo is { source: string; alt: string } => logo !== null);

  const {
    register,
    onSubmit,
    formState: { errors },
  } = useFormWithToast<LoginFormData>({
    schema: loginSchema,
    onSubmitSuccess: async (data) => {
      setIsLoading(true);
      try {
        await login(
          data,
          selectedUnit
            ? {
                municipalitySlug: institution.slug,
                unitSlug: selectedUnit.slug,
              }
            : undefined,
        );
      } finally {
        setIsLoading(false);
      }
    },
  });
  const emailField = getFieldProps('email', errors.email?.message);
  const passwordField = getFieldProps('password', errors.password?.message);

  return (
    <main className={styles.loginLayout}>
      <section className={styles.loginPanel} aria-labelledby="login-title">
        <div className={styles.loginPanelInner}>
          <header className={styles.loginHeader}>
            <Link
              className={styles.backLink}
              href={selectedUnit ? '/' : `/${institution.slug}`}
            >
              <ArrowLeftIcon aria-hidden="true" />
              <span>Voltar ao portal municipal</span>
            </Link>
          </header>

          <div className={styles.loginMain}>
            <div className={styles.municipalIdentity}>
              {municipalityLogos.length > 0 ? (
                <div
                  className={`${styles.brandLogos} ${municipalityLogos.length === 1 ? styles.brandLogosSingle : ''}`}
                  aria-label="Logos da Prefeitura e da Secretaria Municipal de Educação"
                >
                  {municipalityLogos.map((logo) => (
                    <span className={styles.logoFrame} key={logo.alt}>
                      <img src={logo.source} alt={logo.alt} className={styles.logoImage} />
                    </span>
                  ))}
                </div>
              ) : (
                <div className={styles.brandFallback}>{municipalityName}</div>
              )}
            </div>

            <div className={styles.loginContent}>
              <h1 id="login-title">Acesse sua conta</h1>
              <p className={styles.loginDescription}>
                Informe seu e-mail e sua senha para entrar.
              </p>

              <form onSubmit={onSubmit} className={styles.loginFields}>
                <label className={styles.field} htmlFor={emailField.id}>
                  <span>E-mail</span>
                  <span className={styles.inputShell}>
                    <EnvelopeIcon aria-hidden="true" />
                    <input
                      {...register('email')}
                      {...getInputProps('email', errors.email?.message)}
                      id={emailField.id}
                      type="email"
                      autoComplete="email"
                      placeholder="seu@email.com"
                      required
                      disabled={isLoading}
                    />
                  </span>
                  {errors.email?.message ? (
                    <span className={styles.fieldError} id={emailField.errorId} role="alert">
                      {errors.email.message}
                    </span>
                  ) : null}
                </label>

                <label className={styles.field} htmlFor={passwordField.id}>
                  <span>Senha</span>
                  <span className={styles.inputShell}>
                    <LockClosedIcon aria-hidden="true" />
                    <input
                      {...register('password')}
                      {...getInputProps('password', errors.password?.message)}
                      id={passwordField.id}
                      type="password"
                      autoComplete="current-password"
                      placeholder="Digite sua senha"
                      required
                      disabled={isLoading}
                    />
                  </span>
                  {errors.password?.message ? (
                    <span className={styles.fieldError} id={passwordField.errorId} role="alert">
                      {errors.password.message}
                    </span>
                  ) : null}
                </label>

                <div className={styles.loginOptions}>
                  <label className={styles.rememberOption}>
                    <input id="remember-me" name="remember-me" type="checkbox" disabled={isLoading} />
                    <span>Lembrar de mim</span>
                  </label>
                  <Link href="/forgot-password" className={styles.forgotButton}>
                    Esqueceu a senha?
                  </Link>
                </div>

                <button type="submit" className={styles.submitButton} disabled={isLoading}>
                  {isLoading ? 'Entrando…' : 'Entrar no portal'}
                </button>
              </form>

              <div className={styles.accessHelp}>
                <span>Primeiro acesso?</span>
                <p>Solicite seus dados à secretaria da escola.</p>
              </div>
            </div>
          </div>

          <footer className={styles.loginFooter}>
            <span>Portal educacional municipal</span>
            <span>Uma parceria entre escola, família e comunidade.</span>
          </footer>
        </div>
      </section>

      <aside
        className={styles.schoolPanel}
        aria-label={`Apresentação da escola ${selectedUnit?.name || ''}`}
      >
        {selectedUnit?.bannerImage ? (
          <img
            className={styles.schoolPhoto}
            src={selectedUnit.bannerImage}
            alt={`Fachada de ${selectedUnit.name}`}
          />
        ) : null}
        <div className={styles.photoOverlay} aria-hidden="true" />

        <div className={styles.photoTopline}>
          <span>Portal da escola</span>
          {city || state ? <span>{[city, state].filter(Boolean).join(' - ')}</span> : null}
        </div>

        <div className={styles.schoolPhotoCopy}>
          <span className={styles.photoEyebrow}>Escola Municipal</span>
          <h2>{selectedUnit?.name || municipalityName}</h2>
          <p>{selectedUnit?.slogan || DEFAULT_SCHOOL_SLOGAN}</p>
        </div>
      </aside>
    </main>
  );
}
