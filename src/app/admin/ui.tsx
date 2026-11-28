import type { ReactNode } from "react";
import { Button, Field } from "@/components/ui";
import { markChecked } from "./actions";
import { COUNTRY_NAMES } from "@/lib/labels";

export function ErrorBanner({ error }: { error?: string }) {
  if (!error) return null;
  return <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">Not saved: {error}</div>;
}

/** Every fact needs a source link and the date someone last checked it. */
export function SourceFields({ sourceUrl, verifiedAt }: { sourceUrl?: string | null; verifiedAt?: string | null }) {
  return (
    <>
      <Field label="Source link (official page)"><input name="sourceUrl" type="url" defaultValue={sourceUrl ?? ""} placeholder="https://" /></Field>
      <Field label="Last checked on"><input name="verifiedAt" type="date" defaultValue={verifiedAt ?? ""} /></Field>
    </>
  );
}

export function Checked({ table, id, verifiedAt, back }: { table: string; id: string; verifiedAt: string | null; back: string }) {
  return (
    <form action={markChecked} className="flex items-center gap-2 text-xs">
      <input type="hidden" name="table" value={table} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="back" value={back} />
      {verifiedAt ? <span className="text-green-700">Checked {verifiedAt}</span> : <span className="text-amber-700">Never checked</span>}
      <button className="rounded border border-slate-300 px-2 py-0.5 text-slate-700 hover:bg-slate-100">Checked today</button>
    </form>
  );
}

export function DeleteButton({ action, id, back, label = "Delete", extra }: { action: (fd: FormData) => Promise<void>; id: string; back: string; label?: string; extra?: Record<string, string> }) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="back" value={back} />
      {extra && Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <Button variant="danger">{label}</Button>
    </form>
  );
}

export function Grid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-3 md:grid-cols-3">{children}</div>;
}

export function Details({ summary, children, open }: { summary: ReactNode; children: ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group rounded-lg border border-slate-200 bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">{summary}<span className="text-xs text-brand group-open:hidden">Edit</span></summary>
      <div className="border-t border-slate-100 p-4">{children}</div>
    </details>
  );
}

export const SELECTION_OPTIONS = [["open", "Open admission"], ["numerus_fixus", "Limited places (numerus fixus)"], ["selective", "Selective"], ["entrance_exam", "Entrance exam"]];
export const COUNTRY_OPTIONS = Object.entries(COUNTRY_NAMES).sort((a, b) => a[1].localeCompare(b[1]));
