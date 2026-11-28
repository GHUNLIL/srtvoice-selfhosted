"""Install the reviewed, pinned AIVMX model files from their official publisher."""
import argparse
import concurrent.futures
import hashlib
import json
import os
import shutil
import tempfile
import time
import urllib.request
from pathlib import Path


def digest(path):
    with path.open("rb") as stream:
        result = hashlib.sha256()
        for chunk in iter(lambda: stream.read(2**20), b""):
            result.update(chunk)
        return result.hexdigest()


def valid(path, model):
    return path.is_file() and path.stat().st_size == model["bytes"] and digest(path) == model["sha256"]


def install(model, directory):
    target = directory / (model["uuid"] + ".aivmx")
    if valid(target, model):
        return model["name"]
    endpoint = "https://api.aivis-project.com/v1/aivm-models/" + model["uuid"] + "/download?model_type=AIVMX"
    for attempt in range(3):
        with tempfile.NamedTemporaryFile(dir=directory, suffix=".part", delete=False) as stream:
            partial = Path(stream.name)
        try:
            with urllib.request.urlopen(endpoint, timeout=90) as response, partial.open("wb") as stream:
                shutil.copyfileobj(response, stream, 2**20)
            if not valid(partial, model):
                raise ValueError(model["name"] + " 与已核对版本的校验值不符，请复核发布方更新。")
            partial.chmod(0o644)
            os.replace(partial, target)
            return model["name"]
        except OSError:
            if attempt == 2:
                raise
            time.sleep(2**attempt)
        finally:
            partial.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--workers", type=int, default=3, choices=range(1, 9))
    args = parser.parse_args()
    args.directory.mkdir(parents=True, exist_ok=True)
    models = json.loads(Path(__file__).with_name("aivis-models.json").read_text())
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        jobs = [pool.submit(install, model, args.directory) for model in models]
        for job in concurrent.futures.as_completed(jobs):
            print(job.result(), flush=True)
