import type { ReactNode } from "react";
import Logo from "@/components/header/Logo";
import styles from "./AuthCard.module.css";

type AuthCardProps = {
  title: string;
  subtitle: string;
  children: ReactNode;
};

/** Centered card for the log-in and sign-up pages: logo, heading, subtitle,
 *  then the form. Static, so it's part of the prerendered shell. */
export default function AuthCard({ title, subtitle, children }: AuthCardProps) {
  return (
    <main className={styles.main}>
      <div className={styles.card}>
        {/* The header logo already names the site; this one is decoration. */}
        <div className={styles.logo} aria-hidden="true">
          <Logo size={44} />
        </div>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.subtitle}>{subtitle}</p>
        {children}
      </div>
    </main>
  );
}
