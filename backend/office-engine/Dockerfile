# Agora Office Engine
#
# LibreOffice is used in the container because Debian no longer packages
# Apache OpenOffice. Point SOFFICE_BIN at an Apache OpenOffice binary to use
# AOO instead. Invoking the binary does not make Agora a derivative work;
# if you redistribute the image, keep LibreOffice's MPL notices.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    MAX_UPLOAD_MB=25 \
    CONVERT_TIMEOUT=90 \
    SOFFICE_BIN=/usr/bin/soffice

RUN apt-get update && apt-get install -y --no-install-recommends \
        libreoffice-writer libreoffice-calc libreoffice-impress \
        fonts-dejavu-core fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY app.py ./

RUN useradd --create-home --uid 10001 agora \
    && mkdir -p /tmp/agora-office-jobs && chown -R agora:agora /tmp/agora-office-jobs
USER agora

EXPOSE 8100
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8100/health', timeout=3)"

CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8100"]
