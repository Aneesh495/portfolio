import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { Container } from "@/components/layout/page-shell";
import { useTheme } from "@/components/ui/theme-provider";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { id: "experience", label: "Experience" },
  { id: "projects", label: "Selected work" },
  { id: "contact", label: "Contact" },
] as const;

function NavItems({ activeId, onNavigate, mobile }: {
  activeId?: string;
  onNavigate?: () => void;
  mobile?: boolean;
}) {
  const itemClass = cn("text-left transition-colors hover:text-foreground", mobile ? "text-sm" : "text-[13px]");

  return (
    <>
      <a href="/writing/" className={cn(itemClass, "text-muted-foreground")} onClick={onNavigate}>Writing</a>
      {SECTIONS.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-controls={id}
          aria-current={activeId === id ? "location" : undefined}
          className={cn(itemClass, activeId === id ? "text-foreground" : "text-muted-foreground")}
          onClick={() => {
            onNavigate?.();
            const section = document.getElementById(id);
            if (!section) return;
            section.focus({ preventScroll: true });
            section.scrollIntoView({ behavior: "instant" });
          }}
        >
          {label}
        </button>
      ))}
    </>
  );
}

export default function Navbar({ activeId }: { activeId?: string }) {
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  return (
    <header
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          setOpen(false);
          menuButton.current?.focus();
        }
      }}
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-colors duration-300",
        scrolled || open
          ? "border-b border-border bg-background/85 backdrop-blur-md"
          : "bg-transparent"
      )}
    >
      <Container className="flex h-16 items-center justify-between">
        <nav className="hidden items-center gap-7 md:flex" aria-label="Primary">
          <NavItems activeId={activeId} />
        </nav>

        <button
          ref={menuButton}
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="text-foreground md:hidden"
          aria-label={open ? "Close menu" : "Menu"}
          aria-expanded={open}
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={() => setTheme(isDark ? "light" : "dark")}
          className="grid size-9 shrink-0 items-center justify-items-end pr-0.5 text-muted-foreground transition-colors hover:text-foreground"
          aria-label="Toggle theme"
        >
          <svg width={16} height={16} aria-hidden="true">
            <use href={isDark ? "/theme-icons.svg#sun" : "/theme-icons.svg#moon"} />
          </svg>
        </button>
      </Container>

      {open && (
        <div className="border-t border-border bg-background md:hidden">
          <Container className="flex flex-col gap-2.5 py-3.5">
            <NavItems activeId={activeId} mobile onNavigate={() => setOpen(false)} />
          </Container>
        </div>
      )}
    </header>
  );
}
