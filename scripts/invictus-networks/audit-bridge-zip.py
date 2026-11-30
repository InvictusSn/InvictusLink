import re
import sys
import zipfile

zpath = sys.argv[1]
z = zipfile.ZipFile(zpath)
checks = [
    ("your-user", re.compile(r"your-user", re.I)),
    ("OneDrive path", re.compile(r"OneDrive", re.I)),
    ("your VPN IP .10/.11", re.compile(r"10\.66\.66\.(10|11)\b")),
    ("real .env (not example)", re.compile(r"^bridge/\.env$")),
    ("sessions file", re.compile(r"\.bridge\.sessions|/sessions/", re.I)),
    ("local.properties", re.compile(r"local\.properties")),
    ("WireGuard private key", re.compile(r"PrivateKey\s*=\s*[A-Za-z0-9+/]{40,}")),
]
hits = []
for name in z.namelist():
    if name.endswith("/"):
        continue
    for label, pat in checks:
        if pat.search(name):
            hits.append((label, name, "(path)"))
    try:
        text = z.read(name).decode("utf-8", errors="ignore")
    except Exception:
        continue
    for label, pat in checks:
        if pat.search(text):
            snippet = pat.search(text).group(0)[:60]
            hits.append((label, name, snippet))
z.close()
print(f"ZIP: {zpath}")
print(f"Files: {sum(1 for n in z.namelist() if not n.endswith('/'))}")
if hits:
    print("FAIL - found:")
    for h in sorted(set(hits)):
        print(f"  [{h[0]}] {h[1]} -> {h[2]}")
    sys.exit(1)
print("PASS - no personal paths, your VPN IPs, secrets, or session files found.")
print("(Placeholder .env.example and generic examples like 10.66.66.21 in docs are OK.)")
