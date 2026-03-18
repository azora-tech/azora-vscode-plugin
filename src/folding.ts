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
 * Folding range provider for Azora files.
 *
 * Provides code folding for:
 * - { ... } brace blocks that span multiple lines
 * - Multi-line block comments and doc comments
 * - Import groups (3+ consecutive `use` declarations)
 * - Region comments (`// region Name` / `// endregion`)
 */
export class AzoraFoldingRangeProvider implements vscode.FoldingRangeProvider {

    /** Returns all folding ranges for the given document including brace blocks, comments, import groups, and region markers. */
    provideFoldingRanges(
        document: vscode.TextDocument,
        _context: vscode.FoldingContext,
        _token: vscode.CancellationToken
    ): vscode.FoldingRange[] {
        const text = document.getText();
        const ranges: vscode.FoldingRange[] = [];

        this.foldBraceBlocks(text, document, ranges);
        this.foldBlockComments(text, document, ranges);
        this.foldImportGroups(text, document, ranges);
        this.foldRegions(text, document, ranges);

        return ranges;
    }

    /**
     * Finds matching { } pairs and creates fold regions for multi-line blocks.
     * Skips braces inside string literals, char literals, line comments,
     * and block comments.
     */
    private foldBraceBlocks(
        text: string,
        document: vscode.TextDocument,
        ranges: vscode.FoldingRange[]
    ): void {
        const stack: number[] = []; // offset of opening braces
        let i = 0;

        while (i < text.length) {
            const ch = text[i];

            // Skip string literals
            if (ch === '"') {
                i++;
                while (i < text.length && text[i] !== '"') {
                    if (text[i] === '\\') { i++; }
                    i++;
                }
                i++;
                continue;
            }

            // Skip char literals
            if (ch === "'") {
                i++;
                while (i < text.length && text[i] !== "'") {
                    if (text[i] === '\\') { i++; }
                    i++;
                }
                i++;
                continue;
            }

            // Skip line comments
            if (ch === '/' && i + 1 < text.length && text[i + 1] === '/') {
                while (i < text.length && text[i] !== '\n') { i++; }
                continue;
            }

            // Skip block comments
            if (ch === '/' && i + 1 < text.length && text[i + 1] === '*') {
                i += 2;
                let depth = 1;
                while (i < text.length && depth > 0) {
                    if (i + 1 < text.length && text[i] === '/' && text[i + 1] === '*') { depth++; i += 2; }
                    else if (i + 1 < text.length && text[i] === '*' && text[i + 1] === '/') { depth--; i += 2; }
                    else { i++; }
                }
                continue;
            }

            if (ch === '{') {
                stack.push(i);
                i++;
            } else if (ch === '}') {
                if (stack.length > 0) {
                    const openOffset = stack.pop()!;
                    const openLine = document.positionAt(openOffset).line;
                    const closeLine = document.positionAt(i).line;
                    if (openLine < closeLine) {
                        ranges.push(new vscode.FoldingRange(openLine, closeLine));
                    }
                }
                i++;
            } else {
                i++;
            }
        }
    }

    /**
     * Folds multi-line block comments and doc comments.
     * Handles nested block comments correctly.
     */
    private foldBlockComments(
        text: string,
        document: vscode.TextDocument,
        ranges: vscode.FoldingRange[]
    ): void {
        let i = 0;
        while (i < text.length - 1) {
            if (text[i] === '/' && text[i + 1] === '*') {
                const startOffset = i;

                // Find the matching close, handling nesting
                i += 2;
                let depth = 1;
                while (i < text.length - 1 && depth > 0) {
                    if (text[i] === '/' && text[i + 1] === '*') { depth++; i += 2; }
                    else if (text[i] === '*' && text[i + 1] === '/') { depth--; i += 2; }
                    else { i++; }
                }
                const endOffset = i;

                const startLine = document.positionAt(startOffset).line;
                const endLine = document.positionAt(endOffset - 1).line;
                if (startLine < endLine) {
                    ranges.push(new vscode.FoldingRange(startLine, endLine, vscode.FoldingRangeKind.Comment));
                }
                continue;
            }
            i++;
        }
    }

    /**
     * Folds consecutive `use` declarations (3+ lines) into a single region.
     */
    private foldImportGroups(
        text: string,
        _document: vscode.TextDocument,
        ranges: vscode.FoldingRange[]
    ): void {
        const lines = text.split('\n');
        let importStart = -1;
        let importEnd = -1;
        let importCount = 0;

        for (let idx = 0; idx < lines.length; idx++) {
            const trimmed = lines[idx].trimStart();
            if (trimmed.startsWith('use ')) {
                if (importStart < 0) { importStart = idx; }
                importEnd = idx;
                importCount++;
            } else if (trimmed.length > 0 && !trimmed.startsWith('//')) {
                if (importCount >= 3) {
                    ranges.push(new vscode.FoldingRange(importStart, importEnd, vscode.FoldingRangeKind.Imports));
                }
                importStart = -1;
                importEnd = -1;
                importCount = 0;
            }
        }

        // Flush trailing group
        if (importCount >= 3) {
            ranges.push(new vscode.FoldingRange(importStart, importEnd, vscode.FoldingRangeKind.Imports));
        }
    }

    /**
     * Folds `// region Name` ... `// endregion` blocks.
     * Supports nested regions via a stack.
     */
    private foldRegions(
        text: string,
        _document: vscode.TextDocument,
        ranges: vscode.FoldingRange[]
    ): void {
        const lines = text.split('\n');
        const regionStack: number[] = []; // line indices

        for (let idx = 0; idx < lines.length; idx++) {
            const trimmed = lines[idx].trimStart();
            if (trimmed.startsWith('// region ') || trimmed.startsWith('//region ')) {
                regionStack.push(idx);
            } else if (trimmed.startsWith('// endregion') || trimmed.startsWith('//endregion')) {
                if (regionStack.length > 0) {
                    const startLine = regionStack.pop()!;
                    if (startLine < idx) {
                        ranges.push(new vscode.FoldingRange(startLine, idx, vscode.FoldingRangeKind.Region));
                    }
                }
            }
        }
    }
}
