import os
import secrets
import smtplib
import ssl
import time
from email.message import EmailMessage
from .store import db, digest, Refused


def send_code(email, ip):
    host = os.getenv("SMTP_HOST")
    if not host:
        raise Refused("mail_unavailable", 503)
    now = int(time.time())
    subject = digest(email)
    code = f"{secrets.randbelow(1_000_000):06d}"
    with db(True) as c:
        c.execute("DELETE FROM deliveries WHERE at<%s", (now - 86400,))
        recent = c.execute(
            "SELECT count(*) AS total FROM deliveries WHERE subject=%s AND at>%s",
            (subject, now - 60),
        ).fetchone()["total"]
        ip_count = c.execute(
            "SELECT count(*) AS total FROM deliveries WHERE ip=%s AND at>%s",
            (digest(ip), now - 3600),
        ).fetchone()["total"]
        if (
            recent
            or ip_count >= 10
            or c.execute("SELECT count(*) AS total FROM deliveries").fetchone()["total"]
            >= 150
        ):
            raise Refused("mail_rate_limit", 429)
        c.execute("INSERT INTO deliveries VALUES(%s,%s,%s)", (subject, digest(ip), now))
        c.execute(
            "INSERT INTO otp VALUES(%s,%s,%s,0) ON CONFLICT (subject) DO UPDATE SET code=excluded.code,expires=excluded.expires,tries=0",
            (subject, digest(subject + code), now + 600),
        )
    msg = EmailMessage()
    msg["From"], msg["To"], msg["Subject"] = (
        os.environ["SMTP_FROM"],
        email,
        "吴超简历助手 · 邮箱验证码",
    )
    msg.set_content(f"本次验证码为 {code}，10 分钟内有效。")
    with smtplib.SMTP_SSL(
        host,
        int(os.getenv("SMTP_PORT", "465")),
        context=ssl.create_default_context(),
        timeout=10,
    ) as smtp:
        smtp.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
        smtp.send_message(msg)


def verify(visitor, email, code):
    subject = digest(email)
    with db(True) as c:
        row = c.execute("SELECT * FROM otp WHERE subject=%s", (subject,)).fetchone()
        valid = (
            row
            and row["expires"] >= time.time()
            and row["tries"] < 5
            and secrets.compare_digest(row["code"], digest(subject + code))
        )
        if valid:
            c.execute(
                "INSERT INTO visitor(id) VALUES(%s) ON CONFLICT DO NOTHING", (visitor,)
            )
            bound = c.execute(
                "SELECT email FROM visitor WHERE id=%s", (visitor,)
            ).fetchone()["email"]
            if bound and bound != subject:
                raise Refused("already_bound")
            c.execute("UPDATE visitor SET email=%s WHERE id=%s", (subject, visitor))
            c.execute("DELETE FROM otp WHERE subject=%s", (subject,))
        elif row:
            c.execute("UPDATE otp SET tries=tries+1 WHERE subject=%s", (subject,))
    if not valid:
        raise Refused("invalid_code", 403)
