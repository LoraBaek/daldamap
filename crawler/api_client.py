"""식약처 식품영양성분DB API 요청 한 번을 책임지는 모듈.

- 요청 간격 최소 0.6초
- 재시도: 네트워크 오류, HTTP 5xx, 코드 01/04/05/23 (2초, 4초, 8초 대기, 최대 3번)
- 즉시 중단: 코드 10/12/20/22/29/30/31, 그 밖의 오류
- 실행 한 번의 요청 수 상한 300번 (재시도 포함)
- 오류 메시지에는 코드와 메시지만 담는다. 요청 주소와 인증키는 담지 않는다.
"""
import json
import os
import re
import time
from pathlib import Path
from urllib.parse import unquote

import requests

API_URL = "https://apis.data.go.kr/1471000/FoodNtrCpntDbInfo03/getFoodNtrCpntDbInq03"
KEY_NAME = "DATA_GO_KR_SERVICE_KEY"
PROJECT_ROOT = Path(__file__).resolve().parent.parent
TIMEOUT_SECONDS = 15

MIN_INTERVAL_SECONDS = 0.6
RETRY_WAITS = [2, 4, 8]
RETRY_CODES = {"01", "04", "05", "23"}
STOP_CODES = {"10", "12", "20", "22", "29", "30", "31"}
MAX_REQUESTS = 300

_last_request_at = None
_request_count = 0
_retry_count = 0


class ApiError(Exception):
    """API 호출이 실패한 이유. 코드와 메시지만 담고, 주소와 키는 담지 않는다."""

    def __init__(self, code, message, retryable=False):
        self.code = code
        self.message = message
        self.retryable = retryable
        super().__init__(f"코드 {code}: {message}")


def get_stats():
    """이번 실행에서 보낸 요청 수와 재시도 수."""
    return {"requests": _request_count, "retries": _retry_count}


def _read_env_file(path):
    values = {}
    if not path.exists():
        return values
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        name, value = line.split("=", 1)
        name = name.strip()
        if name.startswith("export "):
            name = name[len("export "):].strip()
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        values[name] = value
    return values


def load_service_key():
    key = os.environ.get(KEY_NAME)
    if not key:
        key = _read_env_file(PROJECT_ROOT / ".env").get(KEY_NAME)
    if not key:
        raise ApiError("KEY", f"{KEY_NAME} 값이 환경변수와 .env 어디에도 없습니다.")
    if "%" in key:
        key = unquote(key)  # %2B 같은 인코딩을 한 번만 푼다
    return key


def _xml_tag(text, tag):
    m = re.search(rf"<{tag}>(.*?)</{tag}>", text, re.S)
    return m.group(1).strip() if m else None


def _code_error(code, message):
    code = (code or "").strip() or "알 수 없음"
    message = message or "메시지 없음"
    if code in RETRY_CODES:
        return ApiError(code, message, retryable=True)
    return ApiError(code, message, retryable=False)  # STOP_CODES와 그 밖의 코드는 중단


def _wait_interval():
    global _last_request_at
    if _last_request_at is not None:
        gap = time.monotonic() - _last_request_at
        if gap < MIN_INTERVAL_SECONDS:
            time.sleep(MIN_INTERVAL_SECONDS - gap)
    _last_request_at = time.monotonic()


def _request_once(params):
    """HTTP 요청 한 번. 성공하면 (원문 텍스트, 전체 건수, items)."""
    global _request_count
    if _request_count >= MAX_REQUESTS:
        raise ApiError("LIMIT", f"실행 한 번의 요청 수 상한 {MAX_REQUESTS}번에 도달했습니다.")

    query = {"type": "json", **params, "serviceKey": load_service_key()}
    _wait_interval()
    _request_count += 1
    try:
        r = requests.get(API_URL, params=query, timeout=TIMEOUT_SECONDS)
    except requests.RequestException as e:
        # 예외 원문에는 키가 든 주소가 들어갈 수 있으므로 종류만 남긴다.
        raise ApiError("NETWORK", f"네트워크 오류 ({type(e).__name__})", retryable=True) from None

    # 원문을 UTF-8로 직접 풀어 글자가 바뀌지 않게 한다.
    try:
        text = r.content.decode("utf-8")
    except UnicodeDecodeError:
        raise ApiError(f"HTTP{r.status_code}", "UTF-8로 읽을 수 없는 응답입니다.",
                       retryable=r.status_code >= 500) from None

    try:
        data = json.loads(text)
    except ValueError:
        data = None

    # 게이트웨이 오류 (JSON 또는 XML)
    if isinstance(data, dict) and "OpenAPI_ServiceResponse" in data:
        h = data["OpenAPI_ServiceResponse"].get("cmmMsgHeader", {}) or {}
        raise _code_error(h.get("returnReasonCode"), h.get("returnAuthMsg") or h.get("errMsg"))
    if data is None and "OpenAPI_ServiceResponse" in text:
        raise _code_error(_xml_tag(text, "returnReasonCode"),
                          _xml_tag(text, "returnAuthMsg") or _xml_tag(text, "errMsg"))

    if r.status_code >= 500:
        raise ApiError(f"HTTP{r.status_code}", "서버 오류", retryable=True)
    if r.status_code != 200:
        raise ApiError(f"HTTP{r.status_code}", "요청 오류")
    if not isinstance(data, dict):
        raise ApiError("FORMAT", "JSON이 아닌 응답입니다.")

    header = data.get("header") or {}
    if header.get("resultCode") != "00":
        raise _code_error(header.get("resultCode"), header.get("resultMsg"))

    body = data.get("body") or {}
    try:
        total = int(body.get("totalCount", 0))
    except (TypeError, ValueError):
        raise ApiError("FORMAT", "totalCount를 숫자로 읽을 수 없습니다.") from None

    items = body.get("items") or []
    if isinstance(items, dict):  # {"item": [...]} 형태 대비
        items = items.get("item") or []
    if isinstance(items, dict):  # 결과가 1건이라 dict로 온 경우 대비
        items = [items]
    if not isinstance(items, list):
        raise ApiError("FORMAT", "items 형식을 알 수 없습니다.")

    return text, total, items


def fetch_page(params):
    """페이지 하나. (원문 텍스트, 전체 건수, items 목록)을 돌려준다. 필요하면 재시도한다."""
    global _retry_count
    attempt = 0
    while True:
        try:
            return _request_once(params)
        except ApiError as e:
            if not e.retryable or attempt >= len(RETRY_WAITS):
                raise
            wait = RETRY_WAITS[attempt]
            attempt += 1
            _retry_count += 1
            print(f"  재시도 {attempt}/{len(RETRY_WAITS)} ({wait}초 후): {e}")
            time.sleep(wait)