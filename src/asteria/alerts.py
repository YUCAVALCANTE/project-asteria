"""Compare two published TESS snapshots. Never print mail or provider responses."""

import base64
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
CODE = "https://github.com/YUCAVALCANTE/project-asteria"
WATCH = "research/watch/"
# Nobody who receives a text knows the project, so each one introduces it.
ABOUT = (
    "Asteria is an independent, open-source program that I develop to search for transiting planets. "
    "Every day it downloads public TESS light curves from MAST, looks for dips in stars that are not in the "
    "TOI or CTOI lists, and tries to rule each one out with difference images, a transit fit and TRICERATOPS. "
    "It runs on GitHub, and its performance on known and simulated planets is published on the site."
)
WHERE = (
    f"Website, in English: {SITE}en.html",
    f"Source code: {CODE}",
)
EXAMPLE = Path("web/public/" + WATCH + "dossier-example.pdf")
STRONG = "SINAL FORTE · "
REVIEW = "Queda para revisar · "
RARE = "Trânsito raro · "
FACTORS = (1, 2, 3, 4, 1 / 2, 1 / 3, 1 / 4)


CONTACTS = (
    "PARA QUEM ENVIAR",
    "1. David Latham, diretor de ciência do TESS: dlatham [at] cfa.harvard.edu",
    "É o contato oficial para dúvidas científicas, e a conversa é particular: https://tess.mit.edu/contact/",
    "2. Fórum do Planet Hunters TESS. Aceita sinais de voluntários, mas é público. Marque @researchers.",
    "https://www.zooniverse.org/projects/nora-dot-eisner/planet-hunters-tess/talk",
    "3. ExoFOP, o registro oficial. Exige artigo publicado em revista revisada por pares, então fica para o fim.",
    "https://exofop.ipac.caltech.edu/tess/help.php",
)


def snapshot(previous=False, reserved=None):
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
        read(WATCH + "orbits")["targets"],
        read("catalog")["rows"],
        cases,
        optional("candidates").get("targets"),
        optional("evidence").get("found") if reserved is None else reserved,
    )


def related(period, listed):
    """A listed period, or a simple multiple of it, within 1%."""
    return any(
        r["period"] and abs(period * f / r["period"] - 1) < 0.01
        for r in listed
        for f in FACTORS
    )


def orbit(found):
    """Period and epoch, each with the error of the refined measurement."""

    def show(value, error):
        places = min(8, max(1, 1 - math.floor(math.log10(error)))) if error > 0 else 5
        return f"{value:.{places}f} ± {error:.{places}f}"

    return (
        show(found["period"], found["periodError"]),
        show(2457000 + found["epoch"], found["epochError"]),
    )


def letters(tic, subject, finding, measures, tests, attached):
    """Two texts in English: a private letter and a public post."""
    page = f"https://exofop.ipac.caltech.edu/tess/target.php?id={tic}"
    caution = "This is a candidate signal, not a confirmed planet."
    return [
        "TEXTOS PRONTOS (em inglês, revise antes de enviar)",
        "",
        "A. E-mail particular, para David Latham",
        *(["Anexe o dossiê em PDF."] if attached else []),
        "",
        f"Subject: {subject}",
        "",
        "Dear Dr. Latham,",
        "",
        (
            f"My name is [seu nome], and I am writing about a possible transit signal on TIC {tic}. It was found by Asteria, "
            "a program that I develop, and I would appreciate your opinion on whether it deserves follow-up."
        ),
        "",
        "About Asteria",
        ABOUT,
        *WHERE,
        "",
        "The signal",
        f"On TIC {tic}, Asteria found {finding}. I could not find it in the TOI or CTOI lists.",
        "",
        *measures,
        "",
        *tests,
        caution,
        "",
        *(
            [
                "The attached dossier has the light curves, the tests and the limitations."
            ]
            if attached
            else []
        ),
        "",
        "Best regards,",
        "[seu nome]",
        "",
        "B. Mensagem pública, para o fórum do Planet Hunters TESS",
        "Atenção: ao publicar, qualquer pessoa passa a ver qual é a estrela.",
        "",
        (
            f"@researchers Hello! I found {finding} on TIC {tic}, and I could not find it in the TOI or CTOI lists. "
            "Could you take a look?"
        ),
        "",
        ABOUT,
        *WHERE,
        "",
        *measures,
        "",
        *tests,
        caution,
        page,
    ]


