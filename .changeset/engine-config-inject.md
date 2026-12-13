---
'@ngx-formly/builder': minor
---

`BuilderEngineService` now gets its configuration and store with `inject()`, so its constructor no longer takes parameters. Subclasses must call `super()` without arguments and receive their configuration from `BUILDER_ENGINE_CONFIG`. The editor shell provides that token from `provideCore`, so setups that provide `CoreFormService` without `provideCore` must also provide `BUILDER_ENGINE_CONFIG`.
