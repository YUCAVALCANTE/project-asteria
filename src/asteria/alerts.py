"""Compare two published TESS snapshots. Never print mail or provider responses."""

import hashlib
import json
import os
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

SITE = "https://yucavalcante.com/project-asteria/"
WATCH = "research/watch/"


def snapshot(previous=False):
    revision = os.getenv("ASTERIA_BASELINE") or "HEAD^"
    if revision != "HEAD^" and not re.fullmatch("[0-9a-f]{40}", revision):
        raise ValueError("Invalid publication revision")

    def read(name):
        path = "web/public/" + name + ".json"
        raw = (
            subprocess.check_output(["git", "show", revision + ":" + path])
            if previous
            else Path(path).read_bytes()
        )
        return json.loads(raw)

    file = "web/public/" + WATCH + "investigations.json"
    legacy = (
        previous
        and subprocess.run(
            ["git", "cat-file", "-e", revision + ":" + file],
            stderr=subprocess.DEVNULL,
            check=False,
        ).returncode
        != 0
    )
    cases = None if legacy else read(WATCH + "investigations")["cases"]
    return candidates(
        read(WATCH + "anomaly")["items"],
        read(WATCH + "index")["records"],
        read(WATCH + "dossiers")["items"],
        read(WATCH + "orbits")["targets"],
        read("catalog")["rows"],
        cases,
    )


def candidates(items, records, dossiers, targets, catalog, cases=None):
    found = {}
    groups = {}
    for item in items:
        if not item["events"]:
            continue
        event = item["events"][0]
        if not (event["score"] >= 2 and event["streak"] >= 3):
            continue
        peak = event["peak"]
        flux = event["flux"][peak]
        if not flux:
            continue
        kind = "aumento" if flux > 0 else "queda"
        uid = str(item["tic"]) + ("-up" if flux > 0 else "-down")
        if cases is not None:
            case = cases[uid]
            if not case["active"] or case["status"] != "Prioritária":
                continue
        key = f"TIC {item['tic']} · {kind} de brilho"
        sectors = groups.setdefault((key, uid), {})
        sectors[item["sector"]] = (
            f"S{item['sector']} · BTJD {event['time'][peak]:.6f} · escore {event['score']:.2f} · {event['streak']} pontos consecutivos\n{item['url']}"
        )
    for (key, uid), sectors in groups.items():
        if len(sectors) >= 2:
            found[key] = "\n".join(sectors.values()) + "\n" + SITE + "#casos/" + uid

    known = {str(r["tic_id"]).removeprefix("TIC ").strip() for r in catalog}
    by_id = {r["row"]["id"]: r for r in records}
    for record in records:
        row = record["row"]
        info = row["info"]
        tic = info["tic"]
        if row["label"] or str(tic) in known or not record["peaks"]:
            continue
        peak = record["peaks"][0]
        if peak["alerts"] or record["comparison"]["category"] != "Sinal consistente":
            continue
        d = dossiers.get(row["id"])
        gaia = targets.get(row["id"])
        if not d or d["sha256"] != row["sha256"] or d["period"] != peak["period"]:
            continue
        if (
            not gaia
            or len(gaia["close"]) != 1
            or gaia["orbits"]
            or gaia["raw"] != info["raw_sha256"]
        ):
            continue
        if not sustained(d["primary"]):
            continue
        for other in d["others"]:
            if other["sector"] == info["sector"] or not sustained(other["projected"]):
                continue
            supporting = by_id.get(other["id"])
            if not supporting or supporting["row"]["sha256"] != other["sha256"]:
                continue
            second = supporting["row"]["info"]
            if second["tic"] != tic or second["sector"] != other["sector"]:
                continue
            peaks = supporting["peaks"]
            if any(
                m["factor"] == 1
                and abs(m["delta"]) < 0.01
                and 1 <= m["rank"] <= len(peaks)
                and peaks[m["rank"] - 1]["period"] == m["period"]
                and not peaks[m["rank"] - 1]["alerts"]
                for m in other["matches"]
            ):
                found[f"TIC {tic} · queda periódica"] = (
                    f"Período {peak['period']:.6f} dias · S{info['sector']} e S{other['sector']}\n"
                    f"{info['url']}\n{other['url']}\n{SITE}#investigacao/{row['id']}"
                )
                break
    return found


def sustained(stats):
    return bool(stats and stats["positive"] >= 3 and (stats["withoutLargest"] or 0) > 0)


def digest(current, previous):
    keys = sorted(current.keys() - previous.keys())
    if not keys:
        return ""
    return (
        "Há evidência em setores diferentes do TESS. Isso ainda não confirma uma descoberta. "
        "Confira as curvas originais, possíveis contaminantes e a literatura antes de divulgar.\n\n"
        + "\n\n".join(k + "\n" + current[k] for k in keys)
    )


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def send(body, test=False):
    token = os.environ["RESEND_API_KEY"].strip()
    address = os.environ["ASTERIA_ALERT_TO"].strip()
    sender = os.getenv("ASTERIA_FROM", "").strip() or "Asteria <onboarding@resend.dev>"
    if not token or not re.fullmatch(r"[^\s,;<>@]+@[^\s,;<>@]+", address):
        raise ValueError("Invalid configuration")
    payload = json.dumps(
        dict(
            to=[address],
            subject="Asteria · "
            + ("Teste de entrega" if test else "Sinais para revisão"),
            text=body,
            **{"from": sender},
        ),
        sort_keys=True,
    ).encode()
    request = urllib.request.Request(
        "https://api.resend.com/emails",
        payload,
        headers={
            "Authorization": "Bearer " + token,
            "Content-Type": "application/json",
            "User-Agent": "Asteria/1.0",
            "Idempotency-Key": hashlib.sha256(payload).hexdigest(),
        },
    )
    with urllib.request.build_opener(NoRedirect).open(request, timeout=30) as response:
        if not json.load(response).get("id"):
            raise ValueError("Missing receipt")


def main(mode):
    if mode == "simulate":
        snapshot()
        print("Triagem concluída sem envio.")
        return
    if mode not in ("test", "check"):
        raise ValueError("Invalid mode")
    if mode == "check" and not all(
        os.getenv(k) for k in ("RESEND_API_KEY", "ASTERIA_ALERT_TO")
    ):
        print("Envio desativado. Configuração incompleta.")
        return
    body = (
        f"Teste de entrega do Asteria. Execução {os.environ['GITHUB_RUN_ID']}. Nenhum sinal científico é anunciado neste teste."
        if mode == "test"
        else digest(snapshot(), snapshot(True))
    )
    if body:
        send(body, mode == "test")
    print("Verificação concluída.")


def cli(mode):
    try:
        main(mode)
    except Exception:  # noqa: BLE001 - never expose provider responses in CI
        sys.exit(
            "Falha na verificação privada. Confira dados, domínio, destinatário e painel do Resend."
        )


if __name__ == "__main__":
    cli(sys.argv[1])
