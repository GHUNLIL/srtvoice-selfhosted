"""Run the installed desktop backend with a clean user directory and do a real batch."""
import io
import json
import shutil
import subprocess
import sys
import tempfile
import time
import uuid
import wave
import zipfile
from http.cookiejar import CookieJar
from pathlib import Path
from urllib import error, request
from urllib.parse import urlsplit

app = Path(sys.argv[1]).resolve()
session = request.build_opener(request.HTTPCookieProcessor(CookieJar()))


def call(path, data=None, binary=False):
    body = json.dumps(data, ensure_ascii=False).encode() if data is not None else None
    req = request.Request(origin + path, data=body, headers={"Content-Type": "application/json", "Origin": origin})
    with session.open(req, timeout=60) as result:
        data = result.read()
        return data if binary else json.loads(data)


def start(directory):
    global origin, session
    gui = subprocess.Popen([app / "runtime/node.exe", app / "windows/app.mjs", "--stdio", "--data-dir", directory],
                           cwd=app, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, encoding="utf-8")
    address = json.loads(gui.stdout.readline())["url"]
    parsed = urlsplit(address)
    origin = parsed.scheme + "://" + parsed.netloc
    session = request.build_opener(request.HTTPCookieProcessor(CookieJar()))
    with session.open(address) as result:
        assert b"srtFiles" in result.read()
    return gui


def stop(gui):
    if gui.poll() is None:
        gui.stdin.write("quit\n")
        gui.stdin.flush()
        gui.wait(timeout=120)


def wait(check, seconds):
    until = time.monotonic() + seconds
    while time.monotonic() < until:
        value = check()
        if value:
            return value
        time.sleep(0.7)
    raise RuntimeError("Timed out")


with tempfile.TemporaryDirectory() as directory:
    gui = start(directory)
    try:
        entries = call("/api/engines")["engines"]
        assert all(e["status"] == "missing" for e in entries)
        assert not list(Path(directory).rglob("*.exe"))
        nemo = next(item for item in entries if item["id"] == "nemo")
        endpoint = origin + "/api/engines/nemo/import"
        headers = {"Origin":origin, "Content-Type":"application/octet-stream"}
        try:
            session.open(request.Request(endpoint, data=b"wrong package", headers=headers), timeout=5)
        except error.HTTPError as exc:
            assert exc.code in (400, 422), exc.code
        else:
            raise AssertionError("Incorrect engine package size was accepted")
        # Download outside the app, then import the original file as the offline UI does.
        with tempfile.TemporaryFile() as bundle:
            with request.urlopen(nemo["downloadUrl"], timeout=60) as upstream:
                shutil.copyfileobj(upstream, bundle)
            assert bundle.tell() == nemo["downloadBytes"]
            headers["Content-Length"] = str(bundle.tell())
            bundle.seek(0)
            with session.open(request.Request(endpoint, data=bundle, headers=headers), timeout=240) as response:
                assert response.status == 202

        def engine_ready():
            states = {e["id"]: e for e in call("/api/engines")["engines"]}
            if states["nemo"]["status"] == "error":
                raise RuntimeError(states["nemo"]["message"])
            return states["nemo"]["status"] == "running"

        wait(engine_ready, 480)
        voices = call("/api/character-voices")["engines"]
        style = next(e for e in voices if e["id"] == "nemo")["characters"][0]["styles"][0]["id"]
        ids = []
        for i in range(5):
            job = call("/api/jobs", {"clientId":str(uuid.uuid4()),"filename":"テスト.srt",
                       "srt":"1\n00:00:00,250 --> 00:00:03,000\nこんにちは。\n",
                       "settings":{"engine":"nemo","style":style}})["job"]
            ids.append(job["id"])

        def complete():
            result = call("/api/jobs")
            assert result["concurrency"] == 3
            assert len(result["jobs"]) == len(ids)
            for item in result["jobs"]:
                if item["status"] == "failed":
                    raise RuntimeError(item["error"])
            return all(item["status"] == "done" for item in result["jobs"])

        stop(gui)
        gui = start(directory)
        wait(complete, 240)
        direct = call("/api/jobs/" + ids[0] + "/download", binary=True)
        archive = call("/api/jobs/archive", binary=True)
        with zipfile.ZipFile(io.BytesIO(archive)) as z:
            assert len(set(z.namelist())) == len(ids) and z.testzip() is None
            assert z.read(z.namelist()[0]) == direct
        with wave.open(io.BytesIO(direct)) as audio:
            assert audio.getframerate() == 22050 and audio.getnframes() == 3 * 22050
            assert any(audio.readframes(audio.getnframes()))
        print("Installed desktop: offline engine import, 5 real WAVs, restart persistence, ZIP and exact timing passed")
    finally:
        stop(gui)
