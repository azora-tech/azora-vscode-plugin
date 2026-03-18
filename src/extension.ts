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

import * as vscode from 'vscode';
import { AzoraCompletionProvider } from './completion';
import { AzoraDefinitionProvider } from './definition';
import { AzoraHoverProvider } from './hover';
import { AzoraDiagnosticsProvider } from './diagnostics';
import { AzoraFoldingRangeProvider } from './folding';
import { AzoraReferenceProvider } from './references';
import { AzoraTaskProvider, registerTomlWatcher } from './tasks';
import { AzoraSymbolResolver } from './symbols/AzoraSymbolResolver';

/**
 * Activates the Azora language extension. Registers all language providers,
 * file watchers, and diagnostics.
 */
export function activate(context: vscode.ExtensionContext) {
    const selector: vscode.DocumentSelector = { language: 'azora', scheme: 'file' };

    // ── Symbol resolver (shared across all providers) ──
    const resolver = new AzoraSymbolResolver();

    // Parse all .az files in the workspace on activation
    resolver.parseWorkspace();

    // Pre-load stdlib symbols
    resolver.getStdlibSymbols();

    // ── Code completion ──
    context.subscriptions.push(
        vscode.languages.registerCompletionItemProvider(
            selector,
            new AzoraCompletionProvider(resolver),
            '.', ':', '<', '@', '(', '{', '!', '?'
        )
    );

    // ── Go-to-definition ──
    context.subscriptions.push(
        vscode.languages.registerDefinitionProvider(
            selector,
            new AzoraDefinitionProvider(resolver)
        )
    );

    // ── Hover info ──
    context.subscriptions.push(
        vscode.languages.registerHoverProvider(
            selector,
            new AzoraHoverProvider(resolver)
        )
    );

    // ── Find references ──
    context.subscriptions.push(
        vscode.languages.registerReferenceProvider(
            selector,
            new AzoraReferenceProvider(resolver)
        )
    );

    // ── Folding ranges ──
    context.subscriptions.push(
        vscode.languages.registerFoldingRangeProvider(
            selector,
            new AzoraFoldingRangeProvider()
        )
    );

    // ── Diagnostics (bracket balance, unterminated strings) ──
    const diagnosticsProvider = new AzoraDiagnosticsProvider();
    context.subscriptions.push(diagnosticsProvider.getDiagnosticCollection());

    // Run diagnostics on all open Azora documents
    for (const doc of vscode.workspace.textDocuments) {
        if (doc.languageId === 'azora') {
            diagnosticsProvider.updateDiagnostics(doc);
        }
    }

    // ── Task provider (azora.toml run configurations) ──
    context.subscriptions.push(
        vscode.tasks.registerTaskProvider(AzoraTaskProvider.type, new AzoraTaskProvider())
    );

    // ── Watch for azora.toml changes ──
    registerTomlWatcher(context);

    // ── Document symbol provider (outline view) ──
    context.subscriptions.push(
        vscode.languages.registerDocumentSymbolProvider(
            selector,
            new AzoraDocumentSymbolProvider()
        )
    );

    // ── File watcher: re-parse .az files on change/create/delete ──
    const watcher = vscode.workspace.createFileSystemWatcher('**/*.az');

    watcher.onDidChange(uri => {
        const doc = vscode.workspace.textDocuments.find(d => d.uri.fsPath === uri.fsPath);
        if (doc) {
            resolver.parseFile(uri.fsPath, doc.getText());
        } else {
            try {
                const fs = require('fs');
                const content = fs.readFileSync(uri.fsPath, 'utf-8');
                resolver.parseFile(uri.fsPath, content);
            } catch {
                // Silently ignore
            }
        }
    });

    watcher.onDidCreate(uri => {
        try {
            const fs = require('fs');
            const content = fs.readFileSync(uri.fsPath, 'utf-8');
            resolver.parseFile(uri.fsPath, content);
        } catch {
            // Silently ignore
        }
    });

    watcher.onDidDelete(uri => {
        resolver.invalidateFile(uri.fsPath);
    });

    context.subscriptions.push(watcher);

    // ── Re-parse open document on text change ──
    context.subscriptions.push(
        vscode.workspace.onDidChangeTextDocument(e => {
            if (e.document.languageId === 'azora') {
                resolver.parseFile(e.document.uri.fsPath, e.document.getText());
                diagnosticsProvider.updateDiagnostics(e.document);
            }
        })
    );

    // ── Parse newly opened documents ──
    context.subscriptions.push(
        vscode.workspace.onDidOpenTextDocument(doc => {
            if (doc.languageId === 'azora') {
                resolver.parseFile(doc.uri.fsPath, doc.getText());
                diagnosticsProvider.updateDiagnostics(doc);
            }
        })
    );

    // ── Clear diagnostics for closed documents ──
    context.subscriptions.push(
        vscode.workspace.onDidCloseTextDocument(doc => {
            if (doc.languageId === 'azora') {
                diagnosticsProvider.clearDiagnostics(doc.uri);
            }
        })
    );

    // ── Bracket pair colorization configuration ──
    const config = vscode.workspace.getConfiguration('editor', { languageId: 'azora' });
    const currentBracketSetting = config.get('bracketPairColorization.enabled');
    if (currentBracketSetting === undefined) {
        config.update('bracketPairColorization.enabled', true, vscode.ConfigurationTarget.Global, true).then(
            () => {},
            () => {} // silently ignore if it fails
        );
    }
}

