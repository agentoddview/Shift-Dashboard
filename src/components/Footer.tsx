const footerLinks = [
  {
    label: "New England Transit",
    href: "https://www.netransit.net",
  },
  {
    label: "Privacy policy",
    href: "https://www.netransit.net/privacy",
  },
  {
    label: "Terms of service",
    href: "https://www.netransit.net/terms",
  },
] as const;

type FooterProps = {
  theme?: "dark" | "light";
};

export function Footer({ theme = "dark" }: FooterProps) {
  const isLight = theme === "light";

  return (
    <footer
      className={[
        "border-t px-4 py-5 text-sm transition-colors duration-200 sm:px-6 lg:px-8",
        isLight ? "border-black/10 bg-white/72 text-ink/56" : "border-white/10 bg-black/40 text-white/56",
      ].join(" ")}
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="leading-6">© Copyright NET 2026, All Rights Reserved</p>
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {footerLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className={[
                "rounded-full outline-none transition-colors duration-200 hover:text-action-dark focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2",
                isLight ? "text-ink/70 focus-visible:ring-offset-white" : "text-white/70 focus-visible:ring-offset-black",
              ].join(" ")}
            >
              {link.label}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
