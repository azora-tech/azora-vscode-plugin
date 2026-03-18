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
 * Hover info provider for Azora.
 *
 * Shows type info, signatures, and documentation on hover.
 */
export class AzoraHoverProvider implements vscode.HoverProvider {
    constructor(private resolver: AzoraSymbolResolver) {}

    provideHover(
        document: vscode.TextDocument,
        position: vscode.Position,
        _token: vscode.CancellationToken
    ): vscode.ProviderResult<vscode.Hover> {
        const wordRange = document.getWordRangeAtPosition(position, /[a-zA-Z_][a-zA-Z0-9_]*/);
        if (!wordRange) { return undefined; }

        const word = document.getText(wordRange);
        const lineText = document.lineAt(position.line).text;
        const charBefore = wordRange.start.character > 0
            ? lineText[wordRange.start.character - 1]
            : '';

        // Ensure the file is parsed
        this.resolver.parseFile(document.uri.fsPath, document.getText());

        let symbol: AzoraSymbol | undefined;

        // Handle dot access: identifier.member
        if (charBefore === '.') {
            symbol = this.resolveFieldHover(document, position, word, lineText, wordRange);
        }

        // Handle scope access: scope::member
        if (!symbol && wordRange.start.character >= 2 &&
            lineText.substring(wordRange.start.character - 2, wordRange.start.character) === '::') {
            symbol = this.resolveScopeHover(document, word, lineText, wordRange);
        }

        // Standard name resolution
        if (!symbol) {
            symbol = this.resolver.findSymbol(word, document.uri.fsPath);
        }

        if (!symbol) { return undefined; }

        const markdown = this.formatSymbolHover(symbol);
        return new vscode.Hover(markdown, wordRange);
    }

    /**
     * Resolves hover information for a field accessed via dot notation.
     */
    private resolveFieldHover(
        document: vscode.TextDocument,
        position: vscode.Position,
        fieldName: string,
        lineText: string,
        wordRange: vscode.Range
    ): AzoraSymbol | undefined {
        const beforeDot = lineText.substring(0, wordRange.start.character - 1).trim();
        const identMatch = beforeDot.match(/([a-zA-Z_][a-zA-Z0-9_]*)(?:\([^)]*\))*$/);
        if (!identMatch) { return undefined; }

        const identName = identMatch[1];

        // Type name (uppercase) -> look up members
        if (identName[0] >= 'A' && identName[0] <= 'Z') {
            const members = this.resolver.getMembersOf(identName, document.uri.fsPath);
            return members.find(m => m.name === fieldName);
        }

        // Variable -> resolve type then look up members
        const varType = this.resolver.getTypeOf(identName, document.uri.fsPath, position.line);
        if (varType) {
            const baseType = varType.replace(/<.*>$/, '');
            const members = this.resolver.getMembersOf(baseType, document.uri.fsPath);
            return members.find(m => m.name === fieldName);
        }

