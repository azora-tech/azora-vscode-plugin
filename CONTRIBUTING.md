# Contributing to the Azora VS Code Extension

Thank you for your interest in contributing to the Azora VS Code extension. This document outlines the rules and expectations for all contributors. These rules are **strictly enforced**, pull requests that violate them will be rejected without review.

## Rules

### 1. Open an Issue First

**Every change must have a corresponding issue.** Do not open a pull request without an approved issue. This applies to bug fixes, features, refactors, and documentation changes alike. The only exceptions are typo fixes of three words or fewer.

### 2. One Pull Request, One Concern

Each pull request must address **exactly one issue**. Do not bundle unrelated changes. Do not sneak in refactors, formatting changes, or "improvements" alongside a bug fix. If you find something else that needs fixing, open a separate issue.

### 3. No Breaking Changes Without Discussion

Any change that alters extension behavior visible to users, modifies the public API surface of services like `AzoraSymbolResolver`, changes language registration, or removes/renames existing functionality **must** be discussed in the issue before implementation. Open a GitHub Issue describing the change and wait for maintainer approval before writing code.

### 4. Tests Are Mandatory

- Every bug fix must include a test that reproduces the bug.
- Every new feature must include tests covering its behavior.
- All existing tests must pass. Run `npm test` locally before pushing.
- The CI build must pass before a PR can be merged.

### 5. Code Style

- Follow the existing code style exactly. Do not reformat files you did not change.
- TypeScript code follows standard TypeScript conventions with strict mode enabled.
- No trailing whitespace. No unused imports. No commented-out code.
- Do not use the em dash character, use a comma instead.

### 6. Commit Discipline

- Write clear, imperative commit messages: `Fix completion crash on empty file` not `fixed stuff`.
- Each commit must compile and pass tests independently.
- Squash fixup commits before requesting review. The final PR should have a clean, logical commit history.
- Do **not** include merge commits. Rebase onto `main` before submitting.

### 7. Documentation

- New providers, services, or significant features must include JSDoc documentation.
- Update `README.md` if the change adds or removes a user-facing feature.

### 8. No Dependencies Without Approval

Do not add new runtime dependencies without prior approval in the issue discussion. The extension relies only on the VS Code API and Node.js standard library. Dev dependencies (testing, linting) may be added with justification. If a dependency is necessary, justify it clearly and consider the impact on extension size.

### 9. VS Code API Compatibility

- Do not use deprecated VS Code APIs. If you encounter a deprecation, use the recommended replacement.
- The extension must work on VS Code 1.85+.
- Test your changes against the `engines.vscode` version declared in `package.json`.

### 10. Licensing

All contributions are submitted under the [Apache License 2.0](LICENSE). By submitting a pull request, you certify that you have the right to submit the code under this license and that you agree to the [Developer Certificate of Origin](https://developercertificate.org/).

All source files must include the standard copyright header:

```
/*
 * Copyright 2026 AzoraTech
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
```

### 11. Review Process

- All pull requests require at least one approving review from a maintainer.
- Address all review comments. Do not resolve conversations yourself, let the reviewer resolve them.
- Do not force-push after review has started. Push new commits so reviewers can see the delta.
- Maintainers may close stale PRs (no activity for 30 days) without merging.

## Setting Up Your Development Environment

```sh
# Clone your fork
git clone https://github.com/<your-username>/azora-vscode-plugin.git
cd azora-vscode-plugin

# Install dependencies
npm install

# Compile
npm run compile

# Run tests
npm test

# Launch the extension in a development host
# Press F5 in VS Code
```

### Prerequisites

- [Node.js](https://nodejs.org/) 20+
- [Visual Studio Code](https://code.visualstudio.com/) 1.85+
- npm (included with Node.js)

## Project Structure

```
src/
  extension.ts              # Extension activation and provider registration
  completion.ts             # Code completion provider
  definition.ts             # Go-to-definition provider
  hover.ts                  # Hover information provider
  diagnostics.ts            # Error detection (brackets, strings)
  folding.ts                # Code folding provider
  references.ts             # Find all references provider
  tasks.ts                  # Run configuration task provider (azora.toml)
  symbols/
    AzoraSymbolResolver.ts  # Symbol extraction and resolution engine
    StdlibSymbols.ts        # Standard library symbol definitions
  __tests__/                # Unit tests
    diagnostics.test.ts     # Diagnostics tests
    symbols.test.ts         # Symbol resolver tests
    tasks.test.ts           # TOML parsing tests
    __mocks__/
      vscode.ts             # VS Code API mock for testing
syntaxes/
  azora.tmLanguage.json     # TextMate grammar for syntax highlighting
snippets/
  azora.json                # Code snippet definitions
```

## What to Work On

Look for issues tagged `good first issue` or `help wanted`. If you want to work on something, comment on the issue to claim it before starting. Do not start work on issues already assigned to someone else.

## Reporting Bugs

When reporting a bug, include:

1. Extension version
2. VS Code version
3. Operating system
4. Steps to reproduce
5. Expected behavior
6. Actual behavior (include screenshots or error logs if applicable)

## Requesting Features

Feature requests must include:

1. A clear description of the problem the feature solves
2. How the feature should behave in the editor (UI mockups or descriptions welcome)
3. How it interacts with existing extension features
4. Whether it requires changes to the Azora language or SDK

## Links

- [Azora Website](https://azoralang.org)
- [Azora Documentation](https://docs.azoralang.org)
- [The Azora Book](https://book.azoralang.org)
- [Azora Playground](https://code.azoralang.org)
- [VS Code Extension API](https://code.visualstudio.com/api)
