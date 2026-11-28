"""Build reviewed metadata from the actual official VVMs installed on this server."""
import hashlib
import json
from pathlib import Path
import sys
import zipfile

# voicevox_core 0.17.1 uses read_dir() then merge_metas() keeps only the first
# version for a UUID. The singing and streaming talk VVMs contain different
# versions for common speakers. Reproduce the reviewed installation's merge order.
checksums, model_dir, output = map(Path, sys.argv[1:])
versions = {}
files = set()
for line in checksums.read_text().splitlines():
    expected, basename = line.split()
    model = model_dir / basename
    with model.open("rb") as raw:
        if hashlib.file_digest(raw, "sha256").hexdigest() != expected:
            raise ValueError(f"Unreviewed VOICEVOX model: {basename}")
    files.add(basename)
    with zipfile.ZipFile(model) as archive:
        for speaker in json.loads(archive.read("metas.json")):
            entry = versions.setdefault(speaker["speaker_uuid"], {
                "name": speaker["name"], "version": speaker["version"], "styles": {}
            })
            for style in speaker["styles"]:
                kind = style.get("type", "talk")
                if kind in ("talk", "streaming_talk"):
                    entry["styles"][style["id"]] = [style["name"], kind]
if files != {f.name for f in model_dir.glob("*.vvm")}:
    raise ValueError("Unexpected VOICEVOX model set")
staged = output.with_suffix(".tmp")
staged.write_text(json.dumps(versions, ensure_ascii=False), encoding="utf-8")
staged.replace(output)
