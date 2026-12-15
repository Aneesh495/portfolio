import CopyEmailLink from "@/components/fx/copy-email-link";
import { Container } from "@/components/layout/page-shell";
import { logEvent } from "@/hooks/useGoogleAnalytics";
import { PROFILE } from "@/lib/content";

const linkClass =
  "block w-fit max-w-full break-all text-left font-display text-2xl italic tracking-tight text-foreground transition-colors hover:text-muted-foreground sm:text-3xl";

export default function Contact() {
  return (
    <section id="contact" aria-labelledby="contact-label" className="pt-8 pb-12 md:pt-11 md:pb-16">
      <Container>
        <p id="contact-label" className="mb-1 text-sm leading-5 text-muted-foreground">
          Get in touch
        </p>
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
