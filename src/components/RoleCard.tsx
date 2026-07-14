import type { MouseEventHandler } from "react";
import { SFSymbol } from "./SFSymbol";

type RoleCardProps = {
  title: string;
  description: string;
  actionLabel: string;
  imageSrc: string;
  href: string;
  status: string;
  className?: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  locked?: boolean;
  lockedMessage?: string;
};

export function RoleCard({
  title,
  description,
  actionLabel,
  imageSrc,
  href,
  status,
  className = "",
  onClick,
  locked = false,
  lockedMessage = "Access restricted",
}: RoleCardProps) {
  return (
    <a
      href={href}
      onClick={onClick}
      aria-label={locked ? `${title}: ${lockedMessage}` : `${actionLabel}: ${title}`}
      aria-disabled={locked}
      className={[
        "group relative flex h-96 overflow-hidden rounded-lg bg-tile-1 shadow-photo outline-none",
        locked
          ? "cursor-not-allowed opacity-70"
          : "transition duration-200 ease-out hover:-translate-y-1 active:translate-y-0 active:scale-[0.99]",
        "focus-visible:ring-2 focus-visible:ring-action-focus focus-visible:ring-offset-2 focus-visible:ring-offset-[#070b14]",
        "md:h-80 lg:h-[26rem]",
        className,
      ].join(" ")}
    >
      <img
        src={imageSrc}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover transition duration-200 ease-out group-hover:scale-105"
      />
      <div className="absolute inset-0 bg-black/38 transition duration-200 group-hover:bg-black/30" aria-hidden="true" />
      <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/90 via-black/56 to-transparent" aria-hidden="true" />
      <div className="relative z-10 flex h-full w-full flex-col justify-between p-6 sm:p-7">
        <div className="flex items-center justify-between gap-4">
          <span className="rounded-full border border-white/18 bg-black/34 px-3 py-1 text-xs font-semibold uppercase tracking-normal text-white/86 backdrop-blur-md">
            {status}
          </span>
          <span
            className={[
              "inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/88 text-ink transition duration-200",
              locked ? "" : "group-hover:bg-action group-hover:text-white",
            ].join(" ")}
            aria-hidden="true"
          >
            <SFSymbol name={locked ? "lock.fill" : "chevron.right"} className="h-4 w-4" />
          </span>
        </div>

        <div>
          <h2 className="text-3xl font-semibold tracking-normal text-white sm:text-4xl lg:text-3xl">{title}</h2>
          <p className="mt-3 max-w-md text-[17px] leading-7 text-white/78">{description}</p>
          <span className={[
            "mt-6 inline-flex min-h-11 items-center rounded-full px-5 text-[17px] font-normal text-white",
            locked ? "border border-white/20 bg-black/55" : "bg-action transition duration-200 group-hover:bg-action-focus group-active:scale-95",
          ].join(" ")}>
            {locked ? lockedMessage : actionLabel}
          </span>
        </div>
      </div>
    </a>
  );
}
