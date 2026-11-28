"""Extract and synthesize with only the runtime in the release ZIP on PATH."""
import io
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import time
from urllib.error import URLError
from urllib.request import Request, urlopen
import wave
import zipfile

archive = Path(sys.argv[1]).resolve()
with tempfile.TemporaryDirectory() as temp:
    install = Path(temp) / "Kokoro portable"
    with zipfile.ZipFile(archive) as bundle:
        bundle.extractall(install)
    runtime = install / "runtime"
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = str(sock.getsockname()[1])
    env = {**os.environ, "PATH": str(runtime) + os.pathsep + str(Path(os.environ["SystemRoot"]) / "System32"),
           "PYTHONNOUSERSITE": "1"}
    env.pop("PYTHONHOME", None)
    env.pop("PYTHONPATH", None)
    command = [runtime / "python.exe", "-X", "utf8", "-m", "uvicorn", "server:app",
               "--host", "127.0.0.1", "--port", port, "--no-access-log"]
    proc = subprocess.Popen(command, cwd=install, env=env)
    endpoint = "http://127.0.0.1:" + port
    try:
        for _ in range(240):
            if proc.poll() is not None:
                raise RuntimeError(f"Packaged Kokoro exited with code {proc.returncode}")
            try:
                with urlopen(endpoint + "/speakers", timeout=2) as response:
                    speakers = json.load(response)
                break
            except URLError:
                time.sleep(0.5)
        else:
            raise TimeoutError("Engine failed to load")
        assert [s["styles"][0]["id"] for s in speakers] == list(range(5))
        for speaker in (0, 4):
            from urllib.parse import urlencode
            params = urlencode({"text": "こんにちは。", "speaker": speaker})
            with urlopen(Request(endpoint + "/audio_query?" + params, data=b""), timeout=60) as response:
                query = response.read()
            req = Request(endpoint + "/synthesis?speaker=" + str(speaker), data=query,
                          headers={"Content-Type": "application/json"})
            with urlopen(req, timeout=150) as response, wave.open(io.BytesIO(response.read())) as audio:
                assert audio.getnchannels() == 1 and audio.getsampwidth() == 2 and audio.getframerate() == 24000
                frames = audio.getnframes()
                assert frames >= 4000 and any(audio.readframes(frames))
                print(f"Voice {speaker} synthesized {frames} frames at 24 kHz")
    finally:
        proc.terminate()
        proc.wait(20)
