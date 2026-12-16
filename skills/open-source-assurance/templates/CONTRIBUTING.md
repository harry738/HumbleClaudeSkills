# Contributing

Thanks for helping. Issues and pull requests are welcome.

## Before you start

- For anything bigger than a small fix, open an issue first so we can agree on the approach.
- Read the [code of conduct](CODE_OF_CONDUCT.md){{ and [responsible use](RESPONSIBLE_USE.md)}}.
- Never commit secrets, real personal data or confidential files. Use synthetic test data.
- Report security issues privately; see [SECURITY.md](SECURITY.md).

## Development

```sh
{{install command}}
{{lint command}}
{{test command}}
```

CI runs the same checks on every pull request. They must pass before merge.

## Pull requests

- Keep each PR to one change and explain why it is needed.
- Add or update tests for behaviour changes.
- Update docs when user-facing behaviour changes.
- Discuss new dependencies, network calls or telemetry in an issue first.

## Licence of contributions

By submitting a contribution you agree that it is licensed under the project's licence ([{{SPDX-ID}}](LICENSE)) and that you have the right to submit it. {{If you use a DCO: sign off each commit with `git commit -s`. If you use a CLA: link it here.}}
