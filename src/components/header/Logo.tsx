import { useId } from "react";
import styles from "./Logo.module.css";

type LogoProps = {
  /** Width and height of the mark, in px. */
  size?: number;
};

/** The Pulse mark plus the "Pulse" wordmark (mark only under 480px). */
export default function Logo({ size = 32 }: LogoProps) {
  const gradientId = `pulse-grad-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <span className={styles.logo}>
      <svg
        className={styles.mark}
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          {/* Stop colors come from the brand tokens (see Logo.module.css);
              src/app/icon.svg hard-codes the same two colors. */}
          <linearGradient
            id={gradientId}
            x1="2"
            y1="2"
            x2="30"
            y2="30"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" className={styles.stopFrom} />
            <stop offset="1" className={styles.stopTo} />
          </linearGradient>
        </defs>

        {/* Speech bubble with tail at bottom-left */}
        <path
          d="M10 2H22A8 8 0 0 1 30 10V18A8 8 0 0 1 22 26H11L5 30V24.24A8 8 0 0 1 2 18V10A8 8 0 0 1 10 2Z"
          fill={`url(#${gradientId})`}
        />

        {/* Heartbeat line */}
        <path
          className={styles.line}
          d="M6.5 14H11L13.75 8L18 20L20.75 14"
          pathLength={1}
          stroke="#ffffff"
          strokeWidth={2.75}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* The "post" dot */}
        <circle cx="25" cy="14" r="2.1" fill="#ffffff" />
      </svg>

      {/* Visually hidden (not removed) on very narrow screens: the SVG is
          aria-hidden, so the wordmark is the link's accessible name. */}
      <span className={`${styles.wordmark} visuallyHiddenBelowXs`}>Pulse</span>
    </span>
  );
}
