type SFSymbolProps = {
  name: "chevron.right";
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

  return null;
}
