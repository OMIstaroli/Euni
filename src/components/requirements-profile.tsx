const TOPICS: [string, string][] = [
  ["route_and_portal", "How to apply"],
  ["key_dates", "Key dates"],
  ["qualifications_and_grades", "Qualifications and grades"],
  ["subject_prerequisites", "Required subjects"],
  ["tests_and_selection", "Tests and selection"],
  ["language", "Language"],
  ["documents", "Documents"],
  ["essays_references_interview", "Essays, references, interview"],
  ["places", "Places"],
  ["application_fee", "Application fee"],
];

/** The researched requirements in plain words, as a two-column list. */
export function RequirementsProfile({ profile }: { profile: Record<string, string> | null }) {
  if (!profile) return null;
  return (
    <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-sm md:grid-cols-[200px_1fr]">
      {TOPICS.filter(([k]) => profile[k]).map(([k, label]) => (
        <div key={k} className="contents">
          <dt className="font-medium text-slate-700">{label}</dt>
          <dd className={profile[k] === "Not published" ? "text-slate-500" : "text-slate-800"}>{profile[k]}</dd>
        </div>
      ))}
      {profile.checked && <p className="text-xs text-slate-600 md:col-span-2">Checked {profile.checked} on the university&apos;s official pages.</p>}
    </dl>
  );
}
