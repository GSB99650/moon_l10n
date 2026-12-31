"""Build a clean Mooncakes tree from HEAD without changing local SDK imports."""
import io
from pathlib import Path
import subprocess
import sys
import zipfile

def git(*args):
    return subprocess.check_output(["git", "-c", "core.autocrlf=false", *args])

def staged_files():
    with zipfile.ZipFile(io.BytesIO(git("archive", "--format=zip", "HEAD"))) as repo:
        for item in repo.infolist():
            if item.is_dir() or item.filename.startswith("."):
                continue
            path = Path(item.filename)
            data = repo.read(item)
            if path.name in {"moon.mod", "moon.pkg", "pkg.generated.mbti"}:
                data = data.replace(b"moonl10n/moon_l10n", b"GSB99650/moon_l10n")
            yield path, data

if __name__ == "__main__":
    mode, location = sys.argv[1:]
    dest = Path(location).resolve()
    if mode == "prepare":
        dest.mkdir()
        for name, data in staged_files():
            (dest / name).parent.mkdir(parents=True, exist_ok=True)
            (dest / name).write_bytes(data)
    elif mode == "verify":
        expected = dict(staged_files())
        if dest.is_file():
            with zipfile.ZipFile(dest) as archive:
                actual = {Path(i.filename): archive.read(i) for i in archive.infolist() if not i.is_dir()}
        else:
            actual = {p.relative_to(dest): p.read_bytes() for p in dest.rglob("*") if p.is_file() and p.relative_to(dest).parts[0] not in {"_build", ".mooncakes", "target"}}
        mismatch = [str(k) for k in expected.keys() | actual.keys() if expected.get(k) != actual.get(k)]
        if mismatch:
            raise SystemExit("Unexpected package differences: " + str(sorted(mismatch)))
        print(len(actual), "files verified byte for byte")
    else:
        raise SystemExit("Use prepare NEW_DIRECTORY or verify PACKAGE_OR_DIRECTORY")
    print(mode, git("rev-parse", "HEAD").decode().strip())
