import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeftIcon, EnvelopeIcon, LockClosedIcon } from "@heroicons/react/24/outline";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Prévia do login escolar | Grafos",
  description: "Prévia visual da página de acesso de uma escola municipal.",
  robots: { index: false, follow: false },
};

export default function SchoolLoginPreviewPage() {
  return (
    <main className={styles.loginPreview}>
      <section className={styles.loginPanel} aria-labelledby="login-title">
        <div className={styles.loginPanelInner}>
          <header className={styles.loginHeader}>
            <Link className={styles.backLink} href="/preview-municipio">
              <ArrowLeftIcon aria-hidden="true" />
              <span>Voltar ao portal municipal</span>
            </Link>

            <div className={styles.municipalIdentity}>
              <div className={styles.brandLogos} aria-label="Prefeitura e Secretaria de Educação">
                <span className={styles.logoFrame}>
                  <Image
                    className={styles.prefeituraMark}
                    src="/previews/cururupu-prefeitura-gerada.png"
                    alt="Prefeitura de Cururupu"
                    width={1254}
                    height={1254}
                    priority
                    unoptimized
                  />
                </span>
                <span className={styles.logoFrame}>
                  <Image
                    className={styles.semedMark}
                    src="/previews/cururupu-semed-fullhd.png"
                    alt="Secretaria Municipal de Educação de Cururupu"
                    width={1920}
                    height={1920}
                    priority
                    unoptimized
                  />
                </span>
              </div>
            </div>
          </header>

          <div className={styles.loginContent}>
            <h1 id="login-title">Acesse sua conta</h1>
            <p className={styles.loginDescription}>
              Informe seu e-mail e sua senha para entrar.
            </p>

            <div className={styles.loginFields}>
              <label className={styles.field}>
                <span>E-mail</span>
                <span className={styles.inputShell}>
                  <EnvelopeIcon aria-hidden="true" />
                  <input type="email" placeholder="seu@email.com" autoComplete="email" />
                </span>
              </label>

              <label className={styles.field}>
                <span>Senha</span>
                <span className={styles.inputShell}>
                  <LockClosedIcon aria-hidden="true" />
                  <input type="password" placeholder="Digite sua senha" autoComplete="current-password" />
                </span>
              </label>

              <div className={styles.loginOptions}>
                <label className={styles.rememberOption}>
                  <input type="checkbox" />
                  <span>Lembrar de mim</span>
                </label>
                <Link href="/forgot-password" className={styles.forgotButton}>
                  Esqueceu a senha?
                </Link>
              </div>

              <button type="button" className={styles.submitButton}>
                Entrar no portal
              </button>
            </div>

            <div className={styles.accessHelp}>
              <span>Primeiro acesso?</span>
              <p>Solicite seus dados à secretaria da escola.</p>
            </div>
          </div>

          <footer className={styles.loginFooter}>
            <span>Portal educacional municipal</span>
            <span>Uma parceria entre escola, família e comunidade.</span>
          </footer>
        </div>
      </section>

      <aside className={styles.schoolPanel} aria-label="Apresentação da escola">
        <Image
          className={styles.schoolPhoto}
          src="/previews/cururupu-escola-fachada-banner-v2.webp"
          alt="Fachada da escola municipal de Cururupu, com calçada de cimento"
          fill
          priority
          sizes="(max-width: 820px) 100vw, 52vw"
        />
        <div className={styles.photoOverlay} />

        <div className={styles.photoTopline}>
          <span>Portal da escola</span>
          <span>Cururupu - MA</span>
        </div>

        <div className={styles.schoolPhotoCopy}>
          <span className={styles.photoEyebrow}>Escola Municipal</span>
          <h2>Caminhos do Saber</h2>
          <p>Seu espaço para acompanhar de perto a vida escolar.</p>

        </div>
      </aside>
    </main>
  );
}
