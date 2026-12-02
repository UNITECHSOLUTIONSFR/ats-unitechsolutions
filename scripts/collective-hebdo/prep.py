# prep.py <réponse get_application> <réponse get_talent_contacts> <sortie> : prépare <sortie>.json (candidatures) et <sortie>-contacts.json
# pour importer.ts. Une seule offre par appel. Numéros factices retirés, consultants « proposés par une société » marqués.
import sys, re, json, urllib.parse
app_txt, ct_txt, out = open(sys.argv[1], encoding="utf-8").read(), open(sys.argv[2], encoding="utf-8").read(), sys.argv[3]
def texte(t):
    try:
        d = json.loads(t)
        if isinstance(d, list): return "\n".join(x.get("text", "") if isinstance(x, dict) else str(x) for x in d)
    except Exception: pass
    return t
app_txt, ct_txt = texte(app_txt), texte(ct_txt)
def lien(u):
    if not u: return None
    p = urllib.parse.urlsplit(u.strip()); return urllib.parse.urlunsplit((p.scheme, p.netloc, urllib.parse.quote(urllib.parse.unquote(p.path)), p.query, ""))
lot, jobs = [], set()
for b in re.split(r"\n(?=Application ID: )", "\n" + app_txt):
    b = b.strip()
    if not b.startswith("Application ID:"): continue
    ch = lambda k: (re.search(r"^" + re.escape(k) + r": (.*)$", b, re.M) or [None, ""])[1].strip()
    cv = re.search(r"^CV: .*?(https?://\S.*?)\s*$", b, re.M)
    jobs.add(ch("Job ID"))
    nv = lambda v: None if v in ("", "none") else v
    lot.append({"application_id": ch("Application ID"), "job": ch("Job"), "talent_id": ch("ID"), "nom_complet": ch("Name"),
                "titre": nv(ch("Title")), "lieu": nv(ch("Location")), "cv_lien": lien(cv.group(1)) if cv else None, "cv_texte": None})
if len(jobs) != 1: sys.exit(f"ARRÊT : une seule offre par appel ({jobs})")
def factice(t):
    d = re.sub(r"\D", "", t)
    if d.startswith("33"): d = d[2:]
    d = d.lstrip("0")
    return len(d) < 8 or re.fullmatch(r"(\d)\1{6,}", d[1:]) is not None or d[1:] in ("12345678", "23456789") or re.search(r"0{6,}$", d) is not None or re.fullmatch(r"(\d\d)\1{3,}", d) is not None
ct, notes = {}, []
for b in re.split(r"\n(?=ID: )", "\n" + ct_txt):
    b = b.strip()
    if not b.startswith("ID: "): continue
    t = re.search(r"^ID: (\S+)", b, re.M).group(1)
    em = re.search(r"^Emails?: (.*)$", b, re.M); ph = re.search(r"^Phones?: (.*)$", b, re.M)
    emails = [x.strip() for x in em.group(1).split(",") if "@" in x] if em else []
    tels = [re.sub(r"\s*\(.*?\)", "", x).strip() for x in ph.group(1).split(",")] if ph else []
    tels = [x for x in tels if re.search(r"\d{6}", x) and "X" not in x.upper() and "*" not in x]
    bons = [x for x in tels if not factice(x)]
    if len(bons) < len(tels): notes.append(f"{t} : numéro(s) factice(s) retiré(s) {sorted(set(tels) - set(bons))}")
    soc = re.search(r"bench|company|société|soci[eé]t[eé]", re.sub(r"(?m)^Emails?: .*$", "", b), re.I) is not None
    ct[t] = {"emails": emails, "tels": bons, "societe": soc}
for x in lot: ct.setdefault(x["talent_id"], {"emails": [], "tels": [], "societe": False})
json.dump(lot, open(out + ".json", "w"), ensure_ascii=False, indent=1)
json.dump(ct, open(out + "-contacts.json", "w"), ensure_ascii=False, indent=1)
print(len(lot), "candidatures,", sum(1 for x in lot if x["cv_lien"]), "avec CV,", sum(1 for v in ct.values() if v["emails"] or v["tels"]), "avec coordonnées,", sum(1 for v in ct.values() if v["societe"]), "société")
for n in notes: print("note :", n)