def package(info, peak, depth, other, gaia, checks, uid=None, vet=None):
    """Everything needed to review a signal and tell someone else about it."""
    page = f"#investigacao/{uid}" if uid else ""
    tic = info["tic"]
    strong = all(ok for _, ok in checks)
    ra, dec = gaia["position"]
    period, epoch = f"{peak['period']:.6f}", f"{2457000 + peak['epoch']:.5f}"
    if vet and vet.get("ephemeris"):
        period, epoch = orbit(vet["ephemeris"])
    lines = [
        f"Período {period} dias · S{info['sector']} e S{other['sector']}",
        f"Trânsito de referência (BJD, TDB) {epoch}",
        f"Duração {peak['duration'] * 24:.1f} h · profundidade {depth:.0f} ppm · sinal/ruído {peak['snr']:.1f}",
        f"Raio pela profundidade: {math.sqrt(depth / 1e6):.3f} do raio da estrela, sem corrigir luz de vizinhas",
        f"Posição (graus): RA {ra:.6f} · Dec {dec:.6f}",
        "",
        "Checagens automáticas",
        *(("[ok] " if ok else "[falta] ") + name for name, ok in checks),
        "",
        *([*vet["facts"], ""] if vet else []),
        "Links",
        *([f"Dossiê: {SITE}{page}"] if uid else []),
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
            "1. Na imagem dos pixels, se o X da queda cai sobre o círculo da estrela.",
            "2. Na ficha da estrela, se alguém registrou o sinal depois da última coleta.",
            "3. No PDF anexo, se as quedas têm o mesmo formato e se as ímpares e pares são iguais.",
            "",
            *CONTACTS,
            "",
            *letters(
                tic,
                f"Possible transit signal on TIC {tic}, not listed as a TOI or CTOI",
                "a repeating dip",
                [
                    f"Period: {period} days",
                    f"Transit epoch: {epoch} BJD (TDB)",
                    f"Duration: {peak['duration'] * 24:.1f} hours",
                    f"Depth: {depth:.0f} ppm",
                    f"Sectors: {info['sector']} and {other['sector']} ({info.get('cadence') or 'SPOC, 2-minute cadence'})",
                    f"Coordinates: RA {ra:.6f}, Dec {dec:.6f} (deg)",
                ],
                [
                    (
                        "Automated checks passed: independent detections in two sectors with the same period and similar depth, "
                        "no alternating depths, no significant dip at half phase, and a single Gaia DR3 source within 1 arcsec "
                        "without a listed binary orbit."
                    ),
                    *(
                        vet["english"]
                        if vet
                        else [
                            "Not done yet: pixel analysis and a false positive probability."
                        ]
                    ),
                ],
                bool(vet and vet.get("dossier")),
            ),
        ]
    )


def candidates(items, records, targets, catalog, cases=None, lists=None, evidence=None):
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
    for tic, proof in sorted((evidence or {}).items()):
        pair = [by_id.get(proof["id"]), by_id.get(proof["other"])]
        if not all(pair) or tic in known:
            continue
        rows = [r["row"] for r in pair]
        if any(r["label"] for r in rows) or proof["sha256"] != [
            r["sha256"] for r in rows
        ]:
            continue
        info, second = (r["info"] for r in rows)
        gaia = targets.get(proof["id"])
        if (
            not gaia
            or len(gaia["close"]) != 1
            or gaia["orbits"]
            or gaia["raw"] != info["raw_sha256"]
        ):
            continue
        peak = pair[0]["peaks"][0]
        listed = (lists or {}).get(tic)
        if listed and related(peak["period"], listed):
            continue
        checks = [
            ("Estrela fora das listas de candidatos TOI e CTOI", listed == []),
            *proof["checks"],
        ]
        vet = proof.get("vet")
        # Without the pixel test a signal cannot be strong.
        checks += vet["checks"] if vet else [("Pixels examinados", False)]
        level = STRONG if all(ok for _, ok in checks) else REVIEW
        found[f"{level}TIC {tic}"] = package(
            info, peak, proof["depth"], second, gaia, checks, proof["id"], vet
        )
    return found


SECTIONS = [
    (
        STRONG,
        "SINAL FORTE DE POSSÍVEL PLANETA",
        "Passou em todas as checagens automáticas. Ainda não é um planeta confirmado.",
    ),
    (
        REVIEW,
        "QUEDAS PARA REVISAR",
        "Falharam em alguma checagem. Não envie ainda.",
    ),
    (
        RARE,
        "TRÂNSITOS RAROS PARA REVISAR",
        "Períodos longos ou uma única queda. A busca comum não vê esses sinais, e cada um precisa da sua revisão.",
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
    if any(k.startswith(RARE) for k in keys):
        return "Trânsito raro para revisar"
    return "Variações de brilho (não são planetas)"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def send(body, subject, files=()):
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
            **({"attachments": list(files)} if files else {}),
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


def private(folder):
    """Signals kept out of the repository, the logs and the public artifacts."""
    folder = Path(folder)
    found, files = {}, []
    if (path := folder / "wide.json").exists():
        saved = json.loads(path.read_text(encoding="utf8"))
        found, files = saved["found"], saved["files"]
    if (path := folder / "evidence.json").exists():
        saved = json.loads(path.read_text(encoding="utf8"))
        extra = {
            k: v
            for k, v in snapshot(reserved=saved).items()
            if k.startswith((STRONG, REVIEW))
        }
        found |= extra
        for tic, proof in saved.items():
            vet = proof.get("vet") or {}
            if not any(k.endswith(f"TIC {tic}") for k in extra):
                continue
            if vet.get("dossier"):
                files.append(vet["dossier"])
            if vet.get("image"):
                files.append(
                    {"filename": f"TIC-{tic}-pixels.png", "content": vet["image"]}
                )
    if not found:
        print("Nenhum sinal reservado.")
        return
    # Without delivery the job stops here, and the batch is searched again later.
    send(digest(found, {}), headline(found), files)
    print("Sinais reservados enviados.")


def main(mode, folder=None):
    if mode == "private":
        private(folder)
        return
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
            f"Teste de entrega do Asteria. Execução {os.environ['GITHUB_RUN_ID']}. O PDF anexo mostra o formato do dossiê com um planeta já conhecido. Nenhum sinal científico é anunciado neste teste.",
            "Teste de entrega",
            [
                {
                    "filename": "exemplo-de-dossie.pdf",
                    "content": base64.b64encode(EXAMPLE.read_bytes()).decode(),
                }
            ],
        )
    else:
        current, previous = snapshot(), snapshot(True)
        if body := digest(current, previous):
            send(body, headline(fresh(current, previous)))
    print("Verificação concluída.")


def cli(mode, folder=None):
    try:
        main(mode, folder)
    except Exception:  # noqa: BLE001 - never expose provider responses in CI
        sys.exit(
            "Falha na verificação privada. Confira dados, domínio, destinatário e painel do Resend."
        )


if __name__ == "__main__":
    cli(*sys.argv[1:])
