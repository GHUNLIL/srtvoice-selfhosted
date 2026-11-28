"""Small VOICEVOX-compatible HTTP adapter for the five Kokoro v1.0 Japanese voices."""
import io
import json
import os
import threading
import uuid
import wave
from pathlib import Path
from typing import Annotated

import numpy as np
import onnxruntime as ort
from fastapi import FastAPI, HTTPException, Query, Response
from misaki.cutlet import Cutlet
from pydantic import BaseModel, Field

VOICES = ("jm_kumo", "jf_alpha", "jf_gongitsune", "jf_nezumi", "jf_tebukuro")
SAMPLE_RATE = 24000
# 512 model positions include two padding tokens. Prefer natural phrase boundaries.
MAX_TOKENS = 510
models = Path(os.environ.get("KOKORO_MODEL_DIR", Path(__file__).with_name("models")))
vocabulary = json.loads((models / "tokenizer.json").read_text())["model"]["vocab"]
embeddings = [np.fromfile(models / f"{name}.bin", dtype="<f4").reshape(-1, 1, 256) for name in VOICES]
g2p = Cutlet()
options = ort.SessionOptions()
options.intra_op_num_threads = max(1, min(4, os.cpu_count() or 1))
options.inter_op_num_threads = 1
session = ort.InferenceSession(str(models / "model.onnx"), options, providers=["CPUExecutionProvider"])
inference_lock = threading.Lock()
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

Speaker = Annotated[int, Query(ge=0, lt=len(VOICES))]
Text = Annotated[str, Query(min_length=1, max_length=1000)]


class AudioQuery(BaseModel):
    text: str = Field(min_length=1, max_length=1000)
    speedScale: float = Field(default=1, ge=0.5, le=2)


@app.get("/speakers")
def speakers():
    return [{"name": voice, "speaker_uuid": str(uuid.uuid5(uuid.NAMESPACE_URL, "https://huggingface.co/hexgrad/Kokoro-82M/voices/" + voice)),
             "styles": [{"id": number, "name": "ノーマル", "type": "talk"}]} for number, voice in enumerate(VOICES)]


@app.post("/audio_query")
def audio_query(text: Text, speaker: Speaker):
    return AudioQuery(text=text)


def phoneme_chunks(text):
    phonemes, _ = g2p(text)
    remaining = "".join(symbol for symbol in phonemes if symbol in vocabulary).strip()
    if not remaining:
        raise HTTPException(422, "No pronounceable Japanese text")
    while remaining:
        limit = min(len(remaining), MAX_TOKENS)
        if limit < len(remaining):
            for marks in (".!?", ",;", " "):
                boundary = max(remaining.rfind(mark, 0, limit) for mark in marks)
                if boundary >= limit // 2:
                    limit = boundary + 1
                    break
        yield [vocabulary[symbol] for symbol in remaining[:limit]]
        remaining = remaining[limit:].lstrip()


@app.post("/synthesis")
def synthesis(speaker: Speaker, query: AudioQuery):
    pcm = io.BytesIO()
    with inference_lock, wave.open(pcm, "wb") as wav:
        wav.setparams((1, 2, SAMPLE_RATE, 0, "NONE", "not compressed"))
        for tokens in phoneme_chunks(query.text):
            styles = embeddings[speaker]
            inputs = {
                "input_ids": np.array([[0, *tokens, 0]], dtype=np.int64),
                "style": styles[min(len(tokens), len(styles) - 1)],
                "speed": np.array([query.speedScale], dtype=np.float32),
            }
            audio = session.run(None, inputs)[0]
            wav.writeframes(np.rint(np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes())
    return Response(pcm.getvalue(), media_type="audio/wav")
