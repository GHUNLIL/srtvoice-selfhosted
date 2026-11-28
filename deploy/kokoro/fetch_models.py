"""Install the pinned CPU model and five Japanese voice embeddings."""
import argparse
import hashlib
import shutil
import tempfile
from pathlib import Path
from urllib.request import urlopen

REVISION = "1939ad2a8e416c0acfeecc08a694d14ef25f2231"
ORIGIN = f"https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/{REVISION}"
ASSETS = {
    "onnx/model.onnx": "8fbea51ea711f2af382e88c833d9e288c6dc82ce5e98421ea61c058ce21a34cb",
    "tokenizer.json": "77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34",
    "voices/jm_kumo.bin": "09e959d239724c734d65661f06f14cdabcddfd476bfaaad905a937099ae9e64f",
    "voices/jf_alpha.bin": "56b479360aad9f367aeb8cef908f9201cf48b4555e488c5f4590c9dfcd978bb6",
    "voices/jf_gongitsune.bin": "0f1181f3772d27b7c12aaf4bcd71e31b186c4146e330d074a3dc64ee392af396",
    "voices/jf_nezumi.bin": "13cb71eebb0b48739d444558322aa35a8c9a489b80e1e631f14d2e6aea93026b",
    "voices/jf_tebukuro.bin": "29c6c0561b4288d59639677bebe7533c919743d5ea68d0d2ae992644beea6696",
}


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def install(directory):
    directory.mkdir(exist_ok=True, parents=True)
    for remote, expected in ASSETS.items():
        target = directory / Path(remote).name
        if target.exists() and digest(target) == expected:
            continue
        with tempfile.NamedTemporaryFile(dir=directory, delete=False) as stream:
            staged = Path(stream.name)
        try:
            with urlopen(f"{ORIGIN}/{remote}?download=true", timeout=120) as response, staged.open("wb") as stream:
                shutil.copyfileobj(response, stream, 1024 * 1024)
            if digest(staged) != expected:
                raise ValueError(f"SHA-256 mismatch downloading {remote}")
            staged.chmod(0o644)
            staged.replace(target)
        finally:
            staged.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    install(parser.parse_args().directory)
