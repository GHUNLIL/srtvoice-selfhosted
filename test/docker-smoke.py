"""Check a running installation using its public HTTP endpoints."""
import io
import json
import os
from pathlib import Path
import sys
import time
import uuid
import wave
import zipfile
from http.cookiejar import CookieJar
from urllib.error import HTTPError
from urllib.request import HTTPCookieProcessor, Request, build_opener

origin = os.getenv("PUBLIC_ORIGIN", "http://localhost:8787")
session = build_opener(HTTPCookieProcessor(CookieJar()))


def request(path, data=None, *, binary=False):
    payload = json.dumps(data).encode() if data is not None else None
    req = Request(origin + path, data=payload,
                  headers={"Origin": origin, "Content-Type": "application/json"})
    with session.open(req, timeout=60) as response:
        body = response.read()
        return body if binary else json.loads(body)


def wait_for(check, timeout):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        value = check()
        if value:
            return value
        time.sleep(2)
    raise RuntimeError("Timed out waiting for the service")


credentials = {"name": os.environ["ADMIN_USERNAME"],
               "password": Path(sys.argv[1]).read_text().strip()}
request("/api/login", credentials)
assert request("/api/me")["admin"]
assert request("/api/jobs")["concurrency"] == 3


engine_names = sys.argv[2:] or ["nemo"]


def catalog():
    engines = {e["id"]: e for e in request("/api/character-voices")["engines"]}
    return engines if all(name in engines for name in engine_names) else None


engines = wait_for(catalog, 600)
voices = {}
for name in engine_names:
    speaker = engines[name]["characters"][0]
    voices[name] = speaker["styles"][0]["id"]
body = {"filename": "テスト.srt",
        "srt": "1\n00:00:00,250 --> 00:00:03,000\nこんにちは。\n",
        "settings": {}}
ids = []
for i in range(max(5, len(engine_names))):
    name = engine_names[i % len(engine_names)]
    body["settings"] = {"engine": name, "style": voices[name]}
    body["clientId"] = str(uuid.uuid4())
    job = request("/api/jobs", body)["job"]
    ids.append(job["id"])
    assert request("/api/jobs", body)["job"]["id"] == job["id"]
request("/api/logout", {})
try:
    request("/api/jobs")
except HTTPError as error:
    assert error.code == 401
else:
    raise AssertionError("Anonymous session could see queued jobs")
request("/api/login", credentials)


def finished():
    jobs = [j for j in request("/api/jobs")["jobs"] if j["id"] in ids]
    assert len(jobs) == len(ids)
    assert sum(j["status"] == "running" for j in jobs) <= 3
    for job in jobs:
        if job["status"] in ("failed", "cancelled"):
            raise RuntimeError(job["error"] or job["status"])
    return all(j["status"] == "done" for j in jobs)


wait_for(finished, 720)
direct = request("/api/jobs/" + ids[0] + "/download", binary=True)
archive = request("/api/jobs/archive?ids=" + ",".join(ids), binary=True)
with zipfile.ZipFile(io.BytesIO(archive)) as bundle:
    assert bundle.testzip() is None
    assert len(set(bundle.namelist())) == len(ids)
    assert bundle.read(bundle.namelist()[0]) == direct
    for name in bundle.namelist():
        with wave.open(io.BytesIO(bundle.read(name))) as audio:
            assert audio.getnframes() == audio.getframerate() * 3
            assert audio.getnchannels() == 1 and audio.getsampwidth() == 2
            assert any(audio.readframes(audio.getnframes()))
print(f"{len(ids)} real WAVs ({', '.join(engine_names)}), timeline lengths, authenticated downloads and UTF-8 ZIP passed")
