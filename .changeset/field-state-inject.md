---
'@ngx-formly/builder': minor
---

`BuilderFieldStateService` now gets `BuilderEngineService` with `inject()`, so its constructor no longer takes an engine. Subclasses must call `super()` without arguments and provide their engine as `BuilderEngineService`.
