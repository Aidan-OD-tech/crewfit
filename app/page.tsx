import { Button } from "@/components/ui/button";

// Phase 0 placeholder. Shows the design tokens in use; the real page arrives in Phases 3–4.
const statuses = [
  { label: "Exact size", className: "bg-status-covered" },
  { label: "One size up", className: "bg-status-covered-up" },
  { label: "Left out", className: "bg-status-warning" },
  { label: "Rejected", className: "bg-status-error" },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">CrewFit</h1>
        <p className="text-muted-foreground">
          Turn a vendor&apos;s size chart into an order that fits your crew, and
          see who it leaves out.
        </p>
      </header>

      <section className="flex flex-col gap-4 rounded-lg border bg-card p-6">
        <p className="text-sm text-muted-foreground">
          Setup placeholder. The order builder isn&apos;t built yet.
        </p>
        <ul className="flex flex-wrap gap-4 text-sm">
          {statuses.map((s) => (
            <li key={s.label} className="flex items-center gap-2">
              <span
                aria-hidden
                className={`inline-block size-3 rounded-sm ${s.className}`}
              />
              {s.label}
            </li>
          ))}
        </ul>
        <div>
          <Button disabled>Build my order</Button>
        </div>
      </section>
    </main>
  );
}
