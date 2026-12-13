"""Gateway contract tests.

These do not touch the database: they assert that modules register under the
paths the clients expect and that every capability has an adapter.
"""
from app.core.config import ENV_FILE, settings
from app.core.gateway import adapter_gateway, module_gateway


def test_env_file_is_api_env():
    assert ENV_FILE.name == ".env"
    assert ENV_FILE.parent.name == "api"
    assert ENV_FILE.parent.parent.name == "backend"
    assert settings.app_name == "Agora API"


def test_active_modules_are_mounted_once():
    import app.main as main

    paths = main.app.openapi()["paths"]

    assert "/api/v1/auth/lecturer/login" in paths
    assert "/api/v1/auth/student/login" in paths
    assert "/api/v1/auth/admin/login" in paths
    assert "/api/v1/office/files" in paths
    assert "/api/v1/office/engine" in paths
    # No duplicated prefixes such as /api/v1/auth/auth or /api/v1/office/v1/office.
    assert not [path for path in paths if path.startswith("/api/v1/auth/auth")]
    assert not [path for path in paths if path.startswith("/api/v1/office/v1")]


def test_planned_modules_register_but_do_not_mount():
    registered = {module.id for module in module_gateway.list()}
    active = {module.id for module in module_gateway.active()}

    assert {"academics", "admin", "attendance", "messaging", "notifications", "ai"} <= registered
    assert active == {"auth", "office"}

    import app.main as main

    paths = main.app.openapi()["paths"]
    assert not [path for path in paths if path.startswith("/api/v1/attendance")]
    assert not [path for path in paths if path.startswith("/api/v1/ai")]


def test_every_capability_has_an_adapter():
    kinds = {adapter.kind for adapter in adapter_gateway.list()}
    required = {
        kind
        for module in module_gateway.active()
        for kind in module.requires
    }

    assert required <= kinds
    assert {"database", "ai", "office-engine", "storage"} <= kinds


def test_office_engine_adapter_is_swappable():
    adapter = adapter_gateway.require("office-engine")
    assert adapter.url.startswith("http")
    assert adapter.timeout_seconds > 0
