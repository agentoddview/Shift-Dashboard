type SFSymbolProps = {
  name:
    | "chevron.right"
    | "chevron.down"
    | "checkmark"
    | "xmark"
    | "gearshape"
    | "moon"
    | "sun.max"
    | "clock"
    | "calendar"
    | "globe"
    | "info.circle"
    | "map.pin"
    | "route"
    | "note.text"
    | "rectangle.portrait.and.arrow.right"
    | "lock.fill";
  className?: string;
};

export function SFSymbol({ name, className = "" }: SFSymbolProps) {
  if (name === "chevron.right") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        fill="none"
        className={className}
      >
        <path
          d="M6.25 3.5L10.75 8L6.25 12.5"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (name === "lock.fill") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className={className}>
        <path d="M4.75 7V5.25A3.25 3.25 0 0 1 11.25 5.25V7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M3.25 7H12.75V13.75H3.25V7Z" fill="currentColor" />
      </svg>
    );
  }

  if (name === "chevron.down") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className={className}>
        <path d="M3.5 6.25L8 10.75L12.5 6.25" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (name === "checkmark") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className={className}>
        <path d="M3.25 8.35L6.55 11.5L12.75 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (name === "xmark") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className={className}>
        <path d="M4.25 4.25L11.75 11.75M11.75 4.25L4.25 11.75" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      </svg>
    );
  }

  if (name === "gearshape") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className={className}>
        <path d="M8 5.55A2.45 2.45 0 1 1 8 10.45A2.45 2.45 0 0 1 8 5.55Z" stroke="currentColor" strokeWidth="1.5" />
        <path d="M8 1.75L9 3.2L10.72 3.12L11.12 4.82L12.62 5.7L11.9 7.28L12.62 8.3L11.12 9.18L10.72 10.88L9 10.8L8 12.25L7 10.8L5.28 10.88L4.88 9.18L3.38 8.3L4.1 7.28L3.38 5.7L4.88 4.82L5.28 3.12L7 3.2L8 1.75Z" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
      </svg>
    );
  }

  if (name === "moon") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className={className}>
        <path d="M10.9 12.45A5.7 5.7 0 0 1 8.05 1.55A6.2 6.2 0 1 0 14.35 7.9A5.66 5.66 0 0 1 10.9 12.45Z" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (name === "sun.max") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className={className}>
        <path d="M8 5A3 3 0 1 1 8 11A3 3 0 0 1 8 5Z" stroke="currentColor" strokeWidth="1.5" />
        <path d="M8 1.25V2.75M8 13.25V14.75M1.25 8H2.75M13.25 8H14.75M3.25 3.25L4.3 4.3M11.7 11.7L12.75 12.75M12.75 3.25L11.7 4.3M4.3 11.7L3.25 12.75" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
      </svg>
    );
  }

  if (name === "clock") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className={className}>
        <path d="M8 14A6 6 0 1 0 8 2A6 6 0 0 0 8 14Z" stroke="currentColor" strokeWidth="1.55" />
        <path d="M8 4.75V8.2L10.35 9.65" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (name === "calendar") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className={className}>
        <path d="M3.75 3.25H12.25A1.5 1.5 0 0 1 13.75 4.75V12.25A1.5 1.5 0 0 1 12.25 13.75H3.75A1.5 1.5 0 0 1 2.25 12.25V4.75A1.5 1.5 0 0 1 3.75 3.25Z" stroke="currentColor" strokeWidth="1.45" />
        <path d="M5 1.75V4.25M11 1.75V4.25M2.5 6.25H13.5" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
      </svg>
    );
  }

  if (name === "globe") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className={className}>
        <path d="M8 14A6 6 0 1 0 8 2A6 6 0 0 0 8 14Z" stroke="currentColor" strokeWidth="1.45" />
        <path d="M2.4 8H13.6M8 2.2C9.45 3.65 10.2 5.55 10.2 8C10.2 10.45 9.45 12.35 8 13.8M8 2.2C6.55 3.65 5.8 5.55 5.8 8C5.8 10.45 6.55 12.35 8 13.8" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
      </svg>
    );
  }

  if (name === "info.circle") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className={className}>
        <path d="M8 14A6 6 0 1 0 8 2A6 6 0 0 0 8 14Z" stroke="currentColor" strokeWidth="1.45" />
        <path d="M8 7.2V10.85" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" />
        <path d="M8 5.2H8.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (name === "map.pin") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className={className}>
        <path d="M8 8.35A1.85 1.85 0 1 0 8 4.65A1.85 1.85 0 0 0 8 8.35Z" stroke="currentColor" strokeWidth="1.45" />
        <path d="M12.4 6.55C12.4 10.05 8 14.25 8 14.25S3.6 10.05 3.6 6.55A4.4 4.4 0 0 1 12.4 6.55Z" stroke="currentColor" strokeWidth="1.45" strokeLinejoin="round" />
      </svg>
    );
  }

  if (name === "route") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className={className}>
        <path d="M4 4.2A1.7 1.7 0 1 0 4 7.6A1.7 1.7 0 0 0 4 4.2ZM12 8.4A1.7 1.7 0 1 0 12 11.8A1.7 1.7 0 0 0 12 8.4Z" stroke="currentColor" strokeWidth="1.35" />
        <path d="M5.55 5.9H8.7C10 5.9 10.9 6.65 10.9 7.75C10.9 8.85 10 9.6 8.7 9.6H7.3C6 9.6 5.1 10.35 5.1 11.45" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
      </svg>
    );
  }

  if (name === "note.text") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className={className}>
        <path d="M3.25 2.5H10L12.75 5.25V13.5H3.25V2.5Z" stroke="currentColor" strokeWidth="1.45" strokeLinejoin="round" />
        <path d="M10 2.7V5.25H12.55M5.35 7.25H10.65M5.35 9.45H10.65M5.35 11.65H8.7" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (name === "rectangle.portrait.and.arrow.right") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className={className}>
        <path d="M6.5 2.25H3.75A1.25 1.25 0 0 0 2.5 3.5V12.5A1.25 1.25 0 0 0 3.75 13.75H6.5" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
        <path d="M8.25 8H13.5M11.15 5.65L13.5 8L11.15 10.35" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  return null;
}
