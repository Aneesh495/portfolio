import { useLayoutEffect } from "react";
import Contact from "@/components/sections/contact";
import Experience from "@/components/sections/experience";
import Hero from "@/components/sections/hero";
import Projects from "@/components/sections/projects";

const SECTION_IDS = ["experience", "projects"] as const;

export default function Home() {
  useLayoutEffect(() => {
    // The browser can resolve a fragment before React has rendered its target.
    const id = window.location.hash.slice(1);
    if (SECTION_IDS.some((section) => section === id)) {
      document.getElementById(id)?.scrollIntoView({ behavior: "instant" });
    }
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <main>
        <Hero />
        <Experience />
        <Projects />
        <Contact />
      </main>
    </div>
  );
}
