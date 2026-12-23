"""Compare two published TESS snapshots. Never print mail or provider responses."""

import hashlib
import json
import math
import os
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

SITE = "https://yucavalcante.com/project-asteria/"
WATCH = "research/watch/"
STRONG = "SINAL FORTE · "
REVIEW = "Queda para revisar · "
FACTORS = (1, 2, 3, 4, 1 / 2, 1 / 3, 1 / 4)


def snapshot(previous=False):
    revision = os.getenv("ASTERIA_BASELINE") or "HEAD^"
    if revision != "HEAD^" and not re.fullmatch("[0-9a-f]{40}", revision):
        raise ValueError("Invalid publication revision")

    def read(name):
        path = "web/public/" + name + ".json"
        raw = (
            subprocess.check_output(
                ["git", "show", revision + ":" + path], stderr=subprocess.DEVNULL
            )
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

    def optional(name):
        try:
            return read(WATCH + name)
        except (OSError, subprocess.CalledProcessError):
            return {}

    return candidates(
        read(WATCH + "anomaly")["items"],
        read(WATCH + "index")["records"],
        read(WATCH + "dossiers")["items"],
        read(WATCH + "orbits")["targets"],
        read("catalog")["rows"],
        cases,
        optional("candidates").get("targets"),
        optional("follow").get("cases"),
    )


def related(period, listed):
    """A listed period, or a simple multiple of it, within 1%."""
    return any(
        r["period"] and abs(period * f / r["period"] - 1) < 0.01
        for r in listed
        for f in FACTORS
    )


def judge(peak, dossier, other, listed, extra):
    """Explicit gates for a strong signal. All must pass; none is a probability."""
    main, second = dossier["primary"], dossier["secondary"]
    windows = [main] + [o["projected"] for o in dossier["others"]]
    seen = {o["sector"] for o in dossier["others"]}
    windows += [w for n, w in extra.items() if int(n) not in seen]
    usable = sum(w["usable"] for w in windows)
    positive = sum(w["positive"] for w in windows)
    ratio = other["projected"]["median"] / main["median"]
    half = second["median"]
    return [
        ("Estrela fora das listas de candidatos TOI e CTOI", listed == []),
        (
            f"Queda em pelo menos 80% das passagens medidas ({positive} de {usable})",
            usable >= 6 and positive >= 0.8 * usable,
        ),
        ("Profundidade parecida nos dois setores", 0.5 <= ratio <= 2),
        (
            "Sem queda relevante a meia órbita, que sugeriria estrela dupla",
            half is not None and half <= main["median"] / 3,
        ),
        ("Profundidade de até 2,5%", peak["depth"] <= 0.025),
        ("Duração menor que o limite de 6 horas da busca", peak["duration"] < 0.249),
    ]


def package(info, peak, dossier, other, gaia, checks, uid):
    """Everything needed to review a signal and tell someone else about it."""
    tic = info["tic"]
    strong = all(ok for _, ok in checks)
    ra, dec = gaia["position"]
    depth = dossier["primary"]["median"]
    epoch = 2457000 + peak["epoch"]
    lines = [
        f"Período {peak['period']:.6f} dias · S{info['sector']} e S{other['sector']}",
        f"Primeiro trânsito (BJD, TDB) {epoch:.5f}",
        f"Duração {peak['duration'] * 24:.1f} h · profundidade {depth:.0f} ppm · sinal/ruído {peak['snr']:.1f}",
        f"Raio estimado: {math.sqrt(depth / 1e6):.3f} do raio da estrela, sem corrigir luz de vizinhas",
        f"Posição (graus): RA {ra:.6f} · Dec {dec:.6f}",
        "",
        "Checagens automáticas",
        *(("[ok] " if ok else "[falta] ") + name for name, ok in checks),
        "",
        "Links",
        f"Dossiê: {SITE}#investigacao/{uid}",
        f"Ficha da estrela: https://exofop.ipac.caltech.edu/tess/target.php?id={tic}",
        info["url"],
        other["url"],
    ]
    if not strong:
        return "\n".join(lines)
    return "\n".join(
        lines
        + [
            "",
            "ANTES DE ENVIAR, confira",
            "1. Nos pixels do TESS, se a queda vem desta estrela e não de uma vizinha.",
            "2. Na ficha da estrela, se alguém registrou o sinal depois da última coleta.",
            "3. No dossiê, se as quedas têm o mesmo formato.",
            "",
            "PARA QUEM ENVIAR",
            "1. Fórum do Planet Hunters TESS. Aceita sinais de voluntários. Marque @researchers.",
            "https://www.zooniverse.org/projects/nora-dot-eisner/planet-hunters-tess/talk",
            "2. David Latham, diretor de ciência do TESS: dlatham [at] cfa.harvard.edu",
            "Contato oficial para dúvidas científicas: https://tess.mit.edu/contact/",
            "3. ExoFOP, o registro oficial. Hoje exige artigo revisado por pares.",
            "https://exofop.ipac.caltech.edu/tess/help.php",
            "",
            "TEXTO PRONTO (em inglês, revise antes de enviar)",
            f"Subject: Possible transit signal on TIC {tic}, not listed as a TOI or CTOI",
            "",
            "Hello,",
            "",
            (
                f"I run Asteria, an open-source search of public TESS light curves. It found a repeating dip on TIC {tic} "
                f"that I could not find in the TOI or CTOI lists. I would appreciate your opinion on whether it deserves follow-up."
            ),
            "",
            f"Period: {peak['period']:.6f} days",
            f"Transit epoch: {epoch:.5f} BJD (TDB)",
            f"Duration: {peak['duration'] * 24:.1f} hours",
            f"Depth: {depth:.0f} ppm",
            f"Sectors: {info['sector']} and {other['sector']} (SPOC, 2-minute cadence)",
            f"Coordinates: RA {ra:.6f}, Dec {dec:.6f} (deg)",
            "",
            (
                "Automated checks passed: consistent odd and even depths, no significant dip at half phase, "
                "similar depth in both sectors, and a single Gaia DR3 source within 1 arcsec without a listed binary orbit."
            ),
            "Not done yet: pixel-level centroid analysis and a false positive probability. This is a candidate signal, not a confirmed planet.",
            "",
            f"Data and method: {SITE}#investigacao/{uid}",
            "",
            "Best regards,",
            "[seu nome]",
        ]
    )


def candidates(
    items, records, dossiers, targets, catalog, cases=None, lists=None, follow=None
):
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
    extra = {str(c["tic"]): c["test"]["sectors"] for c in follow or []}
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
                listed = (lists or {}).get(str(tic))
                if listed and related(peak["period"], listed):
                    break
                checks = judge(peak, d, other, listed, extra.get(str(tic), {}))
                level = STRONG if all(ok for _, ok in checks) else REVIEW
                found[f"{level}TIC {tic}"] = package(
                    info, peak, d, other, gaia, checks, row["id"]
                )
                break
    return found


def sustained(stats):
    return bool(stats and stats["positive"] >= 3 and (stats["withoutLargest"] or 0) > 0)


SECTIONS = [
    (
        STRONG,
        "SINAL FORTE DE POSSÍVEL PLANETA",
        "Passou em todas as checagens automáticas. Ainda não é um planeta confirmado.",
    ),
    (
        REVIEW,
        "QUEDAS PARA REVISAR",
        "Repetem em dois setores, mas falharam em alguma checagem. Não envie ainda.",
    ),
    (
        "TIC ",
        "OUTRAS VARIAÇÕES DE BRILHO",
        "Não são candidatos a planeta. Aumentos podem vir da atividade da estrela ou do instrumento.",
    ),
]


def fresh(current, previous):
    return sorted(current.keys() - previous.keys())


def digest(current, previous):
    parts = []
    for prefix, title, note in SECTIONS:
        keys = [k for k in fresh(current, previous) if k.startswith(prefix)]
        if keys:
            parts.append(
                title
                + "\n"
                + note
                + "\n\n"
                + "\n\n".join(k + "\n" + current[k] for k in keys)
            )
    return "\n\n----------\n\n".join(parts)


def headline(keys):
    strong = [k.removeprefix(STRONG) for k in keys if k.startswith(STRONG)]
    if strong:
        return "SINAL FORTE de possível planeta · " + ", ".join(strong)
    if any(k.startswith(REVIEW) for k in keys):
        return "Quedas para revisar"
    return "Variações de brilho (não são planetas)"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def send(body, subject):
    token = os.environ["RESEND_API_KEY"].strip()
    address = os.environ["ASTERIA_ALERT_TO"].strip()
    sender = os.getenv("ASTERIA_FROM", "").strip() or "Asteria <onboarding@resend.dev>"
    if not token or not re.fullmatch(r"[^\s,;<>@]+@[^\s,;<>@]+", address):
        raise ValueError("Invalid configuration")
    payload = json.dumps(
        dict(
            to=[address],
            subject="Asteria · " + subject,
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
    if mode == "test":
        send(
            f"Teste de entrega do Asteria. Execução {os.environ['GITHUB_RUN_ID']}. Nenhum sinal científico é anunciado neste teste.",
            "Teste de entrega",
        )
    else:
        current, previous = snapshot(), snapshot(True)
        if body := digest(current, previous):
            send(body, headline(fresh(current, previous)))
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
