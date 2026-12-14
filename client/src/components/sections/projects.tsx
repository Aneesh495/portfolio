import { ArrowUpRight } from "lucide-react";
import {
  BulletList,
  ExpandablePanel,
  ExpandIndicator,
  TechList,
} from "@/components/fx/expandable-panel";
import { PageSection } from "@/components/layout/page-shell";
import { useExpandedSet } from "@/hooks/use-expanded-set";
import { PROJECTS } from "@/lib/content";

export default function Projects() {
  const { isOpen, toggle } = useExpandedSet();

  return (
    <PageSection id="projects" index="02" title="Selected work" className="pb-6 md:pb-8">
      <div className="divide-y divide-border border-y border-border">
        {PROJECTS.map((project, i) => {
          const open = isOpen(project.title);
          return (
            <article key={project.title}>
              <div className="relative flex items-center justify-between gap-3 py-4 pr-11 sm:pr-12 md:py-5">
                <div className="flex min-w-0 items-baseline gap-3">
                  <span className="font-mono text-[11px] text-muted-foreground">0{i + 1}</span>
                  <h3 className="text-lg font-medium tracking-tight text-foreground md:text-xl">
                    {project.title}
                  </h3>
                  <span className="hidden text-[13px] text-muted-foreground sm:inline">
                    {project.blurb}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => toggle(project.title)}
                  className="group absolute inset-0 z-10 flex w-full items-center justify-end rounded-sm pr-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  aria-label={open ? `Collapse ${project.title}` : `Expand ${project.title}`}
                  aria-expanded={open}
                >
                  <ExpandIndicator open={open} />
                </button>
                <div className="relative z-20 flex shrink-0 items-center gap-2.5 sm:gap-3">
                  <a
                    href={project.essay}
                    aria-label={`Read about ${project.title}`}
                    className="text-[13px] text-muted-foreground transition-colors hover:text-foreground"
                  >
                    Essay
                  </a>
                  {project.href && (
                    <a
                      href={project.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {project.hrefLabel}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>

              <ExpandablePanel open={open}>
                <div className="pb-6 sm:pl-7">
                  <p className="mb-2 text-[13px] text-muted-foreground sm:hidden">
                    {project.blurb}
                  </p>
                  <p className="font-mono text-[12px] text-muted-foreground">
                    {project.signal}
                  </p>
                  <BulletList
                    bullets={project.bullets}
                    className="mt-3 max-w-2xl space-y-2 text-[14px]"
                  />
                  <figure className="mt-4 max-w-md">
                    {"image" in project.artifact && project.artifact.image ? (
                      <img
                        src={project.artifact.image}
                        alt={project.artifact.alt}
                        width={480}
                        height={360}
                        loading="lazy"
                        className="h-auto w-full max-w-xs rounded border border-border"
                      />
                    ) : (
                      <pre className="overflow-x-auto rounded border border-border bg-muted/40 p-3 font-mono text-[11px] text-foreground"><code>{project.artifact.sample}</code></pre>
                    )}
                    <figcaption className="mt-1.5 text-[12px] text-muted-foreground">{project.artifact.caption}</figcaption>
                  </figure>
                  <TechList technologies={project.technologies} className="mt-4" />
                </div>
              </ExpandablePanel>
            </article>
          );
        })}
      </div>
    </PageSection>
  );
}
