"""Check the public Worlds deployment against this checkout. No login or score writes."""
from hashlib import sha256
from pathlib import Path
from io import BytesIO
import runpy
import json
import secrets
from urllib.request import HTTPRedirectHandler, Request, build_opener

ORIGIN = "https://stormborngames.netlify.app"
ROOT = Path(__file__).resolve().parents[1]


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise RuntimeError(f"Unexpected redirect from {req.full_url}")


def digest(stream):
    value = sha256()
    for chunk in iter(lambda: stream.read(1024 * 256), b""):
        value.update(chunk)
    return value.hexdigest()


def main():
    client = build_opener(NoRedirect)
    client.addheaders = [("Cache-Control", "no-cache")]
    # Check the small versioned worker before downloading the large game.
    for path in ("sw.js", "", "index.html", "restore-app.html", "storage-lab.js"):
        name = path or "index.html"
        if name in ("index.html", "restore-app.html"):
            build = runpy.run_path(str(ROOT / "scripts/embed-rankings.py"))
            helper = (ROOT / "scripts/website-restore.js").read_text()
            contents = build["compile_game"]().replace("</body>", "<script>\n" + helper + "</script></body>", 1)
            expected = digest(BytesIO(contents.encode()))
        elif name == "sw.js":
            contents = (ROOT / name).read_text().replace("stormborn-worlds-", "stormborn-worlds-web-restore-", 1)
            expected = digest(BytesIO(contents.encode()))
        else:
            expected = sha256((ROOT / "storage/website-lab.js").read_bytes()).hexdigest()
        with client.open(f"{ORIGIN}/{path}", timeout=60) as response:
            if response.status != 200 or digest(response) != expected:
                raise SystemExit(f"/{path} does not match {name} in this checkout")
        print(f"Matched /{path}  {expected}", flush=True)

    query = {
        "action": "rank", "scope": "world", "token": secrets.token_hex(24),
        "filter": {"map": "", "mode": "all", "period": "all", "n": 45, "timed": False}
    }
    req = Request(f"{ORIGIN}/.netlify/functions/rankings", json.dumps(query).encode(),
                  headers={"Content-Type": "application/json"})
    with client.open(req, timeout=30) as response:
        board = json.load(response)
        if (response.status != 200 or not isinstance(board, dict)
                or not isinstance(board.get("at"), int) or not isinstance(board.get("results"), list)):
            raise SystemExit("Invalid worldwide ranking response")
    print("Worldwide standings returned a timestamped result list")


if __name__ == "__main__":
    main()
