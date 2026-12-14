import { Container } from "@/components/layout/page-shell";
import { PROFILE } from "@/lib/content";

const LINKS = [
  { href: PROFILE.github, label: "GitHub" },
  { href: `mailto:${PROFILE.email}`, label: "Email" },
  { href: "#projects", label: "Portfolio" },
  { href: PROFILE.linkedin, label: "LinkedIn" },
];

export default function Hero() {
  return (
    <section id="home" className="relative pt-24 pb-10 md:pt-28 md:pb-12">
      <Container>
        <h1 className="font-display text-[2.75rem] leading-[0.95] tracking-tight text-foreground sm:text-6xl md:text-7xl">
          {PROFILE.name}
        </h1>

        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1.5 text-sm">
          <p className="shrink-0 text-muted-foreground">CS at Purdue</p>
          <nav aria-label="Portfolio links" className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                target={link.href.startsWith("https://") ? "_blank" : undefined}
                rel={link.href.startsWith("https://") ? "noopener noreferrer" : undefined}
                className="rounded-sm py-1 text-[hsl(var(--link))] transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>

        <a
          href="/writing/"
          aria-label="Engineering notes"
          className="group mt-8 flex items-center justify-between gap-4 border-y border-border py-3.5 transition-colors hover:border-foreground/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <span>
            <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Writing / 01–06</span>
            <span className="mt-1 block font-display text-[2rem] leading-none text-foreground">Engineering notes</span>
            <span className="mt-1.5 block text-[13px] text-muted-foreground">Six projects, taken apart.</span>
          </span>
          <span aria-hidden="true" className="pr-1 text-xl text-[hsl(var(--link))] transition-transform group-hover:translate-x-0.5 group-hover:text-foreground">↗</span>
        </a>
      </Container>
    </section>
  );
}
