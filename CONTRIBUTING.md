# Contributing

Thanks for taking the time to improve the A2UI Support Desk. This is a small reference project, so focused contributions are especially valuable.

## Ways to contribute

- **Bug reports** — include reproduction steps, expected vs. actual behavior, and browser/Node versions.
- **Code** — UI fixes, protocol handling, error states, performance.
- **Tests** — unit tests for stream parsing and phase transitions, or an end-to-end happy path with a mocked agent.
- **Documentation** — setup clarifications, architecture notes, screenshots, protocol examples.
- **Accessibility** — keyboard navigation, screen-reader behavior, contrast, focus management.
- **Reviews** — thoughtful review of open pull requests.

## Before you start

- Search existing issues and pull requests to avoid duplicate work.
- For anything larger than a small fix, open an issue first so the approach can be agreed on.
- Read the [Scope](README.md#scope) section: this repository is reference infrastructure. Production concerns — auth, persistence, deployment — are documented as out of scope and should be discussed before being implemented.
- Never include API keys, `.env` files, or captured personal data in an issue or pull request.

## Setup

Two independent installs; there is no workspace tooling.

```bash
# Agent — http://localhost:8080
cd agents
npm install
printf 'DEEPSEEK_API_KEY=<your-key>\n' > .env
npm run dev

# Frontend — http://localhost:3000
cd frontend
npm install
npm run dev
```

The frontend proxies `/api/supportAgent` to `AGENT_URL` (default `http://localhost:8080`). See the [README](README.md) for protocol details and optional snapshot support.

## Development workflow

1. Fork the repository and create a topic branch.
2. Keep each pull request focused on one change.
3. Make the change, then run the checks below.
4. Update documentation when behavior, setup, or architecture changes.
5. Open a pull request describing **what**, **why**, and **how you verified it**.

Commit messages do not have a required format. Conventional Commits (`fix:`, `docs:`, `test:`) are welcome but optional.

## Quality bar

Frontend changes must pass:

```bash
cd frontend
npm run lint
npm run build
```

The agent has no build step (`tsx` runs it directly). For agent changes, start it and verify a full turn still works.

Manually verify the parts your change affects:

- [ ] Fresh load shows the skeleton, then the generated form
- [ ] Filling the form and submitting renders the ticket confirmation
- [ ] "New request" starts a clean conversation
- [ ] Stopping the agent shows the offline alert, and "Try again" recovers
- [ ] Layout works at a mobile width and with keyboard-only navigation
- [ ] No secrets, `.env` files, `node_modules`, or `.next` output are committed

There is currently no automated test suite. Contributions that add one are among the most valuable changes you can make.

## Documentation changes

- Keep the README's protocol examples consistent with actual traffic; they are abridged, not invented.
- If you change setup, ports, environment variables, or scope, update the README, `frontend/README.md`, and any tables that reference them.
- If behavior moves from "left to you" into "handled here" in the [Scope](README.md#scope), update both lists.

## Review and merge

- Reviews are best-effort; there is no response-time guarantee.
- A change is merged when it is focused, verified, documented where needed, and does not regress the manual checklist.
- Maintainers may ask for a change to be split or reduced in scope.
- Do not force-push over review feedback in a way that erases the discussion.

## Security

Do not open a public issue for a vulnerability. Use the repository's **Security → Report a vulnerability** flow (private advisory) so it can be assessed before disclosure. The same applies to leaked credentials.

## License

This project is licensed under the [MIT License](LICENSE). By submitting a pull request, you agree that your contribution is licensed under the same terms.
