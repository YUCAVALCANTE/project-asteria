import argparse
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from typing import ClassVar
from uuid import uuid4

from .lab import execute, preview, simulate


class LocalServer(ThreadingHTTPServer):
    request_queue_size = 32


class Handler(SimpleHTTPRequestHandler):
    timeout = 30
    operations = Lock()
    answers: ClassVar[dict] = {}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory="web/dist", **kwargs)

    def reply(self, obj, status=200):
        content = json.dumps(obj, allow_nan=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(content)

    def do_POST(self):
        with self.operations:
            self.handle_api()

    def handle_api(self):
        if self.headers.get("Content-Type") != "application/json":
            return self.reply({"error": "Esperado JSON"}, 415)
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 2048:
                raise ValueError("Tamanho inválido")
            args = json.loads(self.rfile.read(size))
            if self.path == "/api/series":
                from .research import series

                return self.reply(series(args["id"]))
            if self.path == "/api/targets":
                return self.reply({"kepler": True})
            if self.path == "/api/truth":
                return self.reply(self.answers[args["id"]])
            if self.path == "/api/preview":
                return self.reply(preview(simulate(**args)))
            if self.path == "/api/search":
                result, truth = execute(simulate(**args))
                uid = uuid4().hex
                if len(self.answers) >= 256:
                    del self.answers[next(iter(self.answers))]
                if truth is not None:
                    self.answers[uid] = truth
                return self.reply(dict(id=uid, **result))
            self.reply({"error": "Rota inválida"}, 404)
        except (KeyError, TypeError, ValueError, OSError, StopIteration, OverflowError):
            self.reply(
                {
                    "error": "Cenário ou arquivo inválido. Confira os dados e tente novamente."
                },
                400,
            )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "action", choices=["observe", "demo", "serve", "pilot", "train", "survey"]
    )
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--refresh", action="store_true")
    parser.add_argument("--target", default="demo")
    parser.add_argument("--radius", type=float, default=2)
    parser.add_argument("--period", type=float, default=10)
    parser.add_argument("--inclination", type=float, default=90)
    parser.add_argument("--noise", type=int, default=120)
    parser.add_argument("--repeat", type=int, default=1)
    parser.add_argument("--open", action="store_true")
    parser.add_argument("--monitor", action="store_true")
    parser.add_argument("--replay", type=Path)
    args = parser.parse_args()
    if args.action in ("demo", "observe"):
        if args.replay:
            manifest = json.loads(args.replay.read_text(encoding="utf-8"))
            run = simulate(**manifest["params"])
            if run[2]["digest"] != manifest["curve"]["source"]["digest"]:
                parser.error("Dados diferentes do manifesto")
        else:
            run = simulate(
                args.seed,
                args.radius,
                args.period,
                args.inclination,
                args.noise,
                "10874614"
                if args.action == "observe" and args.target == "demo"
                else args.target,
                inject=args.action == "demo",
            )
        result, truth = execute(run)
        print(json.dumps(dict(**result, evaluation=truth), indent=2))
    elif args.action == "pilot":
        from .data import pilot

        print(
            json.dumps(
                pilot(
                    args.refresh, "11904151" if args.target == "demo" else args.target
                ),
                indent=2,
            )
        )
    elif args.action == "serve":
        if not Path("web/dist/index.html").exists():
            parser.error("Execute npm --prefix web run build")
        with LocalServer(("127.0.0.1", args.port), Handler) as server:
            print(f"http://127.0.0.1:{args.port}", flush=True)
            if args.monitor:
                from threading import Thread

                from .monitor import daily

                Thread(target=daily, daemon=True).start()
            if args.open:
                import webbrowser

                webbrowser.open(f"http://127.0.0.1:{args.port}")
            server.serve_forever()
    elif args.action == "train":
        from .models import train

        train(args.seed)
    else:
        from .survey import survey

        survey(args.seed, args.repeat)


if __name__ == "__main__":
    main()
