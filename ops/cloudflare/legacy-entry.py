"""原站的过渡入口。访问旧书签时把有效访客身份一次性交接给新站点。"""
import hashlib
import hmac
import os
import re
import secrets
import time
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

SITE = "https://resume-agent.wuchao441.workers.dev"
KEY = os.environ["RESUME_SECRET"].encode()

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path.startswith("/api/"):
            self.send_error(410)
            return
        cookies = SimpleCookie()
        cookies.load(self.headers.get("Cookie", ""))
        value = cookies["resume_sid"].value if "resume_sid" in cookies else ""
        sid, _, signature = value.partition(".")
        if not re.fullmatch("[a-f0-9]{32}", sid) or not hmac.compare_digest(
                hmac.new(KEY, sid.encode(), hashlib.sha256).hexdigest(), signature):
            self.send_response(302)
            self.send_header("Location", SITE + "/")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            return
        message = f"{sid}.{int(time.time()) + 120}.{secrets.token_hex(16)}"
        token = message + "." + hmac.new(KEY, ("transfer:" + message).encode(), hashlib.sha256).hexdigest()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "origin")
        self.end_headers()
        self.wfile.write((f'<!doctype html><meta charset="utf-8"><title>简历助手已迁移</title>'
                          f'<form method="post" action="{SITE}/api/transfer"><input type="hidden" name="transfer" value="{token}">'
                          '<button>转到新站，保留提问余额</button></form>').encode())

ThreadingHTTPServer(("127.0.0.1", 4189), Handler).serve_forever()
