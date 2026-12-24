import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

/**
 * Collection d'icônes minimalistes « Notion style » :
 * trait géométrique fin (1.6px) + léger aplat duotone pastel.
 */

/* --- Icônes des 4 cartes Dashboard --- */
export function NotionWalletIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <rect
        x="3"
        y="6.5"
        width="18"
        height="12"
        rx="2.5"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <circle
        cx="12"
        cy="12.5"
        r="2.6"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M6.5 10.2V14.8M17.5 10.2V14.8"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function NotionPendingDocIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path
        d="M6.5 4.25H13.6L17.5 8.15V18.75C17.5 19.44 16.94 20 16.25 20H6.5C5.81 20 5.25 19.44 5.25 18.75V5.5C5.25 4.81 5.81 4.25 6.5 4.25Z"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M13.5 4.5V8.25H17.25"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8.5 12H14.2M8.5 15.25H12.2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function NotionOverdueIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <circle
        cx="12"
        cy="12"
        r="8.25"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M12 7.8V12.4L14.8 14.1"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18.2" cy="5.8" r="2.2" fill="currentColor" />
    </svg>
  );
}

export function NotionClientsIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <circle
        cx="9.5"
        cy="8.5"
        r="3.25"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M4.2 18.6C4.6 15.6 6.8 14 9.5 14C12.2 14 14.4 15.6 14.8 18.6"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M17.5 9.2V14.2M15 11.7H20"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

/* --- Icônes Notion style pour la Sidebar & Recherche --- */
export function NotionHomeIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path
        d="M4.5 10.6L12 4.5L19.5 10.6V18.25C19.5 19.08 18.83 19.75 18 19.75H6C5.17 19.75 4.5 19.08 4.5 18.25V10.6Z"
        fill="currentColor"
        fillOpacity="0.13"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M9.75 19.75V14.25C9.75 13.7 10.2 13.25 10.75 13.25H13.25C13.8 13.25 14.25 13.7 14.25 14.25V19.75"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function NotionInvoicesIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path
        d="M6.5 4.25H14.1L17.75 7.9V18.5C17.75 19.19 17.19 19.75 16.5 19.75H6.5C5.81 19.75 5.25 19.19 5.25 18.5V5.5C5.25 4.81 5.81 4.25 6.5 4.25Z"
        fill="currentColor"
        fillOpacity="0.13"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M13.8 4.4V8.1H17.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8.4 11.75H14.4M8.4 15.1H12.4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function NotionUsersIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <circle
        cx="9.5"
        cy="8.6"
        r="3"
        fill="currentColor"
        fillOpacity="0.15"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M4.3 18.6C4.7 15.8 6.8 14.2 9.5 14.2C12.2 14.2 14.3 15.8 14.7 18.6"
        fill="currentColor"
        fillOpacity="0.11"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle
        cx="16.4"
        cy="9.8"
        r="2.2"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M16.6 14.6C18.3 14.8 19.5 16 19.8 18.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function NotionSettingsIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path
        d="M5 7.5H19M5 12H19M5 16.5H19"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle
        cx="9.2"
        cy="7.5"
        r="2.1"
        fill="white"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <circle
        cx="15.2"
        cy="12"
        r="2.1"
        fill="white"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <circle
        cx="10.6"
        cy="16.5"
        r="2.1"
        fill="white"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}

export function NotionHelpIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <circle
        cx="12"
        cy="12"
        r="8.25"
        fill="currentColor"
        fillOpacity="0.13"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M9.8 9.6C10.1 8.5 11 7.9 12.1 7.9C13.4 7.9 14.3 8.7 14.3 9.8C14.3 10.9 13.4 11.4 12.6 11.9C12.2 12.2 12 12.5 12 13.1"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="12" cy="16" r="0.95" fill="currentColor" />
    </svg>
  );
}

export function NotionSearchIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <circle
        cx="10.8"
        cy="10.8"
        r="6.4"
        fill="currentColor"
        fillOpacity="0.15"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M15.7 15.7L19.6 19.6"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function NotionPackageIcon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path
        d="M12 3.8L19.2 7.8V16.2L12 20.2L4.8 16.2V7.8L12 3.8Z"
        fill="currentColor"
        fillOpacity="0.13"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M4.9 7.9L12 11.9L19.1 7.9M12 11.9V20"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
