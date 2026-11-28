"""
Builds data/universities.json (the file the app imports) from the research files.

  python3 scripts/build-universities.py RESEARCH.json PILOT.json > data/universities.json

RESEARCH.json is the business top-20 research (one "profile" per university with the
18 comparison rows). For universities that were in the pilot, the structured tuition,
scholarships, website and portal are carried over from PILOT.json.
Bump DATA_VERSION whenever the data should replace what is in the live database.
"""
import json, sys
from urllib.parse import urlparse

DATA_VERSION = "business-top20-2026-11-28b"

research = json.load(open(sys.argv[1]))
pilot = {u["name"]: u for u in json.load(open(sys.argv[2]))["universities"]}
out = []
for r in research["universities"]:
    p = r["profile"]
    sources = [{"title": t, "url": u} for t, u in r.get("sources", [])]
    first = sources[0]["url"] if sources else None
    old = pilot.get(r["name"]) if r.get("in_pilot") else None
    checked = research.get("checked")
    u = {
        "name": r["name"],
        "country": r["country"],
        "city": r["city"],
        "website": (old or {}).get("website") or (f"{urlparse(first).scheme}://{urlparse(first).netloc}" if first else None),
        "application_portal": p.get("apply_through"),
        "admission_system": p.get("how_applicants_are_ranked"),
        "programmes": [{
            "name": p["reference_programme"],
            "teaching_languages": ["en"],
            "source": {"url": first, "checked": checked},
        }],
        "comparison_profile": {**p, "row_labels": research["row_labels"], "checked": checked, "sources": sources},
        "gaps": [research["row_labels"].get(k, k) for k, v in p.items() if isinstance(v, str) and v.strip().lower().startswith("not published")],
        "sources": [{"url": s["url"], "checked": checked} for s in sources],
    }
    if old:
        u["local_name"] = old.get("local_name")
        u["tuition"] = old.get("tuition", [])
        u["scholarships"] = old.get("scholarships", [])
    out.append(u)

json.dump({"data_version": DATA_VERSION, "generated": research.get("generated"), "universities": out}, sys.stdout, indent=1, ensure_ascii=False)
