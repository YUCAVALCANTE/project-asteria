"""Incremental TESS surveillance. Keep the v1 evaluation cohort immutable."""

import hashlib
import json
import os
import re
import shutil
import time
from datetime import UTC, datetime
from pathlib import Path

import numpy as np

from .batch import ROOT, save, write
from .data import get
from .dossiers import generate
from .research import load_curve, tensor_input
from .search import search
from .tess import BASE, LIST, read_tess

OUT = ROOT / "watch"
INDEX = LIST.rsplit("/", 1)[0] + "/"
WEIGHTS = Path("experiments/monitor-v1.npz")
DIGEST = "ed9a70c6a778f931be6cb54b2cd5170b1d4e1d2ddf9f764a29208855dd0a2c94"
CATEGORIES = [
    "Sinal consistente",
    "Alerta de eclipse",
    "Resultado dividido",
    "Poucas passagens",
    "Baixo suporte",
]


def now():
    return datetime.now(UTC).isoformat()


def read(path):
    return json.loads(path.read_text(encoding="utf8"))


def frozen():
    import torch

    from .models import CNN

    if hashlib.sha256(WEIGHTS.read_bytes()).hexdigest() != DIGEST:
        raise ValueError("Pesos v1 divergentes")
    torch.set_num_threads(2)
    net = CNN()
    with np.load(WEIGHTS, allow_pickle=False) as w:
        net.load_state_dict({k: torch.from_numpy(w[k]) for k in net.state_dict()})
        trees = [w[f"rf{i}"] for i in range(200)]
    return net.eval(), trees


def predict(models, curve, peak):
    import torch

    net, trees = models
    attrs, g, l = tensor_input(curve, peak)
    x = np.asarray(attrs, dtype="f4")
    votes = []
    for tree in trees:
        i = 0
        while tree[i, 0] != -1:
            left, right, feature, cut, _ = tree[i]
            i = int(left if x[int(feature)] <= cut else right)
        votes.append(tree[i, 4])
    with torch.no_grad():
        cnn = net(torch.tensor(g[None]), torch.tensor(l[None])).sigmoid().item()
    return {"BLS": peak["snr"], "RF": float(np.mean(votes)), "CNN": cnn}


def classify(p, s, cuts):
    count = sum(s[k] >= cuts[k] for k in ("BLS", "RF", "CNN"))
    kind = (
        3
        if p["events"] < 3
        else 1
        if p["alerts"]
        else 0
        if count == 3
        else 2
        if count == 2
        else 4
    )
    return CATEGORIES[kind]


def products(text, sector, watch, limit=3):
    pairs = re.findall(
        rf"(tess[0-9]+-s{sector:04d}-([0-9]{{16}})-[0-9]+-s_lc\.fits)", text
    )
    by_tic = {int(t): name for name, t in sorted(pairs)}
    if len(by_tic) < 3:
        raise ValueError("Lista de produtos incompleta")
    sample = sorted(
        by_tic.keys() - watch, key=lambda t: hashlib.sha256(str(t).encode()).digest()
    )[:limit]
    return {t: by_tic[t] for t in sorted(watch & by_tic.keys()) + sample}


class InvalidFlux(ValueError):
    """Unusable median in a continuous interval."""


def observation(tic, sector, name, models):
    path = Path("cache/watch") / name
    source = BASE + name
    raw = path.read_bytes() if path.exists() else get(source).content
    info, t, f, e = read_tess(raw, tic, sector)
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(raw)
    info.update(url=source, collected=now(), product=name)
    uid = f"TIC{tic}-S{sector}-{name.split('-')[3]}"
    row = save(
        {"id": uid, "group": "watch", "split": "external", "label": {}},
        info,
        t,
        f,
        e,
        OUT,
    )
    curve = load_curve(uid, row["sha256"], OUT)
    try:
        peaks = search(*curve)
    except ValueError as exc:
        if str(exc) == "Fluxo inválido":
            (OUT / "curves" / (uid + ".npz")).unlink(missing_ok=True)
            raise InvalidFlux(
                "Mediana de brilho não positiva em trecho contínuo"
            ) from exc
        raise
    if not peaks:
        raise ValueError("Sem pico válido")
    scores = predict(models, curve, peaks[0])
    return {"row": row, "peaks": peaks, "score": scores}


