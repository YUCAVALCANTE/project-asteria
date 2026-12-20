"""Copy the pinned browser Python distribution into the Pages build."""

import hashlib
import json
from concurrent.futures import ThreadPoolExecutor

from .data import get
from .pages import SITE

BASE = "https://cdn.jsdelivr.net/pyodide/v0.29.3/full/"
OUT = SITE / "runtime"


def download(name, digest=None):
    file = OUT / name
    if file.exists() and (
        not digest or hashlib.sha256(file.read_bytes()).hexdigest() == digest
    ):
        return file
    for attempt in range(5):
        try:
            data = get(BASE + name).content
            if not data or (digest and hashlib.sha256(data).hexdigest() != digest):
                raise ValueError(name)
            file.write_bytes(data)
            print(name, len(data), flush=True)
            return file
        except (OSError, ValueError):
            if attempt == 4:
                raise
    raise ValueError(name)


def build():
    OUT.mkdir(exist_ok=True, parents=True)
    files = {
        "pyodide.js": "718d40f1c015dd25ec724cc8fc4e2325d6a45a92ae225121ff6953f224a16f72",
        "pyodide.asm.js": "1263f02b5b26099b96112378156f242dd98b39a8201ba7765e5fe3d455c5ce91",
        "pyodide.asm.wasm": "e2f4ee75b325e35eb31bfb8c613d4dd5098f5502c156a97847686875b5025480",
        "python_stdlib.zip": "4298b6ee445cb724c3973437da47789752b9e6ff4e26619026b283ec801fc46b",
        "pyodide-lock.json": "3256ffc76388de0e37f4b34d42ab484268d1afc675179ff97b2a5bb14f84ccac",
    }
    packages = json.loads(
        download("pyodide-lock.json", files.pop("pyodide-lock.json")).read_bytes()
    )["packages"]
    pending = ["astropy", "scipy", "requests"]
    while pending:
        pkg = packages[pending.pop().replace("_", "-")]
        if pkg["file_name"] not in files:
            files[pkg["file_name"]] = pkg["sha256"]
            pending.extend(pkg["depends"])
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(lambda item: download(*item), files.items()))


if __name__ == "__main__":
    build()
