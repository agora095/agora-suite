"""Keep the Alembic baseline and SQLAlchemy metadata in agreement."""
from __future__ import annotations

import importlib.util
import re
from pathlib import Path

from app import models as _models  # noqa: F401 - registers all tables
from app.core.database import Base

BASELINE = (
    Path(__file__).resolve().parents[1] / "alembic" / "versions" / "0001_initial_schema.py"
)


def _load_baseline():
    spec = importlib.util.spec_from_file_location("agora_baseline", BASELINE)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_baseline_creates_every_model_table() -> None:
    sql = BASELINE.read_text(encoding="utf-8")
    created = set(re.findall(r"CREATE TABLE (\w+)", sql))
    assert set(Base.metadata.tables) <= created


def test_baseline_contains_the_office_workspace_contract() -> None:
    sql = BASELINE.read_text(encoding="utf-8")
    assert "client_id" in sql
    assert "kind                 TEXT" in sql
    assert "deleted_at           TIMESTAMPTZ" in sql
    assert "account_type" in sql


def test_baseline_check_constraints_and_extensions_are_present() -> None:
    sql = BASELINE.read_text(encoding="utf-8")
    for extension in ("pgcrypto", "vector", "pg_trgm"):
        assert f"CREATE EXTENSION IF NOT EXISTS {extension}" in sql
    assert "SET search_path" not in sql  # schema qualification is explicit


def test_ddl_splitter_keeps_dollar_quoted_function_intact() -> None:
    module = _load_baseline()
    statements = module._split_statements(module.INITIAL_SCHEMA)
    assert all(statement.strip() for statement in statements)
    function = next(
        statement for statement in statements if "CREATE OR REPLACE FUNCTION" in statement
    )
    assert "END;" in function
    assert function.rstrip().endswith("$$ LANGUAGE plpgsql")
