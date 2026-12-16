"""Course identities are separate from guest record IDs and material access."""

import hashlib
import hmac
import json
import os
import re
import secrets
import time
from pathlib import Path

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

router = APIRouter(prefix="/api/v1/auth")
COOKIE = "geovoya_session"
LIFETIME = 30 * 86400
SCHEMA = Path(__file__).resolve().parents[2] / "hosting/drizzle/0000_course_accounts.sql"


def setup(store):
    with store.connection() as db:
        db.executescript(SCHEMA.read_text(encoding="utf-8"))
        if internal_account_enabled():
            salt = secrets.token_hex(16)
            db.execute(
                "INSERT INTO course_accounts(id,username,salt,verifier) VALUES(?,?,?,?) "
                "ON CONFLICT(username) DO NOTHING",
                (secrets.token_hex(16), "1", salt, verifier("1", salt)),
            )


def internal_account_enabled():
    return os.getenv("GEOVR_INTERNAL_TEST_ACCOUNT") == "1"


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def token_digest(request):
    value = request.cookies.get(COOKIE, "")
    return digest(value) if re.fullmatch("[0-9a-f]{64}", value) else ""


def current_user(request):
    token = token_digest(request)
    if not token:
        return None
    with request.app.state.store.connection() as db:
        row = db.execute(
            "SELECT a.id,a.username FROM course_logins s "
            "JOIN course_accounts a ON a.id=s.account_id "
            "WHERE s.digest=? AND s.expires>?",
            (token, int(time.time())),
        ).fetchone()
    if row and (row["username"] != "1" or internal_account_enabled()):
        return dict(row)
    return None


def verifier(password, salt):
    return hashlib.pbkdf2_hmac(
        "sha512", password.encode(), bytes.fromhex(salt), 100000, dklen=32
    ).hex()


def error(status, message):
    return JSONResponse({"message": message}, status_code=status)


def consume(db, bucket, now, limit):
    db.execute(
        "INSERT INTO course_auth_limits(bucket,until,hits) VALUES(?,?,1) "
        "ON CONFLICT(bucket) DO UPDATE SET hits=hits+1",
        (digest(bucket), now + 600),
    )
    return (
        db.execute(
            "SELECT hits FROM course_auth_limits WHERE bucket=?", (digest(bucket),)
        ).fetchone()[0]
        <= limit
    )


@router.get("/session")
def session(request: Request):
    return {"user": current_user(request)}


def change_account(request, operation, data):
    store = request.app.state.store
    old_token, now = token_digest(request), int(time.time())
    secure = request.url.scheme == "https"
    if operation == "logout":
        with store.connection() as db:
            db.execute("DELETE FROM course_logins WHERE digest=?", (old_token,))
        response = JSONResponse({"user": None})
        response.delete_cookie(COOKIE, path="/", secure=secure, httponly=True, samesite="strict")
        return response
    username, password = data.get("username"), data.get("password")
    username = username.strip() if isinstance(username, str) else ""
    internal_login = operation == "login" and username == "1" and internal_account_enabled()
    if not isinstance(password, str) or not 1 <= len(password) <= 128:
        return error(422, "请输入有效的账号和密码。")
    if not internal_login and (
        not re.fullmatch("[A-Za-z0-9_]{3,32}", username)
        or len(password) < 12
    ):
        return error(422, "账号需为 3–32 位字母、数字或下划线，密码需为 12–128 个字符。")
    ip = request.client.host if request.client else "unknown"
    with store.connection() as db:
        db.execute("DELETE FROM course_auth_limits WHERE until<=?", (now,))
        db.execute("DELETE FROM course_logins WHERE expires<=?", (now,))
        allowed_ip = consume(
            db, operation + ":ip:" + ip, now, 15 if operation == "register" else 120
        )
        if not allowed_ip or not consume(db, operation + ":user:" + username.lower(), now, 12):
            return error(429, "尝试次数较多，请十分钟后再试。")
    token = secrets.token_hex(32)
    if operation == "register":
        account = {"id": secrets.token_hex(16), "username": username}
        salt = secrets.token_hex(16)
        record = (account["id"], username, salt, verifier(password, salt))
    else:
        with store.connection() as db:
            row = db.execute(
                "SELECT * FROM course_accounts WHERE username=?", (username,)
            ).fetchone()
        candidate = verifier(password, row["salt"] if row else "00" * 16)
        if not row or not hmac.compare_digest(candidate, row["verifier"]):
            return error(401, "账号或密码不正确。")
        account = {"id": row["id"], "username": row["username"]}
    with store.connection() as db:
        if operation == "register":
            changed = db.execute(
                "INSERT INTO course_accounts(id,username,salt,verifier) VALUES(?,?,?,?) "
                "ON CONFLICT(username) DO NOTHING",
                record,
            ).rowcount
            if not changed:
                return error(409, "该账号已有人使用。")
        # This internal record owner can never be supplied as a guest cookie.
        db.execute(
            "INSERT OR IGNORE INTO sessions VALUES(?,?)",
            ("course_account:" + account["id"], str(now)),
        )
        db.execute(
            "INSERT INTO course_logins VALUES(?,?,?)",
            (digest(token), account["id"], now + LIFETIME),
        )
        db.execute("DELETE FROM course_logins WHERE digest=?", (old_token,))
    response = JSONResponse({"user": account}, status_code=201 if operation == "register" else 200)
    response.set_cookie(
        COOKIE, token, path="/", max_age=LIFETIME, httponly=True, secure=secure, samesite="strict"
    )
    return response


@router.post("/{operation}")
async def account_action(operation: str, request: Request):
    if operation not in {"register", "login", "logout"}:
        return error(404, "未找到账号接口。")
    if request.url.scheme != "https" and request.url.hostname not in {
        "localhost",
        "127.0.0.1",
        "::1",
    }:
        return error(403, "请通过 HTTPS 使用课程账号。")
    if (
        request.headers.get("content-type", "").partition(";")[0].strip().lower()
        != "application/json"
    ):
        return error(400, "请求格式无效。")
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > 4096:
            return error(413, "请求内容过大。")
        body.extend(chunk)
    try:
        data = json.loads(body)
    except (ValueError, UnicodeError):
        return error(400, "请求格式无效。")
    if not isinstance(data, dict):
        return error(400, "请求格式无效。")
    return await run_in_threadpool(change_account, request, operation, data)
