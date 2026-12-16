"""Session-scoped ChatECNU credentials. Keys never enter learning records or responses."""

import json
import os
from dataclasses import dataclass
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import Request, urlopen

from pydantic import SecretStr

CHATECNU_BASE = "https://chat.ecnu.edu.cn/open/api/v1"
DEFAULT_MODEL = "ecnu-plus"


@dataclass(frozen=True)
class ModelConnection:
    api_key: SecretStr
    base_url: str
    model: str


class ConnectionFailure(Exception):
    def __init__(self, message, status=502):
        super().__init__(message)
        self.status = status


def environment_connection():
    key = os.getenv("GEOVR_AI_API_KEY", "").strip()
    key_file = os.getenv("GEOVR_AI_API_KEY_FILE")
    if not key and key_file:
        try:
            key = Path(key_file).read_text(encoding="utf-8-sig").strip()
        except (OSError, UnicodeError):
            return None
    if not key:
        return None
    base = os.getenv("GEOVR_AI_BASE_URL", "").strip() or CHATECNU_BASE
    model = os.getenv("GEOVR_AI_MODEL", "").strip() or DEFAULT_MODEL
    return ModelConnection(SecretStr(key), base.rstrip("/"), model)


def effective_connection(connections, owner):
    return connections.get(owner) or environment_connection()


def connection_status(connections, owner):
    personal = connections.get(owner)
    active = effective_connection(connections, owner)
    return {
        "configured": active is not None,
        "key_saved": personal is not None,
        "source": "session" if personal else "server" if active else "none",
        "provider": "chatECNU" if active and active.base_url == CHATECNU_BASE else "server",
        "model": active.model if active else DEFAULT_MODEL,
        "base_url": CHATECNU_BASE,
    }


def personal_connection(data, previous=None):
    key = data.api_key.get_secret_value().strip() if data.api_key else ""
    if not key and previous:
        key = previous.api_key.get_secret_value()
    if not key:
        raise ConnectionFailure("请填写 chatECNU API Key。", 422)
    # Personal ChatECNU keys can only be sent to the official endpoint.
    return ModelConnection(SecretStr(key), CHATECNU_BASE, data.model)


def _read_json(request, opener=None):
    try:
        with (opener or urlopen)(request, timeout=25) as response:
            return json.loads(response.read(256000))
    except HTTPError as error:
        messages = {
            401: "API Key 无效或已过期，请重新获取令牌。",
            403: "当前令牌没有调用权限，请检查账号与模型权限。",
            404: "模型或接口不存在，请检查所选模型。",
            429: "调用频率或配额受限，请稍后重试或检查学校配额。",
            400: "模型未接受请求，请核对模型名称或更换模型。",
        }
        raise ConnectionFailure(
            messages.get(error.code, "模型服务暂不可用，请稍后重试。")
        ) from None
    except (TimeoutError, OSError, URLError):
        raise ConnectionFailure("连接模型服务超时或中断，请检查网络后重试。") from None
    except (ValueError, TypeError):
        raise ConnectionFailure("模型服务返回了无法识别的内容，请稍后重试。") from None


def chat_completion(connection, messages, opener=None):
    parsed = urlparse(connection.base_url)
    if parsed.scheme != "https" and not (
        parsed.scheme == "http" and parsed.hostname in {"localhost", "127.0.0.1", "::1"}
    ):
        raise ConnectionFailure("远程模型接口需要使用 HTTPS。")
    body = {"model": connection.model, "messages": messages, "stream": False}
    if connection.base_url == CHATECNU_BASE:
        # Use ChatECNU's documented fields, rather than assuming token-limit compatibility.
        body["thinking"] = {"type": "disabled"}
    else:
        body["max_completion_tokens"] = 1200
    request = Request(
        f"{connection.base_url}/chat/completions",
        data=json.dumps(body, ensure_ascii=False).encode(),
        method="POST",
        headers={
            "Authorization": f"Bearer {connection.api_key.get_secret_value()}",
            "Content-Type": "application/json",
        },
    )
    payload = _read_json(request, opener)
    try:
        text = payload["choices"][0]["message"]["content"]
        if not isinstance(text, str) or not text.strip():
            raise ValueError("empty response")
        return text.strip()[:6000]
    except (KeyError, IndexError, TypeError, ValueError):
        raise ConnectionFailure("模型未返回有效回答，请重试或更换模型。") from None


def available_models(connection):
    request = Request(
        f"{CHATECNU_BASE}/models",
        headers={"Authorization": f"Bearer {connection.api_key.get_secret_value()}"},
    )
    payload = _read_json(request)
    if not isinstance(payload, dict) or not isinstance(payload.get("data"), list):
        raise ConnectionFailure("模型列表格式无法识别，可直接填写模型名称。")
    models = [
        row["id"]
        for row in payload["data"]
        if isinstance(row, dict) and isinstance(row.get("id"), str) and 0 < len(row["id"]) <= 100
    ]
    if not models:
        raise ConnectionFailure("当前令牌未返回可用模型，请检查模型权限。")
    return list(dict.fromkeys(models))[:100]