/** Deactivates the extension. */
export function deactivate() {}

// ──────────────────────────────────────────────────
//  Document Symbol Provider (outline / breadcrumbs)
// ──────────────────────────────────────────────────

/**
 * Document symbol provider for Azora files. Provides outline view and
 * breadcrumb navigation by extracting declarations from the document.
 */
class AzoraDocumentSymbolProvider implements vscode.DocumentSymbolProvider {
    /**
     * Extracts document symbols (functions, types, variables, etc.) from the
     * given document for the outline view.
     */
    provideDocumentSymbols(
        document: vscode.TextDocument,
        _token: vscode.CancellationToken
    ): vscode.DocumentSymbol[] {
        const symbols: vscode.DocumentSymbol[] = [];
        const text = document.getText();
        const lines = text.split('\n');

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            const trimmed = line.trim();

            // Skip comments and empty lines
            if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.length === 0) {
                continue;
            }

            let match: RegExpMatchArray | null;

            // func/task/flow/hook declarations
            match = trimmed.match(/^(?:expose\s+|confine\s+)?(?:suspend\s+)?(func|task|flow|hook)(?:<[^>]+>)?\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
            if (match) {
                const kind = match[1] === 'func' ? vscode.SymbolKind.Function
                    : match[1] === 'task' ? vscode.SymbolKind.Function
                    : match[1] === 'flow' ? vscode.SymbolKind.Function
                    : vscode.SymbolKind.Function;
                const range = getBlockRange(document, i);
                const nameRange = new vscode.Range(i, line.indexOf(match[2]), i, line.indexOf(match[2]) + match[2].length);
                const sym = new vscode.DocumentSymbol(
                    match[2],
                    match[1],
                    kind,
                    range,
                    nameRange
                );
                symbols.push(sym);
                continue;
            }

            // test declarations
            match = trimmed.match(/^(test)\s+"([^"]+)"/);
            if (match) {
                const range = getBlockRange(document, i);
                const nameRange = new vscode.Range(i, line.indexOf(match[2]), i, line.indexOf(match[2]) + match[2].length);
                const sym = new vscode.DocumentSymbol(
                    match[2],
                    'test',
                    vscode.SymbolKind.Function,
                    range,
                    nameRange
                );
                symbols.push(sym);
                continue;
            }

            // pack/enum/slot/fail/spec/solo/wrap declarations
            match = trimmed.match(/^(?:expose\s+|confine\s+)?(pack|enum|slot|fail|spec|solo|wrap)\s+([A-Z_][a-zA-Z0-9_]*)/);
            if (match) {
                const kind = match[1] === 'pack' ? vscode.SymbolKind.Struct
                    : match[1] === 'enum' ? vscode.SymbolKind.Enum
                    : match[1] === 'slot' ? vscode.SymbolKind.Enum
                    : match[1] === 'fail' ? vscode.SymbolKind.Enum
                    : match[1] === 'spec' ? vscode.SymbolKind.Interface
                    : match[1] === 'solo' ? vscode.SymbolKind.Object
                    : vscode.SymbolKind.Class;
                const range = getBlockRange(document, i);
                const nameRange = new vscode.Range(i, line.indexOf(match[2]), i, line.indexOf(match[2]) + match[2].length);
                const sym = new vscode.DocumentSymbol(
                    match[2],
                    match[1],
                    kind,
                    range,
                    nameRange
                );
                symbols.push(sym);
                continue;
            }

            // scope declaration
            match = trimmed.match(/^(?:expose\s+)?(scope)\s+([A-Z_][a-zA-Z0-9_]*)/);
            if (match) {
                const range = getBlockRange(document, i);
                const nameRange = new vscode.Range(i, line.indexOf(match[2]), i, line.indexOf(match[2]) + match[2].length);
                const sym = new vscode.DocumentSymbol(
                    match[2],
                    'scope',
                    vscode.SymbolKind.Namespace,
                    range,
                    nameRange
                );
                symbols.push(sym);
                continue;
            }

            // view declarations
            match = trimmed.match(/^(?:expose\s+)?(view)\s+([A-Z_][a-zA-Z0-9_]*)/);
            if (match) {
                const range = getBlockRange(document, i);
                const nameRange = new vscode.Range(i, line.indexOf(match[2]), i, line.indexOf(match[2]) + match[2].length);
                const sym = new vscode.DocumentSymbol(
                    match[2],
                    'view',
                    vscode.SymbolKind.Class,
                    range,
                    nameRange
                );
                symbols.push(sym);
                continue;
            }

