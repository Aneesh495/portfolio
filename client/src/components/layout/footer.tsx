import { Container } from "@/components/layout/page-shell";
import { PROFILE } from "@/lib/content";

export default function Footer() {
  return (
    <footer className="border-t border-border">
      <Container className="flex flex-wrap items-center justify-between gap-2 py-5 text-[12px] text-muted-foreground">
        <span>© {new Date().getFullYear()} {PROFILE.name}</span>
        <a href="#home" className="text-foreground hover:opacity-70">Back to top ↑</a>
      </Container>
    </footer>
  );
}
