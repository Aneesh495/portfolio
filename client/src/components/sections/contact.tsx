import CopyEmailLink from "@/components/fx/copy-email-link";
import { Container } from "@/components/layout/page-shell";
import { logEvent } from "@/hooks/useGoogleAnalytics";
import { PROFILE } from "@/lib/content";

const linkClass =
  "block w-fit max-w-full break-all text-left font-display text-sm text-muted-foreground transition-colors hover:text-foreground";

export default function Contact() {
  return (
    <section id="contact" aria-label="Contact" className="pt-2 pb-16 md:pt-3 md:pb-20">
      <Container>
        <CopyEmailLink
          label={PROFILE.email}
          onUse={() =>
            logEvent({
              action: "click_email",
              category: "Contact",
              label: "Email",
            })
          }
          className={linkClass}
        />
      </Container>
    </section>
  );
}
