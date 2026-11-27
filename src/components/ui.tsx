import Link from "next/link";
import type { ReactNode } from "react";
import type { Status } from "@/engine";

export function Card({ title, children, id, aside }: { title?: string; children: ReactNode; id?: string; aside?: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      {title && (
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{title}</h2>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

export function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    // Wrapping the control in its <label> ties the two together for screen readers.
    <label className={`flex flex-col gap-1 ${className}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}

export function Button({ children, variant = "primary" }: { children: ReactNode; variant?: "primary" | "ghost" | "danger" }) {
  const styles = {
    primary: "bg-brand text-white hover:opacity-90",
    ghost: "border border-slate-300 text-slate-700 hover:bg-slate-100",
    danger: "text-red-700 hover:bg-red-50",
  }[variant];
  return <button type="submit" className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium ${styles}`}>{children}</button>;
}

const STATUS_STYLE: Record<Status, { text: string; cls: string }> = {
  met: { text: "Met", cls: "bg-green-100 text-green-800" },
  conditionally_met: { text: "Met (conditional)", cls: "bg-emerald-50 text-emerald-700" },
  missing: { text: "Missing", cls: "bg-amber-100 text-amber-800" },
  not_met: { text: "Not met", cls: "bg-red-100 text-red-800" },
  needs_review: { text: "Needs review", cls: "bg-sky-100 text-sky-800" },
  not_applicable: { text: "Not applicable", cls: "bg-slate-100 text-slate-500" },
};

export function StatusBadge({ status }: { status: Status }) {
  const s = STATUS_STYLE[status];
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${s.cls}`}>{s.text}</span>;
}

export function Unverified() {
  return (
    <span title="Sample data. Not yet checked against the university's official page." className="rounded bg-amber-50 px-1.5 py-0.5 text-xs text-amber-700">
      Not yet verified
    </span>
  );
}

export function NavLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100">{children}</Link>;
}
