"""Import NCES institution-level reported data only. Python 3 standard library."""
import csv
import io
import json
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from national_data import archive as download_archive, save_json

output = Path("src/data/ipeds.json")
dates = {}


def rows(name):
    url = "https://nces.ed.gov/ipeds/datacenter/data/" + name + ".zip"
    path = download_archive(name + ".zip", url, pause=2)
    dates[name] = datetime.fromtimestamp(path.stat().st_mtime, timezone.utc).date().isoformat()
    with zipfile.ZipFile(path) as archive:
        with archive.open(archive.namelist()[0]) as raw:
            for row in csv.DictReader(io.TextIOWrapper(raw, encoding="utf-8-sig", errors="replace")):
                yield {k.strip(): v.strip() for k, v in row.items()}


def host(url):
    return (urlsplit(url if "://" in url else "//" + url).hostname or "").removeprefix("www.")


def normalize(name):
    return " ".join(name.casefold().removeprefix("the ").replace("-", " ").split())


def reported(row, field, metric):
    if row["X" + field] == "R" and row[field].isdigit():
        selected[row["UNITID"]]["values"][metric] = int(row[field])


types = {"1": "Public", "2": "Private nonprofit", "3": "Private for-profit"}
degrees = {"3": "Associate’s", "5": "Bachelor’s", "7": "Master’s", "9": "Doctorate"}
directory = {}
for row in rows("HD2023"):
    identifier = normalize(row["INSTNM"]), host(row["WEBADDR"])
    if identifier[1]:
        directory[identifier] = row if identifier not in directory else None

selected = {}
for uni in json.loads(Path("src/data/universities.json").read_text(encoding="utf8")):
    if uni["alpha_two_code"] != "US":
        continue
    domains = set(uni["domains"]) | {host(u) for u in uni["web_pages"]}
    candidates = [directory.get((normalize(uni["name"]), d)) for d in domains]
    candidates = [r for r in candidates if r]
    if len(candidates) != 1:
        continue
    row = candidates[0]
    uid = row["UNITID"]
    selected[uid] = {
        "name": uni["name"], "domain": host(row["WEBADDR"]), "city": row["CITY"],
        "ownership": types.get(row["CONTROL"]), "highest": degrees.get(row["HLOFFER"]), "values": {}
    }

for row in rows("EF2023A"):
    if row["UNITID"] not in selected:
        continue
    metric = {"1": "students", "2": "undergraduate", "12": "postgraduate"}.get(row["EFALEVEL"])
    if metric:
        reported(row, "EFTOTLT", metric)
    if metric == "students":
        reported(row, "EFNRALT", "nonresident")

for row in rows("EF2023D"):
    if row["UNITID"] in selected:
        reported(row, "STUFACR", "facultyRatio")

for row in rows("S2023_IS"):
    if row["UNITID"] in selected and row["SISCAT"] == "1":
        reported(row, "HRTOTLT", "instructional")

if not selected:
    raise ValueError("No IPEDS matches")
result = {"year": 2023, "retrieved": dates, "institutions": selected}
save_json(output, result)
print(len(selected), "matched IPEDS institutions")
