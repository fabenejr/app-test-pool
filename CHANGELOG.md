# Changelog

## 0.1.0-alpha.1

- Type declarations for `defineAppProfile` and `withApp`.
- `funding` field pointing to GitHub Sponsors.
- The npm page now shows the npm install instructions and describes how the pool works without a Mermaid diagram.

## 0.1.0-alpha.0

First pre-release.

- node-tap plugin (`runwarm/plugin`) with `t.withApp()` and the `app-profile`, `app-workers` and `app-metrics` options.
- Bounded pool of application workers with `start`, `prepare`, `reset` and `stop` profile hooks.
- Workers are discarded after a failed preparation or reset, a crash or a disconnected client.
