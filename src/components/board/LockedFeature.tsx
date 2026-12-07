/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import type { ReactNode } from "react";
import { LockKeyhole } from "lucide-react";
import { toast } from "sonner";
export function LockedFeature({
  children,
  label,
  className = "btn-ghost",
}: {
  children: ReactNode;
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`locked-feature nodrag nopan ${className}`}
      aria-label={label}
      aria-disabled="true"
      title="Download the app to use this feature"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toast.info("Download the app to use this feature.");
      }}
    >
      {children}
      <LockKeyhole size={11} aria-hidden="true" />
    </button>
  );
}