        return undefined;
    }

    /**
     * Resolves hover information for a member accessed via the scope operator (`::`).
     */
    private resolveScopeHover(
        document: vscode.TextDocument,
        memberName: string,
        lineText: string,
        wordRange: vscode.Range
    ): AzoraSymbol | undefined {
        const beforeScope = lineText.substring(0, wordRange.start.character - 2).trim();
        const scopeMatch = beforeScope.match(/([a-zA-Z_][a-zA-Z0-9_]*)$/);
        if (!scopeMatch) { return undefined; }

        const scopeName = scopeMatch[1];
        const members = this.resolver.getMembersOf(scopeName, document.uri.fsPath);
        return members.find(m => m.name === memberName);
    }

    /**
     * Formats a symbol into a Markdown hover with signature, documentation, and member summary.
     */
    private formatSymbolHover(symbol: AzoraSymbol): vscode.MarkdownString {
        const md = new vscode.MarkdownString();
        md.isTrusted = true;

        // Format the signature line
        const signature = this.formatSignature(symbol);
        md.appendCodeblock(signature, 'azora');

        // Add documentation
        if (symbol.documentation) {
            md.appendMarkdown('\n---\n');
            md.appendMarkdown(symbol.documentation);
        }

        // For packs/enums/scopes with members, show a summary
        if (symbol.members.length > 0 && (symbol.kind === 'pack' || symbol.kind === 'enum' ||
            symbol.kind === 'fail' || symbol.kind === 'slot' || symbol.kind === 'scope')) {
            md.appendMarkdown('\n\n');
            const memberNames = symbol.members
                .filter(m => m.visibility !== 'confine')
                .slice(0, 10)
                .map(m => `\`${m.name}\``)
                .join(', ');
            if (memberNames) {
                const label = symbol.kind === 'enum' || symbol.kind === 'fail' || symbol.kind === 'slot'
                    ? 'Variants' : 'Members';
                md.appendMarkdown(`**${label}:** ${memberNames}`);
                if (symbol.members.filter(m => m.visibility !== 'confine').length > 10) {
                    md.appendMarkdown(` _and ${symbol.members.filter(m => m.visibility !== 'confine').length - 10} more..._`);
                }
            }
        }

        return md;
    }

    /**
     * Formats the type signature of a symbol as an Azora code string.
     */
    private formatSignature(symbol: AzoraSymbol): string {
        switch (symbol.kind) {
            case 'pack': {
                const generics = symbol.genericParams ? `<${symbol.genericParams.join(', ')}>` : '';
                const fields = symbol.members
                    .filter(m => m.kind === 'field' && m.visibility !== 'confine')
                    .map(m => `    ${m.mutability || 'var'} ${m.name}: ${m.type || 'Any'}`)
                    .join('\n');
                if (fields) {
                    return `pack ${symbol.name}${generics} {\n${fields}\n}`;
                }
                return `pack ${symbol.name}${generics}`;
            }

            case 'enum': {
                const variants = symbol.members.map(m => m.name).join(', ');
                return `enum ${symbol.name} { ${variants} }`;
            }

            case 'fail': {
                const variants = symbol.members.map(m => m.name).join(', ');
                return `fail ${symbol.name} { ${variants} }`;
            }

            case 'slot': {
                const variants = symbol.members.map(m => {
                    if (m.params.length > 0) {
                        const ps = m.params.map(p => `${p.name}: ${p.type || 'Any'}`).join(', ');
                        return `${m.name}(${ps})`;
                    }
                    return m.name;
                }).join(', ');
                return `slot ${symbol.name} { ${variants} }`;
            }

            case 'func':
            case 'task':
            case 'flow':
            case 'hook': {
                const generics = symbol.genericParams ? `<${symbol.genericParams.join(', ')}>` : '';
                const params = symbol.params.map(p => `${p.name}: ${p.type || 'Any'}`).join(', ');
                const ret = symbol.returnType ? `: ${symbol.returnType}` : '';
                return `${symbol.kind}${generics} ${symbol.name}(${params})${ret}`;
            }

            case 'method': {
                const params = symbol.params.map(p => `${p.name}: ${p.type || 'Any'}`).join(', ');
                const ret = symbol.returnType ? `: ${symbol.returnType}` : '';
                return `func ${symbol.name}(${params})${ret}`;
            }

            case 'property': {
                return `prop ${symbol.name}: ${symbol.type || 'Any'}`;
            }

            case 'view': {
                const params = symbol.params
                    .filter(p => p.name !== 'children')
                    .map(p => `${p.name}: ${p.type || 'Any'}`)
                    .join(', ');
                return `view ${symbol.name}(${params})`;
            }

            case 'scope': {
                return `scope ${symbol.name}`;
            }

            case 'solo': {
                return `solo ${symbol.name}`;
            }

            case 'wrap': {
                return `wrap ${symbol.name}`;
            }

            case 'var':
            case 'fin': {
                const mut = symbol.mutability || symbol.kind;
                return `${mut} ${symbol.name}: ${symbol.type || 'Any'}`;
            }

            case 'field': {
                const mut = symbol.mutability || 'var';
                return `${mut} ${symbol.name}: ${symbol.type || 'Any'}`;
            }

            case 'variant': {
                if (symbol.params.length > 0) {
                    const ps = symbol.params.map(p => `${p.name}: ${p.type || 'Any'}`).join(', ');
                    return `.${symbol.name}(${ps})`;
                }
                return `.${symbol.name}`;
            }

            case 'impl': {
                return `impl ${symbol.implTarget || symbol.name}`;
            }

            case 'bridge': {
                return symbol.name;
            }

            case 'test': {
                return `test "${symbol.name}"`;
            }

            default:
                return symbol.name;
        }
    }
}