def compare(records, cuts):
    # Compare against every earlier sector of the same target, never against labels.
    history = {}
    for item in sorted(records, key=lambda i: i["row"]["info"]["sector"]):
        info = item["row"]["info"]
        prior = history.setdefault(info["tic"], [])
        p = item["peaks"][0]
        kind = classify(p, item["score"], cuts)
        same = [
            i for i in prior if abs(p["period"] / i["peaks"][0]["period"] - 1) < 0.01
        ]
        status = (
            "Primeira observação"
            if not prior
            else "Período semelhante"
            if same
            else "Período diferente"
        )
        item["comparison"] = {"status": status, "category": kind, "changed": False}
        if prior:
            old = prior[-1]
            previous = old["comparison"]["category"]
            item["comparison"].update(
                previous=previous,
                previousId=old["row"]["id"],
                previousSector=old["row"]["info"]["sector"],
                previousPeriod=old["peaks"][0]["period"],
                changed=kind != previous,
            )
        prior.append(item)


BULK = "https://archive.stsci.edu/tess/bulk_downloads/bulk_downloads_ffi-tp-lc-dv.html"


def available():
    for source in [INDEX, BULK]:
        try:
            html = get(source).text
        except OSError as exc:
            print(source, type(exc).__name__, str(exc)[:250], flush=True)
            if source == BULK:
                raise
            continue
        sectors = sorted(
            {
                int(v)
                for v in re.findall(
                    r'href="(?:/missions/tess/download_scripts/sector/)?tesscurl_sector_([0-9]{1,3})_lc.sh"',
                    html,
                )
            }
        )
        if len(sectors) >= 3:
            print("Índice MAST", source, "setor", sectors[-1], flush=True)
            return sectors
    raise ValueError("Índice de setores indisponível")


def plan(sectors, done):
    pending = {n for n in sectors if n > max([sectors[-3] - 1] if not done else done)}
    return sorted(({95} | pending | set(sectors[-3:])) - set(done))


def fresh(state, sectors):
    """Sectors still to process. The daily check must not collect or write."""
    return sorted(set(plan(sectors, state["done"])) | set(state.get("pending", [])))


def publish(state):
    dest = Path("web/dist/research/watch")
    if dest.parent.exists():
        (dest / "curves").mkdir(parents=True, exist_ok=True)
        for i in state["records"]:
            name = i["row"]["id"] + ".npz"
            if not (dest / "curves" / name).exists():
                shutil.copyfile(OUT / "curves" / name, dest / "curves" / name)
        if (OUT / "follow.json").exists():
            followup = read(OUT / "follow.json")
            for case in followup["cases"]:
                for row in case["products"]:
                    name = row["id"] + ".npz"
                    if not (dest / "curves" / name).exists():
                        shutil.copyfile(OUT / "curves" / name, dest / "curves" / name)
            write(dest / "follow.json", followup)
        for name in (
            "pipeline.json",
            "orbits.json",
            "anomaly.json",
            "investigations.json",
            "literature.json",
            "candidates.json",
            "evidence.json",
            "recovery.json",
            "benchmark-summary.json",
            "learning.json",
            "wide.json",
            "stack.json",
            "gain.json",
        ):
            if (OUT / name).exists():
                write(dest / name, read(OUT / name))
        write(dest / "dossiers.json", read(OUT / "dossiers.json"))
        write(dest / "index.json", state)


SAMPLE_LIMIT = 24
ADDITIONAL_SECTORS = {101}


def growth_plan(state):
    coverage = state.get("coverage", {})
    return sorted(
        n
        for n in ADDITIONAL_SECTORS | set(state["done"])
        if coverage.get(str(n), {}).get("limit", 0) < SAMPLE_LIMIT
    )


