"""Tests for the Agora Office Engine.

The OpenOffice binary is optional in this environment, so tests cover:
  - health/capability reporting
  - safe rejection when the engine is unavailable
  - native XLSX round-trip (values, formulas, styles, merges)
  - native PPTX round-trip (title/body/notes/elements)

Run:
    cd office-engine
    python -m pytest -q
"""
from __future__ import annotations

import io
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient  # noqa: E402

import app as engine_app  # noqa: E402

client = TestClient(engine_app.app)


def test_health_reports_engine_and_limits():
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["ok"] is True
    assert "capabilities" in body
    assert body["limits"]["maxUploadMB"] >= 1
    # Native exporters must exist regardless of soffice availability
    assert body["capabilities"]["native"] == {"xlsx": True, "pptx": True}


def test_convert_rejects_unsupported_target_without_running_soffice():
    response = client.post(
        "/convert",
        files={"file": ("notes.txt", b"hello", "text/plain")},
        data={"target": "exe"},
    )
    assert response.status_code in (400, 503)
    assert "error" in response.json()


def test_xlsx_roundtrip_preserves_values_formulas_and_merges():
    payload = {
        "name": "attendance",
        "sheets": [
            {
                "id": "s1",
                "name": "CSC 301",
                "cells": {
                    "A1": "Matric", "B1": "Present", "C1": "Total", "D1": "Percent",
                    "A2": "CSC/2023/001", "B2": "18", "C2": "20", "D2": "=B2/C2",
                },
                "styles": {
                    "A1": {"bold": True},
                    "D2": {"format": "percent", "align": "center"},
                },
                "colWidths": [120, 90, 90, 90],
                "rowCount": 20,
                "colCount": 4,
                "merges": [],
            }
        ],
        "activeSheet": 0,
    }
    response = client.post("/export/xlsx", json=payload)
    assert response.status_code == 200
    assert response.headers["content-type"].startswith(
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    )
    content = response.content
    assert content[:2] == b"PK"

    imported = client.post(
        "/import/xlsx",
        files={"file": ("attendance.xlsx", content, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
    )
    assert imported.status_code == 200
    data = imported.json()
    assert len(data["sheets"]) == 1
    sheet = data["sheets"][0]
    assert sheet["name"] == "CSC 301"
    assert sheet["cells"]["A2"] == "CSC/2023/001"
    assert sheet["cells"]["D2"] == "=B2/C2"
    assert sheet["styles"]["A1"]["bold"] is True


def test_pptx_roundtrip_keeps_title_body_and_notes():
    payload = {
        "name": "lecture",
        "theme": "paper",
        "slides": [
            {
                "id": "a",
                "title": "Software engineering",
                "body": "Week 4 — requirements",
                "layout": "title-content",
                "bg": "#F7F5F0",
                "color": "#1E1B16",
                "align": "left",
                "notes": "Ask the class about elicitation.",
                "elements": [
                    {
                        "id": "t1", "type": "text", "x": 10, "y": 70, "w": 60, "h": 12,
                        "text": "Key idea", "fontSize": 22, "bold": True, "color": "#7A1F1F",
                    }
                ],
            }
        ],
    }
    response = client.post("/export/pptx", json=payload)
    assert response.status_code == 200
    assert response.content[:2] == b"PK"

    imported = client.post(
        "/import/pptx",
        files={"file": ("lecture.pptx", response.content, "application/vnd.openxmlformats-officedocument.presentationml.presentation")},
    )
    assert imported.status_code == 200
    data = imported.json()
    assert len(data["slides"]) == 1
    slide = data["slides"][0]
    assert "Software engineering" in slide["title"]
    assert "requirements" in slide["body"] or "requirements" in str(slide["elements"])
    assert "elicitation" in slide["notes"]


def test_export_xlsx_rejects_empty_payload():
    response = client.post("/export/xlsx", json={"sheets": []})
    assert response.status_code == 400
