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
import { AzoraSymbolResolver, AzoraSymbol } from './symbols/AzoraSymbolResolver';

/**
 * Go-to-definition provider for Azora.
 *
 * Resolves the word under the cursor to its declaration location using
 * the AzoraSymbolResolver. Handles:
 * - Type names (pack, enum, fail, slot, scope, solo, wrap, view)
 * - Function/task/flow/hook names
 * - Variable names (var, fin)
 * - Field access after "." (resolves the field's pack/impl declaration)
 * - Scope member access after "::" (resolves scope members)
 */
export class AzoraDefinitionProvider implements vscode.DefinitionProvider {
    constructor(private resolver: AzoraSymbolResolver) {}

    provideDefinition(
        document: vscode.TextDocument,
        position: vscode.Position,
        _token: vscode.CancellationToken
    ): vscode.ProviderResult<vscode.Definition> {
        const wordRange = document.getWordRangeAtPosition(position, /[a-zA-Z_][a-zA-Z0-9_]*/);
        if (!wordRange) { return undefined; }

        const word = document.getText(wordRange);
        const lineText = document.lineAt(position.line).text;
        const charBefore = wordRange.start.character > 0
            ? lineText[wordRange.start.character - 1]
            : '';

        // Ensure the file is parsed
        this.resolver.parseFile(document.uri.fsPath, document.getText());

        // Handle dot access: identifier.member
        if (charBefore === '.') {
            return this.resolveFieldAccess(document, position, word, lineText, wordRange);
        }

        // Handle scope access: scope::member
        if (wordRange.start.character >= 2 && lineText.substring(wordRange.start.character - 2, wordRange.start.character) === '::') {
            return this.resolveScopeAccess(document, position, word, lineText, wordRange);
        }

        // Standard name resolution
        const symbol = this.resolver.findSymbol(word, document.uri.fsPath);
        if (!symbol) { return undefined; }

        return this.symbolToLocation(symbol);
    }

    /**
     * Resolves the definition of a field accessed via dot notation on a type or variable.
     */
    private resolveFieldAccess(
        document: vscode.TextDocument,
        position: vscode.Position,
        fieldName: string,
        lineText: string,
        wordRange: vscode.Range
    ): vscode.Location | undefined {
        // Get the text before the dot to find the variable/type
        const beforeDot = lineText.substring(0, wordRange.start.character - 1).trim();

        // Extract the identifier before the dot (last word before the dot)
        const identMatch = beforeDot.match(/([a-zA-Z_][a-zA-Z0-9_]*)(?:\([^)]*\))?$/);
        if (!identMatch) { return undefined; }

        const identName = identMatch[1];

        // Check if it's a type name (starts with uppercase) -> direct member access
        if (identName[0] >= 'A' && identName[0] <= 'Z') {
            const members = this.resolver.getMembersOf(identName, document.uri.fsPath);
            const member = members.find(m => m.name === fieldName);
            if (member) { return this.symbolToLocation(member); }
        }

        // It's a variable — resolve its type first
        const varType = this.resolver.getTypeOf(identName, document.uri.fsPath, position.line);
        if (varType) {
            const baseType = varType.replace(/<.*>$/, ''); // strip generics
            const members = this.resolver.getMembersOf(baseType, document.uri.fsPath);
            const member = members.find(m => m.name === fieldName);
            if (member) { return this.symbolToLocation(member); }
        }

        return undefined;
    }

    /**
     * Resolves the definition of a member accessed via the scope operator (`::`).
     */
    private resolveScopeAccess(
        document: vscode.TextDocument,
        _position: vscode.Position,
        memberName: string,
        lineText: string,
        wordRange: vscode.Range
    ): vscode.Location | undefined {
        // Get the scope name before ::
        const beforeScope = lineText.substring(0, wordRange.start.character - 2).trim();
        const scopeMatch = beforeScope.match(/([a-zA-Z_][a-zA-Z0-9_]*)$/);
        if (!scopeMatch) { return undefined; }

        const scopeName = scopeMatch[1];
        const members = this.resolver.getMembersOf(scopeName, document.uri.fsPath);
        const member = members.find(m => m.name === memberName);
        if (member) { return this.symbolToLocation(member); }

        return undefined;
    }

    /**
     * Converts an AzoraSymbol to a VS Code Location for navigation.
     * Returns undefined for stdlib symbols.
     */
    private symbolToLocation(symbol: AzoraSymbol): vscode.Location | undefined {
        // Don't navigate to stdlib fallback symbols (they have no real file)
        if (symbol.filePath === '<stdlib>') { return undefined; }

        try {
            const uri = vscode.Uri.file(symbol.filePath);
            const pos = new vscode.Position(symbol.line, symbol.column);
            return new vscode.Location(uri, pos);
        } catch {
            return undefined;
        }
    }
}
