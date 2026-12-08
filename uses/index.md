# Uses

Source: https://cengizhandemiir.github.io/uses/

What I work with day to day. Nothing here is sponsored.

## Editing and the shell

- **Editor**: PyCharm, and its diff view for reading every change before it is committed
- **Shell**: zsh on macOS
- **Git**: One worktree per ticket, so two branches never share a checkout

## Before a push

- **Tests**: pytest with testcontainers, and a small pytest plugin that points them at a local `mongod` and `redis-server` when Docker is not running
- **Checks**: `mypy --strict`, import-linter, `ruff check` and `ruff format`, the same set the CI runs

## Looking at production

- **APIs**: curl and the Postman CLI, with a copy-ready request in every pull request
- **Logs**: CloudWatch Logs Insights, for checking the night after a deploy
- **Browsers**: Playwright for screenshots and checks, and a real browser whenever curl and the browser might disagree ([they can](https://cengizhandemiir.github.io/notes/curl-sec-fetch/))

How this site is made is on the [colophon](https://cengizhandemiir.github.io/colophon/).
