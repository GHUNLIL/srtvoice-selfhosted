"""Build the x64 Kokoro runtime on Windows. Installation on the listener's PC is a ZIP extraction."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "deploy/kokoro"
CPYTHON = "https://www.python.org/ftp/python/3.12.10/python-3.12.10-embed-amd64.zip"
PYTHON_HASH = "4acbed6dd1c744b0376e3b1cf57ce906f9dc9e95e68824584c8099a63025a3c3"
ASSET = "Kokoro-Windows-x64.zip"


def sha256(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def build(output, tag, repository):
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as temp:
        work = Path(temp)
        install = work / "kokoro"
        runtime = install / "runtime"
        archive, _ = urllib.request.urlretrieve(CPYTHON, work / "python.zip")
        if sha256(Path(archive)) != PYTHON_HASH:
            raise ValueError("Python archive SHA-256 mismatch")
        with zipfile.ZipFile(archive) as bundle:
            bundle.extractall(runtime)
        # python._pth keeps system PYTHONPATH, site libraries and registry settings out.
        (runtime / "python312._pth").write_text("python312.zip\n.\n..\n../packages\n", encoding="ascii")
        packages = install / "packages"
        subprocess.run([sys.executable, "-m", "pip", "install", "--disable-pip-version-check",
                        "--no-compile", "--no-deps", "--require-hashes", "--target", str(packages),
                        "-r", str(ROOT / "windows/kokoro/requirements.lock")], check=True)
        shutil.rmtree(packages / "bin", ignore_errors=True)
        shutil.rmtree(packages / "Scripts", ignore_errors=True)
        shutil.copy2(SOURCE / "server.py", install)
        shutil.copytree(SOURCE / "licenses", install / "licenses")
        subprocess.run([sys.executable, str(SOURCE / "fetch_models.py"), str(install / "models")], check=True)
        # The native ONNX and dictionary extensions use the Visual C++ libraries.
        # Deploy the app-local x64 release CRT from the official redistributable directory.
        redist = Path(os.environ["SRTVOICE_MSVC_CRT"])
        for dll in redist.glob("*.dll"):
            shutil.copy2(dll, runtime)
        if not (runtime / "msvcp140.dll").is_file():
            raise FileNotFoundError("Missing app-local Visual C++ runtime")
        (install / "licenses/Visual-C-runtime.txt").write_text(
            "Microsoft Visual C++ Redistributable for Visual Studio 2022, x64.\n"
            "https://visualstudio.microsoft.com/license-terms/vs2022-cruntime/\n"
            "https://learn.microsoft.com/cpp/windows/redistributing-visual-cpp-files\n",
            encoding="utf-8")
        target = output / ASSET
        with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED, compresslevel=4) as bundle:
            for path in sorted(install.rglob("*")):
                if path.is_file():
                    bundle.write(path, path.relative_to(install))
        manifest = {"id": "kokoro", "name": "Kokoro", "version": "1.0.0", "port": 10202,
                    "downloadBytes": target.stat().st_size, "sha256": sha256(target),
                    "url": f"https://github.com/{repository}/releases/download/{tag}/{ASSET}",
                    "executable": "runtime/python.exe", "archive": "zip"}
        (output / "kokoro.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        print(json.dumps(manifest))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    parser.add_argument("--tag", required=True)
    parser.add_argument("--repo", required=True)
    args = parser.parse_args()
    build(args.output.resolve(), args.tag, args.repo)
