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

export function Footer() {
  return (
    <footer className="border-t border-white/10 bg-black/40 px-4 py-5 text-sm text-white/56 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="leading-6">© Copyright NET 2026, All Rights Reserved</p>
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {footerLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-full text-white/70 outline-none transition-colors duration-200 hover:text-action-dark focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            >
              {link.label}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
