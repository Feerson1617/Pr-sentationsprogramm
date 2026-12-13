"""Erstellt die Lieferarchive aus Checkout, produktivem Build und Laufzeitnachweisen."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import zipfile

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("ziel", type=Path)
parser.add_argument("--unterricht", action="store_true", help="Folio-Entwicklungsstand mit lokaler Rückfallanleitung")
parser.add_argument("--nachweise", type=Path, default=root/"evidence/runde096/lieferung", help="Ordner mit den aktuellen kompakten Laufzeitnachweisen")
parser.add_argument("pakete", nargs="*", default=["entwicklung", "browser", "sicht"])
args = parser.parse_args()
target = args.ziel.resolve()
target.mkdir(parents=True, exist_ok=True)
sha = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip()
branch = subprocess.check_output(["git", "branch", "--show-current"], cwd=root, text=True).strip()
names = {"entwicklung": "Praesentationsprogramm_Entwicklungsstand", "sicht": "Praesentationsprogramm_Sichtpruefung", "browser": "Folio_Browser_Laufzeitpruefung"}
if args.unterricht:
    names["entwicklung"] = "Folio_Entwicklungsstand"
for kind in args.pakete:
    name = names[kind] + "_" + sha[:8]
    with tempfile.TemporaryDirectory() as work:
        stage = Path(work) / name
        stage.mkdir()
        (stage/"COMMIT.txt").write_text(sha+"\nBranch "+branch+"\n", encoding="utf-8")
        if kind == "entwicklung":
            src = stage/"Quellcode"
            src.mkdir()
            tar = Path(work)/"source.tar"
            subprocess.run(["git","archive","--format=tar","--output="+str(tar),sha], cwd=root,check=True)
            subprocess.run(["tar","xf",tar,"-C",src],check=True)
            shutil.copytree(root/"release/Folio-darwin-arm64",stage/"macOS",symlinks=True)
            (stage/"START.md").write_text("Auf einem Apple-Silicon-Mac das ZIP vollständig entpacken und macOS/Folio.app öffnen. Ad-hoc-signierte Entwicklungsfassung. Anleitung und Grenzen der Geräteprüfung stehen in Quellcode/README.md und Quellcode/docs/Pruefbericht.md.\n",encoding="utf-8")
            if args.unterricht:
                subprocess.run(["codesign", "--verify", "--deep", "--strict", str(stage/"macOS/Folio.app")], check=True)
                import plistlib
                with (stage/"macOS/Folio.app/Contents/Info.plist").open("rb") as f:
                    info = plistlib.load(f)
                if info.get("FolioSourceCommit") != sha or info["CFBundleIdentifier"] != "de.folio.unterricht":
                    raise ValueError("Bundle und Quellstand stimmen nicht überein")
                (stage/"START.md").write_text(
                    "# Folio für Apple Silicon\n\n"
                    "Am Unterrichts-Mac den vorhandenen Alias **Folio – Entwicklung** verwenden. Dieses Archiv bleibt geschlossen. "
                    "Es enthält die ad hoc signierte Entwicklungsfassung und den vollständigen Quellstand.\n\n"
                    "Für eine erneute Bereitstellung im festen Git-Checkout den Stand aus COMMIT.txt prüfen, "
                    "mit `npm ci` die Abhängigkeiten installieren und bei geschlossener App `npm run mac:entwicklung` ausführen. "
                    "Vorher persönliche Daten extern sichern. Keine Profile oder Bibliotheken aus Testläufen übernehmen.\n\n"
                    "Für den Rückfall den geprüften Basisstand 820946c9 aus dem bisherigen Entwicklungsarchiv verwenden. "
                    "Nach dem Entpacken in einem temporären Verzeichnis mit `shasum -a 256 -c SHA256SUMS` prüfen. "
                    "Folio schließen, nur das verifizierte App-Bundle am festen Ort zurücksetzen und das Aliasziel prüfen. "
                    "Entpackte Kopien nach der Kontrolle entfernen. Keine neueren Präsentationen mit einem älteren Stand überschreiben.\n",
                    encoding="utf-8")
        elif kind == "browser":
            shutil.copytree(root/"dist",stage/"dist")
            shutil.copytree(root/"tests",stage/"tests",ignore=shutil.ignore_patterns(".DS_Store","__pycache__"))
            files=sorted(f for f in (stage/"dist").rglob("*") if f.is_file())
            manifest={f.relative_to(stage/"dist").as_posix():hashlib.sha256(f.read_bytes()).hexdigest() for f in files}
            (stage/"tests/offline/dist-sha256.json").write_text(json.dumps(manifest,indent=2)+"\n")
            shutil.copyfile(root/"docs/Browserstart.md",stage/"START.md")
        else:
            if not args.nachweise.is_dir() or not all(any(args.nachweise.rglob(pattern)) for pattern in ["*.png","*.webm","*.txt"]):
                raise ValueError("Aktuelle Screenshots, Aufzeichnungen und Protokolle fehlen.")
            shutil.copytree(args.nachweise,stage/"Nachweise")
            for doc in ["Pruefbericht","Soll-Ist-Matrix","Schriften-und-PDF","Speicherung","SCORM","Architektur","HTML-Anwendungen","Entwicklungsstand","Mobilgeraete","Lokale-Entwicklung","Bedienung","Kamera-Erprobung"]:
                shutil.copyfile(root/"docs"/(doc+".md"),stage/(doc+".md"))
        if kind == "entwicklung":
            hashes = []
            for entry in sorted(stage.rglob("*")):
                if entry.is_file() and not entry.is_symlink():
                    digest = hashlib.sha256()
                    with entry.open("rb") as stream:
                        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                            digest.update(chunk)
                    hashes.append(f"{digest.hexdigest()}  {entry.relative_to(stage).as_posix()}")
            (stage/"SHA256SUMS").write_text("\n".join(hashes)+"\n", encoding="utf-8")
        archive=Path(work)/(name+".zip")
        subprocess.run(["zip","-q","-r","-y","-9",str(archive),name],cwd=work,check=True)
        with zipfile.ZipFile(archive) as check:
            assert check.testzip() is None
            assert check.read(name+"/COMMIT.txt").decode().splitlines()[0]==sha
            if kind=="browser":
                for rel,digest in manifest.items():
                    assert hashlib.sha256(check.read(name+"/dist/"+rel)).hexdigest()==digest
                assert not any("node_modules" in Path(p).parts or ".app/" in p for p in check.namelist())
        shutil.copyfile(archive,target/archive.name)
        print(target/archive.name,archive.stat().st_size,"Bytes",flush=True)
