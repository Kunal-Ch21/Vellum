import type { StructureKind } from "@/types/structured";
export function StructureIcon({ kind }: { kind: StructureKind | "algorithm" }) {
  const shapes: Record<StructureKind | "algorithm", React.ReactNode> = {
    array: (
      <>
        <path d="M4 13h40v12H4zM14 13v12m10-12v12m10-12v12" />
        <path className="ds-icon-accent" d="M14 13h10v12H14z" />
      </>
    ),
    matrix: (
      <>
        <path d="M11 4h26v30H11zM11 14h26M11 24h26M20 4v30M29 4v30" />
        <path className="ds-icon-accent" d="M20 14h9v10h-9z" />
      </>
    ),
    stack: (
      <>
        <path d="M9 5v28h30V5M14 27h20v-6H14zM14 17h20v-6H14z" />
        <path className="ds-icon-accent" d="M9 33h30" />
      </>
    ),
    queue: (
      <>
        <path d="M11 8v24h26V8M16 17h16v8H16z" />
        <path className="ds-icon-accent" d="M5 4h21m-5-4 5 4-5 4M43 15v16m-4-5 4 5 4-5" />
      </>
    ),
    "linked-list": (
      <>
        <rect x="4" y="12" width="13" height="13" rx="2" className="ds-icon-accent" />
        <rect x="31" y="12" width="13" height="13" rx="2" />
        <path d="M17 18h14m-5-4 5 4-5 4" />
      </>
    ),
    "hash-table": (
      <>
        <rect x="5" y="6" width="38" height="7" rx="2" className="ds-icon-accent" />
        <path d="M12 13v9m12-9v9m12-9v9" />
        <circle cx="12" cy="27" r="4" />
        <circle cx="24" cy="27" r="4" />
        <circle cx="36" cy="27" r="4" />
      </>
    ),
    tree: (
      <>
        <path d="m22 12-11 14m15-14 11 14" />
        <circle cx="24" cy="8" r="6" className="ds-icon-accent" />
        <circle cx="9" cy="29" r="5" />
        <circle cx="39" cy="29" r="5" />
      </>
    ),
    graph: (
      <>
        <path d="m22 12-11 14m15-14 11 14M14 29h20" />
        <circle cx="24" cy="8" r="6" className="ds-icon-accent" />
        <circle cx="9" cy="29" r="5" />
        <circle cx="39" cy="29" r="5" />
      </>
    ),
    algorithm: (
      <>
        <rect x="18" y="1" width="12" height="7" rx="2" />
        <path d="M24 8v6H12v7m12-7h12v7M12 28v5h24v-5" />
        <rect x="6" y="21" width="12" height="7" rx="2" />
        <path d="m36 19 7 6-7 6-7-6z" />
      </>
    ),
  };
  return (
    <svg
      viewBox="0 0 48 38"
      width="42"
      height="34"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {shapes[kind]}
    </svg>
  );
}
