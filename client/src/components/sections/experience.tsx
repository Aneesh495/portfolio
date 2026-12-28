import {
  BulletList,
  ExpandablePanel,
  ExpandIndicator,
  TechList,
} from "@/components/fx/expandable-panel";
import { PageSection } from "@/components/layout/page-shell";
import { useExpandedSet } from "@/hooks/use-expanded-set";
import { EXPERIENCES } from "@/lib/content";

export default function Experience() {
  const { isOpen, toggle } = useExpandedSet();

  return (
    <PageSection id="experience" title="Experience" className="pt-7 pb-8 md:pt-9 md:pb-11">
      <div className="divide-y divide-border border-y border-border">
        {EXPERIENCES.map((job) => {
          const hasDetails = job.bullets.length > 0 || job.technologies.length > 0;
          const open = hasDetails && isOpen(job.id);
          const rowClass =
            "group grid grid-cols-[minmax(0,1fr)_1rem] items-baseline gap-x-4 gap-y-1 py-4 text-left transition-colors min-[428px]:max-md:grid-cols-[minmax(0,1fr)_auto_1rem] min-[428px]:max-md:gap-x-1.5 md:grid-cols-[minmax(0,1fr)_5rem_1rem] md:gap-x-5 md:py-5";
          const heading = (
            <>
              <span className="col-start-1 row-start-1 flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 min-[428px]:max-md:gap-x-1">
                <span className="text-[15px] font-semibold text-foreground md:text-base">
                  {job.company}
                </span>
                <span className="text-muted-foreground">·</span>
                <span className="min-w-0 text-[15px] text-foreground/80 md:text-base">
                  {job.role}
                </span>
              </span>

              <span className="col-start-1 row-start-2 font-mono text-[11px] text-muted-foreground min-[428px]:col-start-2 min-[428px]:row-start-1 min-[428px]:text-right">
                {job.period}
              </span>

              {hasDetails && (
                <ExpandIndicator open={open} className="col-start-2 row-start-1 justify-self-end self-center min-[428px]:col-start-3" />
              )}
            </>
          );
          return (
            <article key={job.id}>
              {hasDetails ? (
                <button type="button" className={`${rowClass} -mx-2 w-[calc(100%+1rem)] rounded-md px-2 [@media(hover:hover)]:hover:bg-secondary/60 focus-visible:bg-secondary/60`} onClick={() => toggle(job.id)} aria-expanded={open} aria-label={`${open ? "Collapse" : "Expand"} ${job.company}`}>
                  {heading}
                </button>
              ) : (
                <div className={rowClass}>{heading}</div>
              )}

              <ExpandablePanel open={open}>
                <div className="pb-6 md:pl-7">
                  <p className="max-w-2xl text-[14px] leading-relaxed text-muted-foreground">
                    {job.summary}
                  </p>
                  <BulletList
                    bullets={job.bullets}
                    className="mt-3 max-w-2xl space-y-2 text-[14px]"
                  />
                  <TechList technologies={job.technologies} className="mt-4" />
                </div>
              </ExpandablePanel>
            </article>
          );
        })}
      </div>
    </PageSection>
  );
}
