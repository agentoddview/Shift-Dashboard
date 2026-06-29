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
    | "rectangle.portrait.and.arrow.right";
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
