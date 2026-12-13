# Agora mobile (planned)

This folder is the placeholder for the Flutter student/lecturer app. It
currently contains only `lib/`; there is no `pubspec.yaml` yet. The structure
below is the target, mirroring the module and adapter contract used by the
portal and the API so features can move between clients without renaming.

## Target layout

```
mobile/
├─ pubspec.yaml
└─ lib/
   ├─ main.dart
   ├─ app.dart                     shell: router + module registration
   ├─ core/
   │  ├─ gateway/
   │  │  ├─ types.dart             FeatureModule, GatewayAdapter
   │  │  ├─ module_registry.dart   register / list / routes / capabilities
   │  │  ├─ adapter_gateway.dart   highest-priority adapter wins
   │  │  └─ defaults.dart          default api/storage/session adapters
   │  ├─ api/
   │  │  ├─ client.dart            bearer token, refresh, error mapping
   │  │  └─ endpoints.dart         /api/v1 paths
   │  └─ theme/
   └─ features/
      ├─ auth/                     student/lecturer portals, session
      ├─ attendance/               check-in, QR/link join, history
      ├─ academics/                courses, roster, documents
      ├─ messaging/                threads
      ├─ notifications/            inbox + digest
      ├─ office/                   open Office files in a web view
      └─ ai/                       study companion
```

Each `features/<id>/` owns:

```
feature.dart        manifest: id, name, status, routes, provides, requires
presentation/       screens and widgets
data/               repository interfaces + implementations
domain/             models and rules
```

## Module contract (Dart)

```dart
class FeatureModule {
  const FeatureModule({
    required this.id,
    required this.name,
    required this.description,
    this.status = ModuleStatus.active,
    this.routes = const [],
    this.provides = const [],
    this.requires = const [],
  });

  final String id;
  final String name;
  final String description;
  final ModuleStatus status;      // active | beta | planned
  final List<RouteBase> routes;
  final List<String> provides;     // e.g. 'attendance.sessions'
  final List<String> requires;     // e.g. 'api', 'storage', 'session'
}
```

`main.dart` registers features in one place, exactly like
`frontend/office/src/modules/index.ts` and `backend/api/app/modules/__init__.py`.
Planned features register with `ModuleStatus.planned` and contribute no routes.
A build can restrict features with `--dart-define=AGORA_MODULES=attendance,auth`.

## Adapters

| Kind | Default | Responsibility |
|---|---|---|
| `api` | FastAPI | base URL, bearer token, refresh |
| `storage` | secure/local | token and cache persistence |
| `session` | JWT | current user, portal, role, expiry |
| `files` | HTTP | download/upload course and office files |
| `office` | web view | open `/api/v1/office/...` documents |
| `ai` | API | study companion requests |
| `realtime` | polling/WebSocket | attendance presence, messages |

Features never construct HTTP clients or read secure storage directly; they
resolve the adapter they declared in `requires`. A test build can swap any
adapter for a fake without touching a feature.

## API surface used first

```
POST /api/v1/auth/student/login
POST /api/v1/auth/lecturer/login
POST /api/v1/auth/refresh
GET  /api/v1/auth/me
GET  /api/v1/office/files
GET  /api/v1/office/engine
```

Attendance, academics, messaging and notifications endpoints are registered as
planned manifests in the backend and will appear at their documented prefixes
when implemented.

## Getting started

When implementation begins:

```powershell
cd mobile
flutter create . --project-name agora_mobile --platforms android,ios,windows
```

Then add `go_router`, `flutter_secure_storage` and `http` (or `dio`) to
`pubspec.yaml`, and create `core/gateway` before the first feature. The first
feature should be `auth`, because every other module depends on `session`.

## Rules

1. The shell imports only manifests and `core/`; never another feature's
   internals.
2. Cross-feature actions go through a capability (`provides` / `requires`) or
   an adapter, not a direct import.
3. Every screen must work for student and lecturer roles unless the manifest
   explicitly restricts the role.
4. Global-first defaults: locale-aware dates and numbers, configurable currency
   and grading, no hard-coded country or institution.
