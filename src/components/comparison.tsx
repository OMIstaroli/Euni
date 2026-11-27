import { COMPARISON_ROWS, isMissing, rowValue, type ComparisonProfile } from "@/lib/comparison";

/** One university's fixed rows, as a two-column list (application page, catalogue). */
export function ComparisonList({ profile }: { profile: ComparisonProfile | null }) {
  if (!profile) return null;
  return (
    <div className="flex flex-col gap-2">
      {profile.substitute_programme && <SubstituteNote />}
      <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-sm md:grid-cols-[220px_1fr]">
        {COMPARISON_ROWS.map(([k, fallback]) => {
          const v = rowValue(profile, k);
          return (
            <div key={k} className="contents">
              <dt className="font-medium text-slate-700">{profile.row_labels?.[k] ?? fallback}</dt>
              <dd className={isMissing(v) ? "text-slate-500" : "text-slate-800"}>{v}</dd>
            </div>
          );
        })}
      </dl>
      <Sources profile={profile} />
    </div>
  );
}

export function SubstituteNote() {
  return (
    <p className="rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">
      No exact English-taught match was found, so the nearest programme is shown instead.
    </p>
  );
}

export function Sources({ profile }: { profile: ComparisonProfile }) {
  if (!profile.sources?.length && !profile.checked) return null;
  return (
    <p className="text-xs text-slate-600">
      {profile.checked && <>Checked {profile.checked}. </>}
      {profile.sources?.length ? <>Sources: {profile.sources.map((s, i) => (
        <span key={s.url}>{i > 0 && ", "}<a href={s.url} className="underline">{(s.title ?? "source") + (profile.sources!.filter((x) => x.title === s.title).length > 1 ? ` ${i + 1}` : "")}</a></span>
      ))}</> : null}
    </p>
  );
}
