<p align="center">
  <img src="icons/azora_logo.png" alt="Azora Logo" width="128" />
</p>

<h1 align="center">Azora Language Extension for Visual Studio Code</h1>

<p align="center">
  Official IDE extension bringing full <a href="https://azoralang.org">Azora</a> language support to
  <a href="https://code.visualstudio.com/">Visual Studio Code</a>.
</p>

<p align="center">
  <a href="https://azoralang.org">Website</a> &middot;
  <a href="https://docs.azoralang.org">Docs</a> &middot;
  <a href="https://book.azoralang.org">Book</a> &middot;
  <a href="https://code.azoralang.org">Playground</a>
</p>

---

## Features

- **Syntax highlighting** with semantic keyword coloring (declaration, control-flow, modifier, memory, reactive)
- **Code completion** for keywords, symbols, dot access, scope access, pack constructors, enum/slot/fail variants, and code snippets
- **Go-to-definition** (Ctrl+Click / Cmd+Click) for identifiers across files
- **Hover information** showing type signatures, parameters, fields, and variants
- **Error detection** for unmatched braces and unterminated strings
- **Find all references** for identifiers across the project
- **Code folding** for declarations, block comments, import groups, and region comments
- **Document outline** with breadcrumbs showing functions, packs, enums, views, impls, tests, and more
- **120+ code snippets** for common Azora constructs
- **Bracket pair colorization** enabled by default
- **Run configurations** from `azora.toml` with interpret and compile targets
- **Line and block commenting** (`//` and `/* */`)

## Requirements

- [Visual Studio Code](https://code.visualstudio.com/) 1.85+
- [Azora SDK](https://azoralang.org) installed (for run configurations)

## Installation

### From source

```bash
git clone https://github.com/azora-tech/azora-vscode-plugin.git
cd azora-vscode-plugin
npm install
npm run compile
```

Then press `F5` in VS Code to launch an Extension Development Host with the plugin loaded.

### From VSIX

Install the `.vsix` package via **Extensions > ... > Install from VSIX**.

## Getting Started

1. Install the extension
2. Open or create a folder with `.az` files
3. Start coding -- syntax highlighting, completion, and diagnostics activate automatically
4. If your project has an `azora.toml`, run configurations appear under **Terminal > Run Task > Azora**

## Project Structure

```
my-project/
  azora.toml          # Project manifest (name, version, targets, entry)
  src/
    Main.az            # Entry point
    ...
```

## Links

| Resource | URL |
|----------|-----|
| Azora Website | [azoralang.org](https://azoralang.org) |
| Documentation | [docs.azoralang.org](https://docs.azoralang.org) |
| The Azora Book | [book.azoralang.org](https://book.azoralang.org) |
| Playground | [code.azoralang.org](https://code.azoralang.org) |
| Visual Studio Code | [code.visualstudio.com](https://code.visualstudio.com/) |

## License

Licensed under the [Apache License 2.0](LICENSE).

Copyright 2026 AzoraTech.
