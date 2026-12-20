'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeftIcon, EnvelopeIcon } from '@heroicons/react/24/outline';
import { authService } from '@/services/auth.service';
import { forgotPasswordSchema, type ForgotPasswordFormData } from '@/lib/validations/auth';
import styles from '@/components/auth/PasswordRecovery.module.css';

export default function ForgotPasswordPage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = async (data: ForgotPasswordFormData) => {
    try {
      setIsSubmitting(true);
      setErrorMessage(null);
      setSuccessMessage(null);

      await authService.requestPasswordReset(data.email);

      setSuccessMessage(
        'Se o e-mail existir em nossa base, você receberá um link para redefinir sua senha em alguns minutos.'
      );
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Não foi possível solicitar a redefinição de senha.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className={styles.recoveryPage} id="main-content">
      <div className={styles.recoveryShell}>
        <section className={styles.formPanel} aria-labelledby="recovery-title">
          <div className={styles.topBar}>
            <Link className={styles.backLink} href="/login">
              <ArrowLeftIcon aria-hidden="true" />
              <span>Voltar ao login</span>
            </Link>
          </div>

          <div className={styles.formContent}>
            <p className={styles.eyebrow}>RECUPERAÇÃO DE ACESSO</p>
            <h1 id="recovery-title">Esqueceu a senha?</h1>
            <p className={styles.introCopy}>
              Informe o e-mail da sua conta. Se ele estiver cadastrado, enviaremos as instruções para criar uma nova senha.
            </p>

            {successMessage && (
              <p className={`${styles.statusMessage} ${styles.successMessage}`} role="status" aria-live="polite">
                {successMessage}
              </p>
            )}
            {errorMessage && (
              <p className={`${styles.statusMessage} ${styles.errorMessage}`} role="alert">
                {errorMessage}
              </p>
            )}

            <form className={styles.recoveryForm} onSubmit={handleSubmit(onSubmit)}>
              <label className={styles.emailField} htmlFor="recovery-email">
                E-mail
              </label>
              <span className={styles.inputShell}>
                <EnvelopeIcon aria-hidden="true" />
                <input
                  id="recovery-email"
                  type="email"
                  autoComplete="email"
                  placeholder="seu@email.com"
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'recovery-email-error' : undefined}
                  {...register('email')}
                  required
                />
              </span>
              {errors.email?.message && (
                <p id="recovery-email-error" className={styles.fieldError} role="alert">
                  {errors.email.message}
                </p>
              )}
              <button className={styles.submitButton} type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Enviando…' : 'Enviar link de recuperação'}
              </button>
              <p className={styles.privacyNote}>
                Por segurança, a confirmação não revela se um e-mail está ou não associado a uma conta.
              </p>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
