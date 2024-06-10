# Contributing

Start with a focused issue describing the invariant or user need. Keep changes small and include a regression test for changed behavior. Do not add badges, benchmarks or provider guarantees without reproducible evidence.

```sh
npm ci
npm run typecheck
npm test
npm run build
```

Preserve the same-origin subpath deployment, keyboard access and small-screen layout. For database changes, verify the PostgreSQL adapter as well as the portable preview where applicable. Never commit tokens, real personal data or `.env` credentials. Security reports should follow [SECURITY.md](SECURITY.md).

The project has no repository-wide open-source license grant yet; public source visibility alone should not be interpreted as one. Discuss licensing with the repository owner before redistribution.
