import { useEffect, useRef, useState, type MouseEvent } from "react";
import { PROFILE } from "@/lib/content";

export default function CopyEmailLink({ label, className, onUse }: {
  label: string;
  className?: string;
  onUse?: () => void;
}) {
  const [message, setMessage] = useState("");
  const reset = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(reset.current), []);

  async function copy(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    onUse?.();
    if (!navigator.clipboard?.writeText) return;
    event.preventDefault();
    clearTimeout(reset.current);
    try {
      await navigator.clipboard.writeText(PROFILE.email);
      setMessage("Email copied.");
    } catch {
      setMessage("Could not copy. Use the link’s context menu to copy the address.");
    }
    reset.current = setTimeout(() => setMessage(""), 1800);
  }

  return (
    <a href={`mailto:${PROFILE.email}`} title="Copy email address" aria-label={label} className={className} onClick={copy}>
      <span aria-hidden="true">{message === "Email copied." ? "Copied" : label}</span>
      <span className="sr-only" role="status">{message}</span>
    </a>
  );
}
