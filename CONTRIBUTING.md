# Contributing

Forge is new, so bug reports help as much as code.

## Report a problem

- [Open an issue](https://github.com/imhalawa/forge/issues/new/choose) and pick a template.
- Include your OS, Bun version and the affected plugin.
- Remove anything private first: ticket keys, repository names, URLs, code.
- Report security problems privately. See [SECURITY.md](SECURITY.md).

## Change the code

1. Fork the repository and create a branch from `main`.
2. Write a failing test first, then the change that makes it pass.
3. Run every check (types, style, layout and tests):
   ```bash
   bun run check
   ```
4. Open a pull request against `main` and fill in the template.

## Guidelines

- One change per pull request.
- No new dependencies unless there is no other way. Everything is TypeScript on Bun.
- Use made-up example data: `acme/*` repositories, `PROJ-123` tickets and plain first names.

## Conduct

Everyone here follows the [Code of Conduct](CODE_OF_CONDUCT.md).
