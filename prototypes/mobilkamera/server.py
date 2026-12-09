"""Lokale, flüchtige WebRTC-Signalisierung für eine Lehrkraft und ein Mobilgerät."""
import argparse
import ctypes
import ctypes.util
import hmac
import json
import secrets
import ssl
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from urllib.parse import urlsplit


class QR(ctypes.Structure):
    _fields_ = [("version", ctypes.c_int), ("width", ctypes.c_int),
                ("data", ctypes.POINTER(ctypes.c_ubyte))]


def qr_svg(value):
    library = ctypes.CDLL(ctypes.util.find_library("qrencode") or "libqrencode.dylib")
    library.QRcode_encodeString8bit.argtypes = [ctypes.c_char_p, ctypes.c_int, ctypes.c_int]
    library.QRcode_encodeString8bit.restype = ctypes.POINTER(QR)
    library.QRcode_free.argtypes = [ctypes.POINTER(QR)]
    code = library.QRcode_encodeString8bit(value.encode(), 0, 1)
    if not code:
        raise ValueError("QR-Code konnte nicht erzeugt werden.")
    try:
        n = code.contents.width
        cells = "".join(f"M{i%n+4} {i//n+4}h1v1h-1z" for i in range(n*n)
                        if code.contents.data[i] & 1)
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n+8} {n+8}" '
                f'shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/>'
                f'<path d="{cells}"/></svg>')
    finally:
        library.QRcode_free(code)


class Pairing:
    def __init__(self, origin):
        self.origin = origin
        self.teacher = secrets.token_urlsafe(32)
        self.lock = Lock()
        self.reset()

    def reset(self):
        self.invite = self.phone = self.offer = self.answer = ""
        self.code = ""
        self.last_seen = {}
        self.phase = "getrennt"
        self.deadline = 0

    def request(self, token, action, payload):
        with self.lock:
            now = time.monotonic()
            if (self.deadline and now >= self.deadline) or (self.phase == "verbunden" and any(now - t > 30 for t in self.last_seen.values())):
                self.reset()
            teacher = bool(token) and hmac.compare_digest(token, self.teacher)
            phone = bool(token) and hmac.compare_digest(token, self.phone)
            if action == "beitreten" and self.phase == "eingeladen" and token and hmac.compare_digest(token, self.invite):
                self.invite = ""
                self.phone = secrets.token_urlsafe(32)
                self.phase = "angefragt"
                self.code = f"{secrets.randbelow(1000000):06d}"
                return {"key": self.phone, "code": self.code}
            if not (teacher or phone):
                raise PermissionError()
            self.last_seen["teacher" if teacher else "phone"] = now
            if teacher and action == "einladen":
                self.reset()
                self.invite = secrets.token_urlsafe(24)
                link = self.origin + "/#mobil=" + self.invite
                svg = qr_svg(link)
                self.phase = "eingeladen"
                self.deadline = time.monotonic() + 120
                return {"link": link, "qr": svg}
            if teacher and action == "freigeben" and self.phase == "angefragt":
                self.phase = "bestätigt"
            elif action == "beenden":
                self.reset()
            elif phone and action == "angebot" and self.phase == "bestätigt":
                self.offer = self.sdp(payload)
                self.phase = "angebot"
            elif teacher and action == "antwort" and self.phase == "angebot":
                self.answer = self.sdp(payload)
                self.phase = "verbunden"
                self.deadline = 0
            elif action != "status":
                raise ValueError("Diese Aktion ist in diesem Zustand nicht möglich.")
            return {"phase": self.phase, "code": self.code, "offer": self.offer if teacher else "",
                    "answer": self.answer if phone else ""}

    @staticmethod
    def sdp(payload):
        value = payload.get("sdp")
        if not isinstance(value, str) or not value.startswith("v=0"):
            raise ValueError("Ungültige Sitzungsbeschreibung.")
        return value


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send(self, code, data, mime="application/json"):
        self.send_response(code)
        for key, value in {
            "Content-Type": mime, "Content-Length": str(len(data)), "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
            "Permissions-Policy": "camera=(self), microphone=(), geolocation=()",
            "Content-Security-Policy": "default-src 'self'; connect-src 'self'; media-src 'self' blob:; img-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
        }.items():
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        files = {"/": ("index.html", "text/html; charset=utf-8"),
                 "/client.js": ("client.js", "text/javascript; charset=utf-8"),
                 "/style.css": ("style.css", "text/css; charset=utf-8")}
        if self.path not in files:
            return self.send(404, b"{}")
        name, mime = files[self.path]
        self.send(200, (Path(__file__).parent / name).read_bytes(), mime)

    def do_POST(self):
        if self.path != "/signal" or self.headers.get("Origin") != self.server.pair.origin:
            return self.send(403, b"{}")
        try:
            n = int(self.headers.get("Content-Length", "0"))
            if not 0 < n <= 131072:
                return self.send(413, b"{}")
            data = json.loads(self.rfile.read(n))
            token = self.headers.get("Authorization", "").removeprefix("Bearer ")
            result = self.server.pair.request(token, data["action"], data)
            self.send(200, json.dumps(result).encode())
        except PermissionError:
            self.send(403, b"{}")
        except (ValueError, KeyError, TypeError):
            self.send(400, b"{}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--origin", required=True, help="Öffentliche lokale HTTPS-Adresse einschließlich Port")
    parser.add_argument("--cert", required=True)
    parser.add_argument("--key", required=True)
    parser.add_argument("--bind", default="127.0.0.1")
    args = parser.parse_args()
    address = urlsplit(args.origin)
    if address.scheme != "https" or not address.hostname or address.username or address.password or address.path or address.query or address.fragment:
        parser.error("--origin muss eine HTTPS-Adresse ohne Pfad sein")
    qr_svg("Folio")
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.minimum_version = ssl.TLSVersion.TLSv1_2
    ctx.load_cert_chain(args.cert, args.key)
    server = ThreadingHTTPServer((args.bind, address.port or 443), Handler)
    server.pair = Pairing(args.origin)
    server.socket = ctx.wrap_socket(server.socket, server_side=True)
    print("Lehrkraft:", args.origin + "/#lehrkraft=" + server.pair.teacher, flush=True)
    server.serve_forever()
