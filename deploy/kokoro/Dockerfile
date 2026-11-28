FROM python:3.12-slim-bookworm AS dependencies
WORKDIR /build
# PyPI provides the Linux arm64 mojimoji extension as Cython source.
RUN apt-get update && apt-get install -y --no-install-recommends g++ && rm -rf /var/lib/apt/lists/*
COPY requirements-linux.lock ./
RUN python -m venv /opt/kokoro-env && \
    /opt/kokoro-env/bin/pip install --no-deps --require-hashes --no-cache-dir -r requirements-linux.lock && \
    /opt/kokoro-env/bin/pip check

FROM python:3.12-slim-bookworm
WORKDIR /app
ENV PATH=/opt/kokoro-env/bin:$PATH PYTHONDONTWRITEBYTECODE=1
COPY --from=dependencies /opt/kokoro-env /opt/kokoro-env
COPY fetch_models.py server.py ./
COPY licenses/ ./licenses/
RUN python fetch_models.py models && python -c "from server import speakers; assert len(speakers()) == 5"
USER 65534:65534
EXPOSE 10202
CMD ["python", "-m", "uvicorn", "server:app", "--host", "0.0.0.0", "--port", "10202", "--no-access-log"]
