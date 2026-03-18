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

/**
 * Diagnostics provider for Azora files.
 *
 * Detects:
 *  - Unmatched braces, brackets, and parentheses
 *  - Unterminated string literals
 */
export class AzoraDiagnosticsProvider {
    private diagnosticCollection: vscode.DiagnosticCollection;

    constructor() {
        this.diagnosticCollection = vscode.languages.createDiagnosticCollection('azora');
    }

    /** Disposes the diagnostic collection. */
    dispose(): void {
        this.diagnosticCollection.dispose();
    }

    /** Returns the underlying diagnostic collection for subscription management. */
    getDiagnosticCollection(): vscode.DiagnosticCollection {
        return this.diagnosticCollection;
    }

    /** Runs all diagnostic checks on the document and updates the diagnostic collection. */
    updateDiagnostics(document: vscode.TextDocument): void {
        if (document.languageId !== 'azora') {
            return;
        }

        const source = document.getText();
        const diagnostics: vscode.Diagnostic[] = [];

        try {
            this.checkBracketBalance(source, document, diagnostics);
            this.checkUnterminatedStrings(source, document, diagnostics);
        } catch {
            // Swallow exceptions from partial/invalid source during editing
        }

        this.diagnosticCollection.set(document.uri, diagnostics);
    }

    /** Clears diagnostics for the given URI. */
    clearDiagnostics(uri: vscode.Uri): void {
        this.diagnosticCollection.delete(uri);
    }

    /**
     * Checks for unmatched braces, brackets, and parentheses.
     * Skips characters inside string literals, char literals, line comments,
     * and block comments. Reports an error for each closing bracket without
     * a matching opener and for each opener left on the stack at the end.
     */
    private checkBracketBalance(
        source: string,
        document: vscode.TextDocument,
        diagnostics: vscode.Diagnostic[]
    ): void {
        interface BracketInfo { char: string; line: number; col: number; }

        const stack: BracketInfo[] = [];
        let line = 0;
        let col = 0;
        let inString = false;
        let inLineComment = false;
        let inBlockComment = false;
        let blockCommentDepth = 0;
        let i = 0;

        while (i < source.length) {
            const ch = source[i];
            const next = i + 1 < source.length ? source[i + 1] : '\0';

            if (ch === '\n') {
                line++;
                col = 0;
                inLineComment = false;
                i++;
                continue;
            }

            if (inLineComment) {
                i++;
                col++;
                continue;
            }

            if (inBlockComment) {
                if (ch === '/' && next === '*') {
                    blockCommentDepth++;
                    i += 2;
                    col += 2;
                } else if (ch === '*' && next === '/') {
                    blockCommentDepth--;
                    if (blockCommentDepth === 0) { inBlockComment = false; }
                    i += 2;
                    col += 2;
                } else {
                    i++;
                    col++;
                }
                continue;
            }

            if (inString) {
                if (ch === '\\') {
                    i += 2;
                    col += 2;
                } else if (ch === '"') {
                    inString = false;
                    i++;
                    col++;
                } else {
                    i++;
                    col++;
                }
                continue;
            }

            if (ch === '/' && next === '/') {
                inLineComment = true;
                i += 2;
                col += 2;
                continue;
            }

            if (ch === '/' && next === '*') {
                inBlockComment = true;
                blockCommentDepth = 1;
                i += 2;
                col += 2;
                continue;
            }

            if (ch === '"') {
                inString = true;
                i++;
                col++;
                continue;
            }

            if (ch === "'") {
                // Skip char literal
                i++;
                col++;
                if (i < source.length && source[i] === '\\') { i++; col++; }
                if (i < source.length) { i++; col++; } // the char
                // closing quote handled by next iteration
                continue;
            }

            if (ch === '(' || ch === '[' || ch === '{') {
                stack.push({ char: ch, line, col });
            } else if (ch === ')' || ch === ']' || ch === '}') {
                const expected = ch === ')' ? '(' : ch === ']' ? '[' : '{';
                if (stack.length > 0 && stack[stack.length - 1].char === expected) {
                    stack.pop();
                } else {
                    const range = new vscode.Range(line, col, line, col + 1);
                    diagnostics.push(new vscode.Diagnostic(
                        range,
                        `Unmatched '${ch}'`,
                        vscode.DiagnosticSeverity.Error
                    ));
                }
            }

            i++;
            col++;
        }

        for (const unmatched of stack) {
            const range = new vscode.Range(unmatched.line, unmatched.col, unmatched.line, unmatched.col + 1);
            diagnostics.push(new vscode.Diagnostic(
                range,
                `Unmatched '${unmatched.char}'`,
                vscode.DiagnosticSeverity.Error
            ));
        }
    }

