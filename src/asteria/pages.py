"""Freeze observed results and bundle the simulator for GitHub Pages."""

import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

from .data import TARGETS
from .lab import execute, preview, simulate
from .research import series

SITE = Path("cache/site/project-asteria")


def dump(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(data, allow_nan=False, separators=(",", ":")), encoding="utf-8"
    )


def build():
    SITE.mkdir(parents=True, exist_ok=True)
    (SITE / ".nojekyll").touch()
    for target in TARGETS:
        run = simulate(target=target, inject=False)
        result, _ = execute(run)
        dump(
            SITE / "lab" / f"{target}.json",
            {"preview": preview(run), "search": {"id": target, **result}},
        )
    root = Path("web/dist/research")
    ids = list(json.loads((root / "detections.json").read_text()))
    ids.extend(
        i["row"]["id"]
        for i in json.loads((root / "watch/index.json").read_text())["records"]
    )
    for target in ids:
        dump(SITE / "series" / f"{target}.json", series(target))
    src = Path(__file__).parent
    with ZipFile(SITE / "lab/engine.zip", "w", ZIP_DEFLATED) as f:
        f.writestr("asteria/__init__.py", "")
        for name in ["lab.py", "search.py", "physics.py", "data.py"]:
            f.write(src / name, "asteria/" + name)
        for p in (src / "samples").iterdir():
            if p.stem in TARGETS and p.suffix in {".json", ".npz"}:
                f.write(p, "asteria/samples/" + p.name)
    print(len(ids), "series,", len(TARGETS), "observed targets")


if __name__ == "__main__":
    build()
