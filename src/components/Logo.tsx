import { useId } from "react";
import styles from "./Logo.module.css";

type LogoProps = {
  size?: number; // width/height of the icon in px
  withWordmark?: boolean; // show the "Pulse" text or not
  className?: string;
};

export default function Logo({
  size = 32,
  withWordmark = true,
  className,
}: LogoProps) {
  const gradientId = `pulse-grad-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <span className={[styles.logo, className].filter(Boolean).join(" ")}>
      <svg
        className={styles.mark}
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        {...(withWordmark
          ? { "aria-hidden": true, focusable: false }
          : { role: "img", "aria-label": "Pulse" })}
      >
        <defs>
          <linearGradient
            id={gradientId}
            x1="2"
            y1="2"
            x2="30"
            y2="30"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#9d4edd" />
            <stop offset="1" stopColor="#ff4d8d" />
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

      {withWordmark && <span className={styles.wordmark}>Pulse</span>}
    </span>
  );
}