            // impl blocks
            match = trimmed.match(/^(impl)\s+([A-Z_][a-zA-Z0-9_]*)(?:\s+for\s+([A-Z_][a-zA-Z0-9_]*))?/);
            if (match) {
                const range = getBlockRange(document, i);
                const name = match[3] ? `${match[2]} for ${match[3]}` : match[2];
                const displayName = match[2];
                const nameRange = new vscode.Range(i, line.indexOf(displayName), i, line.indexOf(displayName) + displayName.length);
                const sym = new vscode.DocumentSymbol(
                    name,
                    'impl',
                    vscode.SymbolKind.Class,
                    range,
                    nameRange
                );
                symbols.push(sym);
                continue;
            }

            // bridge declarations
            match = trimmed.match(/^(bridge)\s+\.([A-Z_][A-Z0-9_]*)/);
            if (match) {
                const range = getBlockRange(document, i);
                const nameRange = new vscode.Range(i, line.indexOf(match[2]), i, line.indexOf(match[2]) + match[2].length);
                const sym = new vscode.DocumentSymbol(
                    `bridge .${match[2]}`,
                    'bridge',
                    vscode.SymbolKind.Module,
                    range,
                    nameRange
                );
                symbols.push(sym);
                continue;
            }

            // infx declarations
            match = trimmed.match(/^(?:expose\s+|confine\s+)?(infx)\s+([A-Z_][a-zA-Z0-9_]*)\.([a-zA-Z_][a-zA-Z0-9_]*)/);
            if (match) {
                const range = getBlockRange(document, i);
                const fullName = `${match[2]}.${match[3]}`;
                const nameRange = new vscode.Range(i, line.indexOf(fullName), i, line.indexOf(fullName) + fullName.length);
                const sym = new vscode.DocumentSymbol(
                    fullName,
                    'infx',
                    vscode.SymbolKind.Method,
                    range,
                    nameRange
                );
                symbols.push(sym);
                continue;
            }

            // Top-level variable declarations: var/fin
            match = trimmed.match(/^(?:expose\s+|confine\s+)?(var|fin)\s+([a-zA-Z_][a-zA-Z0-9_]*)/);
            if (match) {
                const kind = match[1] === 'fin' ? vscode.SymbolKind.Constant : vscode.SymbolKind.Variable;
                const lineRange = new vscode.Range(i, 0, i, line.length);
                const nameRange = new vscode.Range(i, line.indexOf(match[2]), i, line.indexOf(match[2]) + match[2].length);
                const sym = new vscode.DocumentSymbol(
                    match[2],
                    match[1],
                    kind,
                    lineRange,
                    nameRange
                );
                symbols.push(sym);
                continue;
            }

            // typealias
            match = trimmed.match(/^(typealias)\s+([A-Z_][a-zA-Z0-9_]*)/);
            if (match) {
                const lineRange = new vscode.Range(i, 0, i, line.length);
                const nameRange = new vscode.Range(i, line.indexOf(match[2]), i, line.indexOf(match[2]) + match[2].length);
                const sym = new vscode.DocumentSymbol(
                    match[2],
                    'typealias',
                    vscode.SymbolKind.TypeParameter,
                    lineRange,
                    nameRange
                );
                symbols.push(sym);
                continue;
            }

            // deco
            match = trimmed.match(/^(deco)\s+([A-Z_][a-zA-Z0-9_]*)/);
            if (match) {
                const range = getBlockRange(document, i);
                const nameRange = new vscode.Range(i, line.indexOf(match[2]), i, line.indexOf(match[2]) + match[2].length);
                const sym = new vscode.DocumentSymbol(
                    match[2],
                    'deco',
                    vscode.SymbolKind.Function,
                    range,
                    nameRange
                );
                symbols.push(sym);
                continue;
            }
        }

        return symbols;
    }
}

/**
 * Given a starting line with an opening brace, find the matching closing brace
 * and return the full range. Falls back to the single line if no braces found.
 */
function getBlockRange(document: vscode.TextDocument, startLine: number): vscode.Range {
    const text = document.lineAt(startLine).text;
    let braceCount = 0;
    let foundOpening = false;

    for (let line = startLine; line < document.lineCount; line++) {
        const lineText = document.lineAt(line).text;
        for (let j = 0; j < lineText.length; j++) {
            const ch = lineText[j];
            if (ch === '{') {
                braceCount++;
                foundOpening = true;
            } else if (ch === '}') {
                braceCount--;
                if (foundOpening && braceCount === 0) {
                    return new vscode.Range(startLine, 0, line, lineText.length);
                }
            }
        }
    }

    // No matching brace found; return just the declaration line
    return new vscode.Range(startLine, 0, startLine, text.length);
}
