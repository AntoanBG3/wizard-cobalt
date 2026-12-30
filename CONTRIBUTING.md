# Contributing to wizard-cobalt

wizard-cobalt is a separate project based on [cobalt](https://github.com/imputnet/cobalt) by [imput](https://github.com/imputnet). It is not affiliated with or endorsed by imput, so please don't report its problems to them. Bugs, questions and ideas about this project belong in [this repository's issues](https://github.com/AntoanBG3/wizard-cobalt/issues).

## What fits

This project only downloads media that is free and publicly accessible. These will not be merged:

- downloading paid or private content
- downloading content protected by DRM
- scraping unrelated information and exposing it outside of file metadata

If you are not sure whether a service or feature fits, open an issue before you write the code.

A fix that also applies to the original cobalt is worth offering [there](https://github.com/imputnet/cobalt) too. It has its own contributing guide.

## Pull requests

- Branch from `main` and open the pull request against `main`.
- Keep a pull request to one change, and rebase on `main` instead of merging it into your branch.
- Name branches `type/short-kebab-case`, such as `fix/tiktok-audio`.
- Write commit and pull request titles as `type(scope): summary`. Say what changes for the user, such as `fix: restore TikTok and OK audio and muted downloads`. The type is `feat`, `fix`, `perf`, `refactor`, `docs`, `test`, `build`, `ci`, `chore` or `revert`. Leave the scope out unless one component fits. Explain the reason in the body when it isn't obvious.
- Commits brought in from cobalt keep their original titles.
- Add or update an offline test when you change how the API behaves. Tests live in `api/test/` and `wizard/tests/`; [wizard/README.md](wizard/README.md#local-verification) shows how to run them.
- Every pull request runs the API, FFmpeg and browser tests. They have to pass before it is merged.

## License

Contributions are licensed under [AGPL-3.0](LICENSE), like the rest of the code. Keep existing copyright and attribution notices in place. When you bring in a commit from cobalt, use `git cherry-pick -x` so that its author and origin stay visible.