def totals(records):
    rows = [i["row"]["info"] for i in records]
    stars = {}
    for row in rows:
        stars.setdefault(row["tic"], set()).add(row["sector"])
    return {
        "stars": len(stars),
        "curves": len(rows),
        "measurements": sum(r["usable"] for r in rows),
        "sectors": sorted({r["sector"] for r in rows}),
        "repeated": sum(len(sectors) > 1 for sectors in stars.values()),
    }


def run(*, backfill=False):
    (OUT / "curves").mkdir(parents=True, exist_ok=True)
    file = OUT / "index.json"
    state = read(file) if file.exists() else {"done": [], "records": [], "reports": []}
    base = read(ROOT / "scores.json")
    cuts = base["thresholds"]
    if state.get("thresholds", cuts) != cuts or base["version"] != "kepler-v1":
        raise ValueError("Modelo ou limiares divergentes")
    state.update(version=base["version"], thresholds=cuts)
    targets = {r["info"]["tic"]: r for r in read(ROOT / "tess.json") if "info" in r}
    det = read(ROOT / "detections.json")
    scores = {i["id"]: i["score"] for i in base["items"]}
    reference = [
        {"row": r, "peaks": det[r["id"]]["peaks"], "score": scores[r["id"]]}
        for r in targets.values()
    ]
    excluded = state.setdefault("excluded", [])
    indexed = {(i["tic"], i["sector"]) for i in excluded}
    for i in state["records"]:
        row = i["row"]
        load_curve(row["id"], row["sha256"], OUT)
        indexed.add((row["info"]["tic"], row["info"]["sector"]))
    report = {
        "at": now(),
        "excluded": [],
        "added": [],
        "failures": [],
        "sectors": [],
        "latest": None,
    }
    coverage = state.setdefault("coverage", {})
    report.update(protocol="20.1", limit=SAMPLE_LIMIT, backfill=backfill)
    if "growth" not in state:
        state["growth"] = {
            "baseline": totals(state["records"]),
            "before": dict(coverage),
            "started": report["at"],
        }
    if backfill:
        # Historical lists do not establish the latest available sector.
        report["sectors"] = growth_plan(state)
    else:
        try:
            sectors = available()
            if max(state["done"], default=0) > sectors[-1]:
                raise ValueError("Índice de setores regrediu")
            report["latest"] = sectors[-1]
            report["sectors"] = sorted(
                set(plan(sectors, state["done"] + state.get("pending", [])))
                | set(state.get("pending", []))
                | set(growth_plan(state))
            )
        except (OSError, ValueError) as exc:
            report["failures"].append(f"MAST · {type(exc).__name__}")
    models = None
    for n in report["sectors"]:
        try:
            cached = Path(f"cache/sector{n}.txt")
            url = LIST.replace("_1_", f"_{n}_")
            raw = (
                cached.read_bytes()
                if (backfill or n in state.get("pending", [])) and cached.exists()
                else get(url).content
            )
            listing = raw.decode()
            selected = products(listing, n, set(targets), SAMPLE_LIMIT)
            sample = sorted(selected.keys() - targets.keys())
            tracked = {item["row"]["info"]["tic"] for item in state["records"]}
            selected.update(products(listing, n, tracked, 0))
            old = coverage.get(str(n), {})
            if not set(old.get("sample", [])) <= set(sample) or not set(
                old.get("selected", [])
            ) <= set(selected):
                raise ValueError("A lista revisada perdeu alvos anteriores")
            selection = {
                "limit": SAMPLE_LIMIT,
                "url": url,
                "sha256": hashlib.sha256(raw).hexdigest(),
                "sample": sample,
                "selected": sorted(selected),
            }
        except (OSError, ValueError) as exc:
            report["failures"].append(f"Setor {n} · {type(exc).__name__}")
            continue
        models = models or frozen()
        for tic, name in selected.items():
            if (tic, n) in indexed:
                continue
            try:
                item = observation(tic, n, name, models)
                if tic in targets:
                    item["row"]["label"] = targets[tic]["label"]
                state["records"].append(item)
                report["added"].append(item["row"]["id"])
                indexed.add((tic, n))
                print(n, tic, flush=True)
            except InvalidFlux as exc:
                rejection = {
                    "tic": tic,
                    "sector": n,
                    "reason": str(exc),
                    "url": BASE + name,
                    "sha256": hashlib.sha256(
                        (Path("cache/watch") / name).read_bytes()
                    ).hexdigest(),
                }
                report["excluded"].append(rejection)
                excluded.append(rejection)
                indexed.add((tic, n))
            except (OSError, ValueError, KeyError, IndexError, TypeError) as exc:
                report["failures"].append(f"S{n} TIC {tic} · {type(exc).__name__}")
        if all((t, n) in indexed for t in selected):
            coverage[str(n)] = selection
            if n not in state["done"]:
                state["done"].append(n)
    compare(reference + state["records"], cuts)
    state["pending"] = sorted(
        (set(report["sectors"]) | set(state.get("pending", []))) - set(state["done"])
    )
    from .expansion import follow

    try:
        report["failures"].extend(follow(state, OUT)["failures"])
    except (OSError, ValueError, KeyError) as exc:
        report["failures"].append(f"Expansão · {type(exc).__name__}")
    report["finished"] = now()
    report["events"] = [
        {"id": i["row"]["id"], "period": i["peaks"][0]["period"], **i["comparison"]}
        for i in state["records"]
        if i["row"]["id"] in report["added"]
    ]
    state["growth"]["current"] = totals(state["records"])
    state["reports"].append(report)
    generate(state, OUT)
    write(file, state)
    publish(state)
    print("Novos", len(report["added"]), "Falhas", report["failures"], flush=True)
    return report


