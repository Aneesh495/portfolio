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
      className="pt-6 pb-10 md:pt-8 md:pb-12"
    >
      <p className="max-w-md text-[17px] leading-relaxed text-muted-foreground">
        I’m happy to talk about systems work, open source, or anything you tried from the notes.
      </p>

      <div className="mt-6 space-y-3">
        <a
          href={`mailto:${PROFILE.email}`}
          onClick={() =>
            logEvent({
              action: "click_email",
              category: "Contact",
              label: "Email",
            })
          }
          className={linkClass}
        >
          {PROFILE.email}
        </a>
      </div>
    </PageSection>
  );
}
