# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.3.0] - 2026-12-05

### Changed

- Declared for the United States and Canada only (`countries: ["US", "CA"]`):
  the Gladys catalog of an instance located elsewhere no longer lists it in its
  browse views (the search still finds it). Requires Gladys 5.3.0 or later.

## [1.2.0] - 2026-12-03

## [1.1.0] - 2026-12-03

### Added

- First version of the Emerson Sensi integration, created from the Gladys JavaScript template.
- Sensi thermostats through the Sensi cloud (refresh token + real-time Socket.IO channel): temperature, humidity and a writable target temperature.
- Scene triggers `mode_changed` and `thermostat_offline`, scene actions `set_mode`, `set_fan_mode` and `set_setpoint`, and the `thermostats` dashboard widget.
- Descriptions, texts and documentation in English, French, German and Spanish, and a cover image.
- Checked the SDK: `@gladysassistant/integration-sdk` is already at its latest version (0.16.1).

### Removed

- The template's demo devices, weather provider, demo scene entries and widget.

[Unreleased]: https://github.com/gboulvin/gladys-emerson-sensi/compare/v1.3.0...HEAD
[1.3.0]: https://github.com/gboulvin/gladys-emerson-sensi/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/gboulvin/gladys-emerson-sensi/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/gboulvin/gladys-emerson-sensi/releases/tag/v1.1.0
