import { cn } from "@/lib/utils";

export default function SectionHeading({
  title,
  className,
}: {
  title: string;
  className?: string;
}) {
  return (
    <div className={cn("mb-7 md:mb-9", className)}>
      <h2 className="font-display text-3xl italic text-foreground md:text-4xl">
        {title}
      </h2>
    </div>
  );
}
