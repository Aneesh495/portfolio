import CopyEmailLink from "@/components/fx/copy-email-link";
import { PageSection } from "@/components/layout/page-shell";
import { logEvent } from "@/hooks/useGoogleAnalytics";
import { PROFILE } from "@/lib/content";

const linkClass =
  "block w-fit max-w-full break-all text-left font-display text-xl italic tracking-tight text-foreground transition-opacity hover:opacity-70 sm:text-3xl";

export default function Contact() {
  return (
    <PageSection
      id="contact"
      index="03"
      title="Contact"
      className="pt-6 pb-16 md:pt-8 md:pb-20"
      headingClassName="mb-5 md:mb-6"
    >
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
    </PageSection>
  );
}
