import { useTheme } from "@/components/ui/theme-provider";

export default function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="pointer-events-auto grid size-11 place-items-center rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      aria-label="Toggle theme"
    >
      <svg width={16} height={16} aria-hidden="true">
        <use href={isDark ? "/theme-icons.svg#sun" : "/theme-icons.svg#moon"} />
      </svg>
    </button>
  );
}