def daily():
    import logging

    while True:
        try:
            path = OUT / "index.json"
            last = read(path)["reports"][-1]["finished"] if path.exists() else None
            if (
                not last
                or (datetime.now(UTC) - datetime.fromisoformat(last)).total_seconds()
                >= 86400
            ):
                report = run()
                if not report["failures"]:
                    from .pipeline import run as analyze_all

                    analyze_all()
                    from .evidence import run as weigh

                    weigh(OUT, read(path))
                    publish(read(path))
        except Exception:
            logging.getLogger(__name__).exception(
                "Monitoramento interrompido. Nova tentativa em uma hora."
            )
        time.sleep(3600)


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--backfill", action="store_true")
    parser.add_argument(
        "--check", action="store_true", help="Só informar se há setor novo"
    )
    parser.add_argument("--keep-offline", action="store_true")
    parser.add_argument(
        "--monthly",
        action="store_true",
        help="Repetir o treino se ainda não executado no mês UTC",
    )
    args = parser.parse_args()
    if args.check:
        try:
            waiting = fresh(read(OUT / "index.json"), available())
        except OSError:
            print("::warning::MAST indisponível. A consulta será repetida amanhã.")
            waiting = []
        print("Setores a processar", waiting)
        if path := os.getenv("GITHUB_OUTPUT"):
            with open(path, "a") as f:
                f.write(f"changed={str(bool(waiting)).lower()}\n")
        raise SystemExit
    report = run(backfill=args.backfill)
    if report["failures"]:
        if (
            args.keep_offline
            and report["latest"] is None
            and len(report["failures"]) == 1
            and report["failures"][0].startswith("MAST · ")
            and "ValueError" not in report["failures"][0]
            and read(OUT / "index.json")["records"]
        ):
            print(
                "::warning::MAST indisponível. Mantivemos as curvas TESS anteriores e registramos a falha."
            )
        else:
            raise SystemExit(1)
    from .pipeline import run as analyze_all

    analyze_all(retrain=args.monthly)
    from .evidence import run as weigh

    weigh(OUT, read(OUT / "index.json"))
    publish(read(OUT / "index.json"))
