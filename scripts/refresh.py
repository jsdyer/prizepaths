"""Validate a complete English laureate snapshot before publishing compact records."""
from datetime import datetime, timezone
from html import unescape
import json
from pathlib import Path
import re
from urllib.request import Request, urlopen

OUTPUT = Path(__file__).resolve().parents[1] / "web/data"
ENDPOINT = "https://api.nobelprize.org/2.1/laureates"
TERMS = "https://www.nobelprize.org/about/terms-of-use-for-api-nobelprize-org-and-data-nobelprize-org/"


def fetch(offset):
    request = Request(f"{ENDPOINT}?limit=2000&offset={offset}",
                      headers={"User-Agent": "CoolCode.ca Prize Paths (+https://coolcode.ca/prizepaths/)"})
    with urlopen(request, timeout=80) as response:
        return json.load(response)


def retrieve(page=fetch):
    people = []
    total = None
    while total is None or len(people) < total:
        result = page(len(people))
        meta = result["meta"]
        if meta["terms"] != TERMS or meta["license"] != TERMS + "#licence":
            raise ValueError("Review source terms before updating")
        if total is None:
            total = int(meta["count"])
        if (int(meta["offset"]) != len(people) or int(meta["count"]) != total
                or not result["laureates"]):
            raise ValueError("Incomplete or inconsistent catalogue")
        people.extend(result["laureates"])
    if len(people) != total or len({x["id"] for x in people}) != total:
        raise ValueError("Repeated or missing laureates")
    return people


def english(data, field):
    return unescape(re.sub(r"</?i>", "", data.get(field, {}).get("en", ""), flags=re.I)).strip()


def place(item):
    return {"city": english(item, "cityNow") or english(item, "city"),
            "country": english(item, "countryNow") or english(item, "country")}


def normalize(people):
    rows = []
    seen = set()
    for person in people:
        org = "orgName" in person
        name = english(person, "orgName" if org else "knownName")
        birth = person.get("birth", {})
        if not name or not person["nobelPrizes"] or not re.fullmatch(r"\d+", person["id"]):
            raise ValueError("Missing recipient details")
        for award in person["nobelPrizes"]:
            year = int(award["awardYear"])
            field = english(award, "category")
            key = (person["id"], year, field)
            motivation = english(award, "motivation")
            link = next((l["href"] for l in award["links"] if l["href"].endswith("/facts/")), "")
            if (not re.fullmatch(r"https://www\.nobelprize\.org/prizes/[\w/-]+/facts/", link)
                    or not field or not motivation or key in seen or year < 1901):
                raise ValueError(f"Review prize record {key}")
            seen.add(key)
            affiliations = []
            for entry in award.get("affiliations", []):
                affiliation = english(entry, "name")
                if not affiliation:
                    raise ValueError("Missing affiliation")
                affiliations.append(dict(name=affiliation, **place(entry)))
            row = dict(id=person["id"], name=name, year=year, field=field,
                       motivation=motivation, facts=link, affiliations=affiliations,
                       share=award["portion"], status=award["prizeStatus"])
            if org:
                row["organization"] = True
            else:
                row.update(birth=place(birth.get("place", {})), born=birth.get("year", ""))
                full = english(person, "fullName")
                if full and full != name:
                    row["full"] = full
            rows.append(row)
    return sorted(rows, key=lambda r: (-r["year"], r["field"], r["name"]))


def save(rows, folder=OUTPUT):
    if not rows or not any(r["affiliations"] for r in rows):
        raise ValueError("Incomplete snapshot")
    current = folder / "awards.json"
    if current.exists():
        old = json.loads(current.read_text(encoding="utf-8"))
        identity = lambda r: (r["id"], r["field"], r["year"])
        if {identity(r) for r in old} - {identity(r) for r in rows}:
            raise ValueError("Review missing historic records before replacing the catalogue")
    status = dict(checked_at=datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
                  count=len({r["id"] for r in rows}), records=len(rows),
                  first=rows[-1]["year"], last=rows[0]["year"], source=ENDPOINT)
    folder.mkdir(exist_ok=True, parents=True)
    encode = lambda row: json.dumps(row, ensure_ascii=False, separators=(",", ":"))
    current.write_text("[\n"+",\n".join(map(encode, rows))+"\n]\n", encoding="utf-8")
    (folder / "status.json").write_text(json.dumps(status, indent=2)+"\n", encoding="utf-8")
    print(status)


if __name__ == "__main__":
    save(normalize(retrieve()))
