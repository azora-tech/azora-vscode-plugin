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
import { AzoraSymbolResolver } from './symbols/AzoraSymbolResolver';

/**
 * Reference provider for Azora files.
 *
 * Enables "Find All References" for identifiers in Azora source files.
 * Searches all parsed workspace files for occurrences of the identifier
 * at the cursor position.
 */
export class AzoraReferenceProvider implements vscode.ReferenceProvider {
    constructor(private resolver: AzoraSymbolResolver) {}

    /** Finds all references to the identifier at the given position across all parsed workspace files. */
    provideReferences(
        document: vscode.TextDocument,
        position: vscode.Position,
        _context: vscode.ReferenceContext,
        _token: vscode.CancellationToken
    ): vscode.ProviderResult<vscode.Location[]> {
        const wordRange = document.getWordRangeAtPosition(position, /[a-zA-Z_][a-zA-Z0-9_]*/);
        if (!wordRange) { return []; }

        const word = document.getText(wordRange);
        if (!word) { return []; }

        // Ensure the current file is parsed
        this.resolver.parseFile(document.uri.fsPath, document.getText());

        const locations: vscode.Location[] = [];
        const wordRegex = new RegExp(`\\b${escapeRegex(word)}\\b`, 'g');

        // Search in all parsed workspace files
        const allFiles = this.resolver.getAllParsedFiles();
        for (const filePath of allFiles) {
            try {
                const fs = require('fs');
                let content: string;

                // Use open document if available, otherwise read from disk
                const openDoc = vscode.workspace.textDocuments.find(d => d.uri.fsPath === filePath);
                if (openDoc) {
                    content = openDoc.getText();
                } else {
                    content = fs.readFileSync(filePath, 'utf-8');
                }

                const lines = content.split('\n');
                for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
                    const line = lines[lineIdx];
                    let match: RegExpExecArray | null;
                    wordRegex.lastIndex = 0;

                    while ((match = wordRegex.exec(line)) !== null) {
                        // Skip matches inside comments and strings
                        if (isInsideCommentOrString(line, match.index)) {
                            continue;
                        }

                        const uri = vscode.Uri.file(filePath);
                        const range = new vscode.Range(lineIdx, match.index, lineIdx, match.index + word.length);
                        locations.push(new vscode.Location(uri, range));
                    }
                }
            } catch {
                // Silently skip files that can't be read
            }
        }

        // Also search the current document (in case it's not yet in parsed files)
        if (!allFiles.includes(document.uri.fsPath)) {
            const lines = document.getText().split('\n');
            for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
                const line = lines[lineIdx];
                let match: RegExpExecArray | null;
                wordRegex.lastIndex = 0;

                while ((match = wordRegex.exec(line)) !== null) {
                    if (isInsideCommentOrString(line, match.index)) {
                        continue;
                    }

                    const range = new vscode.Range(lineIdx, match.index, lineIdx, match.index + word.length);
                    locations.push(new vscode.Location(document.uri, range));
                }
            }
        }

        return locations;
    }
}

/** Escapes special regex characters in a string for use in a RegExp constructor. */
function escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Rough heuristic to check if a position in a line is inside a comment or string.
 */
function isInsideCommentOrString(line: string, index: number): boolean {
    let inString = false;
    let i = 0;

    while (i < index && i < line.length) {
        const ch = line[i];

        if (ch === '/' && i + 1 < line.length && line[i + 1] === '/') {
            // Rest of line is a comment
            return true;
        }

        if (inString) {
            if (ch === '\\') { i += 2; continue; }
            if (ch === '"') { inString = false; }
        } else {
            if (ch === '"') { inString = true; }
        }

        i++;
    }

    return inString;
}
