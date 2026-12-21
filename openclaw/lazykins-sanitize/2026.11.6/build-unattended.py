"""Build R7.4 using the exact published R7.3 archive as its base."""
import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


BASE = Path(__file__).resolve().parent
R73_SHA256 = "98af15dc9d59d82d3f6ee955da6f000dfe0bcddde0f6bd07f3f0fbbc4ba3e0d2"
REPLACEMENTS = (
    "install.sh",
    "setup-command-deck.py",
    "tests/test_first_run.py",
    "docs/INSTALL-UBUNTU-R7.4.md",
    "build-unattended.py",
)


def sha256(body):
    return hashlib.sha256(body).hexdigest()


def build(source, output):
    if sha256(source.read_bytes()) != R73_SHA256:
        raise ValueError("Expected the published R7.3 ZIP")
    with ZipFile(source) as original:
        names = original.namelist()
        if len(set(names)) != len(names):
            raise ValueError("Base archive has duplicate paths")
        files = {name: original.read(name) for name in names}
    sums = files.pop("SHA256SUMS")
    expected = {}
    for line in sums.decode().splitlines():
        digest, name = line.split("  ", 1)
        expected[name] = digest
    if expected != {name: sha256(body) for name, body in files.items()}:
        raise ValueError("Base archive contents differ from its checksum manifest")
    guide = b"# R7.4 unattended installation\n\nSee [the Ubuntu guide](docs/INSTALL-UBUNTU-R7.4.md). The R7.3 instructions below are historical.\n\n"
    files["README.md"] = guide + files["README.md"]
    metadata = json.loads(files["compatibility.json"])
    metadata["installerRevision"] = "r7.4"
    files["compatibility.json"] = (json.dumps(metadata, indent=2) + "\n").encode()
    for name in REPLACEMENTS:
        files[name] = (BASE / name).read_bytes().replace(b"\r\n", b"\n")
    files["SHA256SUMS"] = "".join(
        f"{sha256(body)}  {name}\n" for name, body in sorted(files.items())
    ).encode()
    with ZipFile(output, "x", ZIP_DEFLATED, compresslevel=6) as candidate:
        for name, body in sorted(files.items()):
            candidate.writestr(name, body)
    with ZipFile(output) as candidate:
        if candidate.testzip() or any(candidate.read(name) != body for name, body in files.items()):
            raise ValueError("Output archive verification failed")
    checksum = sha256(output.read_bytes())
    sidecar = output.with_suffix(output.suffix + ".sha256")
    with sidecar.open("xb") as out:
        out.write(f"{checksum}  {output.name}\n".encode())
    print(f"{output.name} | SHA-256 {checksum}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    arguments = parser.parse_args()
    build(arguments.source, arguments.output)
