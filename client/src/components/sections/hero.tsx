import { Fragment } from "react";
import ThemeToggle from "@/components/ui/theme-toggle";
import CopyEmailLink from "@/components/fx/copy-email-link";
import { Container } from "@/components/layout/page-shell";
import { PROFILE } from "@/lib/content";

const LINKS = [
  { href: PROFILE.github, label: "GitHub" },
  { href: PROFILE.linkedin, label: "LinkedIn" },
];

const shortcutSeparator = <span aria-hidden="true" className="text-muted-foreground">·</span>;

const shortcutClass = "rounded-sm py-1 text-[hsl(var(--link))] transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export default function Hero() {
  return (
    <section id="home" className="relative pt-10 pb-10 md:pt-14 md:pb-12">
      <Container>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <h1 className="font-display text-[clamp(2rem,11vw,2.75rem)] leading-[0.95] tracking-tight text-foreground sm:text-6xl md:text-7xl">
            {PROFILE.name}
          </h1>
          <ThemeToggle />
        </div>

        <p className="mt-6 text-[17px] leading-relaxed text-muted-foreground md:text-lg">
          CS at Purdue
        </p>

        <a
          href="/writing/"
          aria-label="Engineering notes"
          className="group mt-8 flex items-center justify-between gap-4 border-y border-border py-3.5 transition-colors hover:border-foreground/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <span>
            <span className="block font-display text-[2rem] leading-none text-foreground">Engineering notes</span>
            <span className="mt-1.5 block text-[13px] text-muted-foreground">Six projects, taken apart.</span>
          </span>
          <span aria-hidden="true" className="pr-1 text-xl text-[hsl(var(--link))] transition-transform group-hover:translate-x-0.5 group-hover:text-foreground">→</span>
        </a>

        <nav aria-label="Portfolio links" className="mt-6 flex flex-wrap items-center gap-x-2.5 gap-y-2 text-[13px]">
          {LINKS.map((link, index) => (
            <Fragment key={link.label}>
              {index > 0 && shortcutSeparator}
              <a
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className={shortcutClass}
              >
                {link.label}
              </a>
            </Fragment>
          ))}
          {shortcutSeparator}
          <CopyEmailLink label="Email" className={shortcutClass} />
        </nav>
      </Container>
    </section>
  );
}