    /**
     * Checks for unterminated string literals.
     * Scans for opening `"` characters (outside comments) and verifies each
     * string is terminated before a newline.
     */
    private checkUnterminatedStrings(
        source: string,
        document: vscode.TextDocument,
        diagnostics: vscode.Diagnostic[]
    ): void {
        let line = 0;
        let col = 0;
        let i = 0;
        let inLineComment = false;
        let inBlockComment = false;

        while (i < source.length) {
            const ch = source[i];
            const next = i + 1 < source.length ? source[i + 1] : '\0';

            if (ch === '\n') {
                line++;
                col = 0;
                inLineComment = false;
                i++;
                continue;
            }

            if (inLineComment) { i++; col++; continue; }

            if (inBlockComment) {
                if (ch === '*' && next === '/') {
                    inBlockComment = false;
                    i += 2;
                    col += 2;
                } else {
                    i++;
                    col++;
                }
                continue;
            }

            if (ch === '/' && next === '/') {
                inLineComment = true;
                i += 2;
                col += 2;
                continue;
            }

            if (ch === '/' && next === '*') {
                inBlockComment = true;
                i += 2;
                col += 2;
                continue;
            }

            if (ch === '"') {
                const startLine = line;
                const startCol = col;
                i++;
                col++;
                let terminated = false;
                while (i < source.length) {
                    if (source[i] === '\\' && i + 1 < source.length) {
                        i += 2;
                        col += 2;
                        continue;
                    }
                    if (source[i] === '"') {
                        terminated = true;
                        break;
                    }
                    if (source[i] === '\n') {
                        break;
                    }
                    i++;
                    col++;
                }
                if (!terminated) {
                    const range = new vscode.Range(startLine, startCol, startLine, col);
                    diagnostics.push(new vscode.Diagnostic(
                        range,
                        'Unterminated string literal',
                        vscode.DiagnosticSeverity.Error
                    ));
                }
            }

            i++;
            col++;
        }
    }
}

/** Standalone diagnostic result for testing without VS Code dependency. */
export interface DiagnosticInfo {
    line: number;
    col: number;
    message: string;
    severity: 'error' | 'warning';
}

/** Checks for unmatched brackets in source text. Standalone version for unit testing. */
export function checkBracketBalanceRaw(source: string): DiagnosticInfo[] {
    interface BracketInfo { char: string; line: number; col: number; }

    const stack: BracketInfo[] = [];
    const diagnostics: DiagnosticInfo[] = [];
    let line = 1;
    let col = 1;
    let inString = false;
    let inLineComment = false;
    let inBlockComment = false;
    let blockCommentDepth = 0;
    let i = 0;

    while (i < source.length) {
        const ch = source[i];
        const next = i + 1 < source.length ? source[i + 1] : '\0';

        if (ch === '\n') {
            line++;
            col = 1;
            inLineComment = false;
            i++;
            continue;
        }

        if (inLineComment) { i++; col++; continue; }

        if (inBlockComment) {
            if (ch === '/' && next === '*') { blockCommentDepth++; i += 2; col += 2; }
            else if (ch === '*' && next === '/') {
                blockCommentDepth--;
                if (blockCommentDepth === 0) { inBlockComment = false; }
                i += 2; col += 2;
            } else { i++; col++; }
            continue;
        }

        if (inString) {
            if (ch === '\\') { i += 2; col += 2; }
            else if (ch === '"') { inString = false; i++; col++; }
            else { i++; col++; }
            continue;
        }

        if (ch === '/' && next === '/') { inLineComment = true; i += 2; col += 2; continue; }
        if (ch === '/' && next === '*') { inBlockComment = true; blockCommentDepth = 1; i += 2; col += 2; continue; }
        if (ch === '"') { inString = true; i++; col++; continue; }

        if (ch === "'") {
            i++; col++;
            if (i < source.length && source[i] === '\\') { i++; col++; }
            if (i < source.length) { i++; col++; }
            continue;
        }

        if (ch === '(' || ch === '[' || ch === '{') {
            stack.push({ char: ch, line, col });
        } else if (ch === ')' || ch === ']' || ch === '}') {
            const expected = ch === ')' ? '(' : ch === ']' ? '[' : '{';
            if (stack.length > 0 && stack[stack.length - 1].char === expected) {
                stack.pop();
            } else {
                diagnostics.push({ line, col, message: `Unmatched '${ch}'`, severity: 'error' });
            }
        }

        i++;
        col++;
    }

    for (const unmatched of stack) {
        diagnostics.push({ line: unmatched.line, col: unmatched.col, message: `Unmatched '${unmatched.char}'`, severity: 'error' });
    }

    return diagnostics;
}

/** Checks for unterminated string literals in source text. Standalone version for unit testing. */
export function checkUnterminatedStringsRaw(source: string): DiagnosticInfo[] {
    const diagnostics: DiagnosticInfo[] = [];
    let line = 1;
    let col = 1;
    let i = 0;
    let inLineComment = false;
    let inBlockComment = false;

    while (i < source.length) {
        const ch = source[i];
        const next = i + 1 < source.length ? source[i + 1] : '\0';

        if (ch === '\n') { line++; col = 1; inLineComment = false; i++; continue; }
        if (inLineComment) { i++; col++; continue; }
        if (inBlockComment) {
            if (ch === '*' && next === '/') { inBlockComment = false; i += 2; col += 2; }
            else { i++; col++; }
            continue;
        }
        if (ch === '/' && next === '/') { inLineComment = true; i += 2; col += 2; continue; }
        if (ch === '/' && next === '*') { inBlockComment = true; i += 2; col += 2; continue; }

        if (ch === '"') {
            const startLine = line;
            const startCol = col;
            i++; col++;
            let terminated = false;
            while (i < source.length) {
                if (source[i] === '\\' && i + 1 < source.length) { i += 2; col += 2; continue; }
                if (source[i] === '"') { terminated = true; break; }
                if (source[i] === '\n') { break; }
                i++; col++;
            }
            if (!terminated) {
                diagnostics.push({ line: startLine, col: startCol, message: 'Unterminated string literal', severity: 'error' });
            }
        }

        i++;
        col++;
    }

    return diagnostics;
}
