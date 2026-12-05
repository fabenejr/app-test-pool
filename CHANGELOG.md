# Changelog

## Unreleased

- `app-timeout` option for the profile hook timeout, still 30 seconds by default.
- A worker retired after a failed preparation or reset, or a disconnected client, now runs its `stop` hook before it is killed, unless it timed out.
- The case name passed by `t.withApp()` is now the full name of `t`, including the test file and parent tests.
- Application workers no longer inherit the pool's socket address and token.
- Shutdown stops every worker even when one `stop` hook fails, and reports all failures.
- The control message size limit applies to each message.
- The README explains how to use a TypeScript profile.

## 0.1.0-alpha.1

- Type declarations for `defineAppProfile` and `withApp`.
- `funding` field pointing to GitHub Sponsors.
- The npm page now shows the npm install instructions and describes how the pool works without a Mermaid diagram.

## 0.1.0-alpha.0

First pre-release.

- node-tap plugin (`runwarm/plugin`) with `t.withApp()` and the `app-profile`, `app-workers` and `app-metrics` options.
- Bounded pool of application workers with `start`, `prepare`, `reset` and `stop` profile hooks.
- Workers are discarded after a failed preparation or reset, a crash or a disconnected client.
