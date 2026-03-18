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
import * as path from 'path';
import * as fs from 'fs';
import { getStdlibFallbackSymbols } from './StdlibSymbols';

// ──────────────────────────────────────────────────
//  Symbol types
// ──────────────────────────────────────────────────

/** All possible symbol kinds in the Azora language. */
export type SymbolKind =
    | 'pack' | 'enum' | 'fail' | 'slot' | 'func' | 'view' | 'scope'
    | 'solo' | 'wrap' | 'var' | 'fin' | 'field' | 'method' | 'property'
    | 'variant' | 'bridge' | 'impl' | 'task' | 'flow' | 'hook' | 'test';

/** Represents a parsed symbol from an Azora source file. */
export interface AzoraSymbol {
    name: string;
    kind: SymbolKind;
    type?: string;
    members: AzoraSymbol[];
    params: Array<{ name: string; type?: string }>;
    returnType?: string;
    line: number;
    column: number;
    filePath: string;
    documentation?: string;
    genericParams?: string[];
    visibility?: 'expose' | 'confine' | '';
    mutability?: 'var' | 'fin' | 'rem' | '';
    implTarget?: string; // for impl blocks: the type name being implemented
    operatorName?: string; // for impl oper+, impl ctor, etc.
}

// ──────────────────────────────────────────────────
//  AzoraSymbolResolver
// ──────────────────────────────────────────────────

/** Parses Azora source files and provides symbol resolution for completion, navigation, hover, and references. */
export class AzoraSymbolResolver {
    private symbols: Map<string, AzoraSymbol[]> = new Map(); // filePath -> symbols
    private stdlibSymbols: AzoraSymbol[] = [];
    private stdlibLoaded = false;
    private workspaceRoot: string | undefined;

    constructor() {
        const folders = vscode.workspace.workspaceFolders;
        if (folders && folders.length > 0) {
            this.workspaceRoot = folders[0].uri.fsPath;
        }
    }

    // ── Public API ──

    /** Parses a single .az file and stores its extracted symbols. */
    parseFile(filePath: string, content: string): AzoraSymbol[] {
        const symbols = this.extractSymbols(filePath, content);
        this.symbols.set(filePath, symbols);
        return symbols;
    }

    /**
     * Remove cached symbols for a file (e.g., on file delete).
     */
    invalidateFile(filePath: string): void {
        this.symbols.delete(filePath);
    }

    /**
     * Get symbols for a specific file. If not yet parsed, returns empty.
     */
    getSymbolsForFile(filePath: string): AzoraSymbol[] {
        return this.symbols.get(filePath) || [];
    }

    /**
     * Get all parsed file paths.
     */
    getAllParsedFiles(): string[] {
        return Array.from(this.symbols.keys());
    }

    /**
     * Get all symbols across all parsed files plus stdlib.
     */
    getAllSymbols(): AzoraSymbol[] {
        const all: AzoraSymbol[] = [];
        for (const syms of this.symbols.values()) {
            all.push(...syms);
        }
        all.push(...this.getStdlibSymbols());
        return all;
    }

    /**
     * Find a symbol by name. Searches the given file first, then all files, then stdlib.
     */
    findSymbol(name: string, filePath: string): AzoraSymbol | undefined {
        // Search current file first
        const fileSyms = this.symbols.get(filePath) || [];
        const local = this.findInSymbols(name, fileSyms);
        if (local) { return local; }

        // Search imported files
        const imports = this.getImportsForFile(filePath);
        for (const imp of imports) {
            const impSyms = this.symbols.get(imp) || [];
            const found = this.findInSymbols(name, impSyms);
            if (found) { return found; }
        }

        // Search all other parsed files
        for (const [fp, syms] of this.symbols.entries()) {
            if (fp === filePath) { continue; }
            const found = this.findInSymbols(name, syms);
            if (found) { return found; }
        }

        // Search stdlib
        return this.findInSymbols(name, this.getStdlibSymbols());
    }

    /**
     * Get members of a type (pack fields, enum variants, scope members, impl methods, etc.)
     */
    getMembersOf(typeName: string, filePath: string): AzoraSymbol[] {
        const members: AzoraSymbol[] = [];

        const allSymbols = this.getAllSymbols();

        // Find the type declaration itself
        for (const sym of allSymbols) {
            if (sym.name === typeName && (sym.kind === 'pack' || sym.kind === 'enum' ||
                sym.kind === 'fail' || sym.kind === 'slot' || sym.kind === 'scope' ||
                sym.kind === 'solo' || sym.kind === 'wrap' || sym.kind === 'view')) {
                members.push(...sym.members);
            }
        }

        // Find impl blocks for this type
        for (const sym of allSymbols) {
            if (sym.kind === 'impl' && sym.implTarget === typeName) {
                members.push(...sym.members);
            }
        }

        // Deduplicate by name
        const seen = new Set<string>();
        return members.filter(m => {
            if (seen.has(m.name)) { return false; }
            seen.add(m.name);
            return true;
        });
    }

    /**
     * Resolve the type of a variable at a given line in a file.
     */
    getTypeOf(varName: string, filePath: string, line: number): string | undefined {
        const fileSyms = this.symbols.get(filePath) || [];

        // Search for variable declarations up to the given line
        for (const sym of fileSyms) {
            if ((sym.kind === 'var' || sym.kind === 'fin' || sym.kind === 'field') &&
                sym.name === varName && sym.line <= line && sym.type) {
                return sym.type;
            }
            // Check members of packs, scopes, etc.
            for (const member of sym.members) {
                if ((member.kind === 'var' || member.kind === 'fin' || member.kind === 'field') &&
                    member.name === varName && member.type) {
                    return member.type;
                }
            }
        }

        // Search function params
        for (const sym of fileSyms) {
            if ((sym.kind === 'func' || sym.kind === 'view' || sym.kind === 'task' ||
                 sym.kind === 'flow' || sym.kind === 'hook') && sym.line <= line) {
                for (const param of sym.params) {
                    if (param.name === varName && param.type) {
                        return param.type;
                    }
                }
            }
        }

        return undefined;
    }

    /**
     * Load and return stdlib symbols. Attempts to read from disk first.
     */
    getStdlibSymbols(): AzoraSymbol[] {
        if (this.stdlibLoaded) {
            return this.stdlibSymbols;
        }
        this.stdlibLoaded = true;
        this.stdlibSymbols = this.loadStdlibFromDisk() || getStdlibFallbackSymbols();
        return this.stdlibSymbols;
    }

    /**
     * Parse all .az files in the workspace.
     */
    parseWorkspace(): void {
        if (!this.workspaceRoot) { return; }

        // Find .az files recursively
        const azFiles = this.findAzFiles(this.workspaceRoot);
        for (const filePath of azFiles) {
            try {
                const content = fs.readFileSync(filePath, 'utf-8');
                this.parseFile(filePath, content);
            } catch {
                // Silently skip files that can't be read
            }
        }
    }

    /**
     * Get imports declared in a file and resolve them to file paths.
     */
    getImportsForFile(filePath: string): string[] {
        const fileSyms = this.symbols.get(filePath) || [];
        const imports: string[] = [];

        if (!this.workspaceRoot) { return imports; }

        // Look for use declarations in the file content
        // We stored these during parsing as special markers
        const content = this.getFileContent(filePath);
        if (!content) { return imports; }

        const lines = content.split('\n');
        for (const line of lines) {
            const trimmed = line.trim();
            const match = trimmed.match(/^use\s+(.+)$/);
            if (!match) { continue; }

            const importPath = match[1].trim();
            // Handle wildcard imports: use pages.*
            if (importPath.endsWith('.*')) {
                const dir = importPath.slice(0, -2).replace(/\./g, '/');
                const absDir = path.join(path.dirname(filePath), dir);
                if (fs.existsSync(absDir) && fs.statSync(absDir).isDirectory()) {
                    const files = fs.readdirSync(absDir);
                    for (const f of files) {
                        if (f.endsWith('.az')) {
                            imports.push(path.join(absDir, f));
                        }
                    }
                }
                // Also try from workspace root
                const absDirFromRoot = path.join(this.workspaceRoot, dir);
                if (absDirFromRoot !== absDir && fs.existsSync(absDirFromRoot) && fs.statSync(absDirFromRoot).isDirectory()) {
                    const files = fs.readdirSync(absDirFromRoot);
                    for (const f of files) {
                        if (f.endsWith('.az')) {
                            imports.push(path.join(absDirFromRoot, f));
                        }
                    }
                }
            }
            // Handle specific imports: use models.form_data
            else if (!importPath.startsWith('std') && !importPath.startsWith('engine') &&
                     importPath !== 'scope std' && importPath !== 'scope engine') {
                const parts = importPath.replace(/\./g, '/');
                const candidates = [
                    path.join(path.dirname(filePath), parts + '.az'),
                    path.join(path.dirname(filePath), parts, parts.split('/').pop() + '.az'),
                    path.join(this.workspaceRoot, parts + '.az'),
                ];
                for (const candidate of candidates) {
                    if (fs.existsSync(candidate)) {
                        imports.push(candidate);
                        break;
                    }
                }
            }
        }

        return imports;
    }

    // ── Private methods ──

    private getFileContent(filePath: string): string | undefined {
        try {
            return fs.readFileSync(filePath, 'utf-8');
        } catch {
            return undefined;
        }
    }

    private findAzFiles(dir: string, maxDepth: number = 6): string[] {
        const results: string[] = [];
        if (maxDepth <= 0) { return results; }

        try {
            const entries = fs.readdirSync(dir, { withFileTypes: true });
            for (const entry of entries) {
                const fullPath = path.join(dir, entry.name);
                if (entry.isDirectory()) {
                    // Skip node_modules, .git, out, build, etc.
                    if (['node_modules', '.git', 'out', 'build', '.gradle', 'target'].includes(entry.name)) {
                        continue;
                    }
                    results.push(...this.findAzFiles(fullPath, maxDepth - 1));
                } else if (entry.name.endsWith('.az')) {
                    results.push(fullPath);
                }
            }
        } catch {
            // Skip directories we can't read
        }

        return results;
    }

    private findInSymbols(name: string, symbols: AzoraSymbol[]): AzoraSymbol | undefined {
        for (const sym of symbols) {
            if (sym.name === name) { return sym; }
            // Search inside scope/pack/impl members
            for (const member of sym.members) {
                if (member.name === name) { return member; }
            }
        }
        return undefined;
    }

    /**
     * Attempt to load stdlib symbols from Internal/Std/ on disk.
     */
    private loadStdlibFromDisk(): AzoraSymbol[] | null {
        // Try to find Internal/Std/ relative to the workspace
        const candidates: string[] = [];
        if (this.workspaceRoot) {
            candidates.push(path.join(this.workspaceRoot, 'Internal', 'Std'));
            candidates.push(path.join(this.workspaceRoot, '..', 'Internal', 'Std'));
            // If workspace is the plugin dir itself, go up one level
            candidates.push(path.join(this.workspaceRoot, '..', '..', 'Internal', 'Std'));
        }

        for (const stdDir of candidates) {
            if (fs.existsSync(stdDir) && fs.statSync(stdDir).isDirectory()) {
                const azFiles = this.findAzFiles(stdDir, 4);
                if (azFiles.length === 0) { continue; }

                const allSymbols: AzoraSymbol[] = [];
                for (const filePath of azFiles) {
                    try {
                        const content = fs.readFileSync(filePath, 'utf-8');
                        const symbols = this.extractSymbols(filePath, content);
                        allSymbols.push(...symbols);
                    } catch {
                        // Skip files that can't be read
                    }
                }

                if (allSymbols.length > 0) {
                    return allSymbols;
                }
            }
        }

        return null;
    }

    // ──────────────────────────────────────────────────
    //  Symbol extraction (line-by-line regex scanning)
    // ──────────────────────────────────────────────────

    private extractSymbols(filePath: string, content: string): AzoraSymbol[] {
        const symbols: AzoraSymbol[] = [];
        const lines = content.split('\n');
        let i = 0;

        while (i < lines.length) {
            const line = lines[i];
            const trimmed = line.trim();

            // Skip empty lines and comments
            if (trimmed.length === 0 || trimmed.startsWith('//')) {
                i++;
                continue;
            }
            if (trimmed.startsWith('/*')) {
                // Skip block comments
                while (i < lines.length && !lines[i].includes('*/')) {
                    i++;
                }
                i++;
                continue;
            }

            // Collect preceding doc comments
            const doc = this.extractDocComment(lines, i);

            let match: RegExpMatchArray | null;

            // ── pack declaration ──
            match = trimmed.match(/^(?:expose\s+|confine\s+)?(pack)\s+([A-Z_][a-zA-Z0-9_]*)(?:<([^>]+)>)?\s*\{/);
            if (!match) {
                match = trimmed.match(/^(?:expose\s+|confine\s+)?(pack)\s+([A-Z_][a-zA-Z0-9_]*)(?:<([^>]+)>)?/);
            }
            if (match && match[1] === 'pack') {
                const packName = match[2];
                const genericParams = match[3] ? match[3].split(',').map(s => s.trim()) : undefined;
                const visibility = trimmed.startsWith('expose') ? 'expose' as const : trimmed.startsWith('confine') ? 'confine' as const : '' as const;
                const blockEnd = this.findBlockEnd(lines, i);
                const members = this.extractPackFields(lines, i, blockEnd, filePath);

                symbols.push({
                    name: packName,
                    kind: 'pack',
                    members,
                    params: [],
                    line: i,
                    column: line.indexOf(packName),
                    filePath,
                    documentation: doc,
                    genericParams,
                    visibility,
                });
                i = blockEnd + 1;
                continue;
            }

            // ── enum declaration ──
            match = trimmed.match(/^(?:expose\s+|confine\s+)?(enum)\s+([A-Z_][a-zA-Z0-9_]*)(?:\(([^)]*)\))?\s*\{/);
            if (!match) {
                match = trimmed.match(/^(?:expose\s+|confine\s+)?(enum)\s+([A-Z_][a-zA-Z0-9_]*)(?:\(([^)]*)\))?/);
            }
            if (match && match[1] === 'enum') {
                const enumName = match[2];
                const enumParams = match[3] ? this.parseParamList(match[3]) : [];
                const blockEnd = this.findBlockEnd(lines, i);
                const variants = this.extractEnumVariants(lines, i, blockEnd, filePath);

                symbols.push({
                    name: enumName,
                    kind: 'enum',
                    members: variants,
                    params: enumParams,
                    line: i,
                    column: line.indexOf(enumName),
                    filePath,
                    documentation: doc,
                });
                i = blockEnd + 1;
                continue;
            }

            // ── fail declaration ──
            match = trimmed.match(/^(fail)\s+([A-Z_][a-zA-Z0-9_]*)\s*\{/);
            if (match) {
                const failName = match[2];
                const blockEnd = this.findBlockEnd(lines, i);
                const variants = this.extractEnumVariants(lines, i, blockEnd, filePath);

                symbols.push({
                    name: failName,
                    kind: 'fail',
                    members: variants,
                    params: [],
                    line: i,
                    column: line.indexOf(failName),
                    filePath,
                    documentation: doc,
                });
                i = blockEnd + 1;
                continue;
            }

            // ── slot declaration ──
            match = trimmed.match(/^(?:expose\s+|confine\s+)?(slot)\s+([A-Z_][a-zA-Z0-9_]*)\s*\{/);
            if (match) {
                const slotName = match[2];
                const blockEnd = this.findBlockEnd(lines, i);
                const variants = this.extractSlotVariants(lines, i, blockEnd, filePath);

                symbols.push({
                    name: slotName,
                    kind: 'slot',
                    members: variants,
                    params: [],
                    line: i,
                    column: line.indexOf(slotName),
                    filePath,
                    documentation: doc,
                });
                i = blockEnd + 1;
                continue;
            }

            // ── scope declaration ──
            match = trimmed.match(/^(?:expose\s+)?(scope)\s+([A-Za-z_][a-zA-Z0-9_]*)\s*\{/);
            if (match) {
                const scopeName = match[2];
                const blockEnd = this.findBlockEnd(lines, i);
                const members = this.extractScopeMembers(lines, i + 1, blockEnd, filePath);

                symbols.push({
                    name: scopeName,
                    kind: 'scope',
                    members,
                    params: [],
                    line: i,
                    column: line.indexOf(scopeName),
                    filePath,
                    documentation: doc,
                });
                i = blockEnd + 1;
                continue;
            }

            // ── view declaration ──
            match = trimmed.match(/^(?:expose\s+)?(view)\s+([A-Z_][a-zA-Z0-9_]*)\s*\(/);
            if (match) {
                const viewName = match[2];
                const paramsStr = this.extractParenContent(lines, i, line.indexOf('('));
                const params = this.parseParamList(paramsStr);
                const blockEnd = this.findBlockEnd(lines, i);

                symbols.push({
                    name: viewName,
                    kind: 'view',
                    members: [],
                    params,
                    line: i,
                    column: line.indexOf(viewName),
                    filePath,
                    documentation: doc,
                });
                i = blockEnd + 1;
                continue;
            }

            // ── impl block ──
            // impl ctor for TypeName
            match = trimmed.match(/^impl\s+(ctor|dtor)(?:\s*\(([^)]*)\))?\s+for\s+([A-Z_][a-zA-Z0-9_]*)/);
            if (match) {
                const what = match[1];
                const params = match[2] ? this.parseParamList(match[2]) : [];
                const targetType = match[3];
                const blockEnd = this.findBlockEnd(lines, i);

                symbols.push({
                    name: `impl ${what} for ${targetType}`,
                    kind: 'impl',
                    implTarget: targetType,
                    operatorName: what,
                    members: [{
                        name: what,
                        kind: 'method',
                        params,
                        members: [],
                        line: i,
                        column: 0,
                        filePath,
                    }],
                    params: [],
                    line: i,
                    column: 0,
                    filePath,
                });
                i = blockEnd + 1;
                continue;
            }

            // impl oper+ for TypeName
            match = trimmed.match(/^impl\s+(oper\S+)\s+for\s+([A-Z_][a-zA-Z0-9_]*)(?:<[^>]*>)?/);
            if (match) {
                const operName = match[1];
                const targetType = match[2];
                const blockEnd = this.findBlockEnd(lines, i);

                symbols.push({
                    name: `impl ${operName} for ${targetType}`,
                    kind: 'impl',
                    implTarget: targetType,
                    operatorName: operName,
                    members: [{
                        name: operName,
                        kind: 'method',
                        params: [],
                        members: [],
                        line: i,
                        column: 0,
                        filePath,
                    }],
                    params: [],
                    line: i,
                    column: 0,
                    filePath,
                });
                i = blockEnd + 1;
                continue;
            }

            // impl TypeName { ... }
            match = trimmed.match(/^impl\s+([A-Z_][a-zA-Z0-9_]*)(?:<[^>]*>)?\s*\{/);
            if (match) {
                const targetType = match[1];
                const blockEnd = this.findBlockEnd(lines, i);
                const members = this.extractImplMembers(lines, i + 1, blockEnd, filePath);

                symbols.push({
                    name: `impl ${targetType}`,
                    kind: 'impl',
                    implTarget: targetType,
                    members,
                    params: [],
                    line: i,
                    column: 0,
                    filePath,
                    documentation: doc,
                });
                i = blockEnd + 1;
                continue;
            }

            // ── solo declaration ──
            match = trimmed.match(/^(?:expose\s+|confine\s+)?(solo)\s+([A-Z_][a-zA-Z0-9_]*)\s*\{/);
            if (match) {
                const soloName = match[2];
                const blockEnd = this.findBlockEnd(lines, i);
                const members = this.extractScopeMembers(lines, i + 1, blockEnd, filePath);

                symbols.push({
                    name: soloName,
                    kind: 'solo',
                    members,
                    params: [],
                    line: i,
                    column: line.indexOf(soloName),
                    filePath,
                    documentation: doc,
                });
                i = blockEnd + 1;
                continue;
            }

            // ── wrap declaration ──
            match = trimmed.match(/^(?:expose\s+|confine\s+)?(wrap)\s+([A-Z_][a-zA-Z0-9_]*)\s*\{/);
            if (match) {
                const wrapName = match[2];
                const blockEnd = this.findBlockEnd(lines, i);
                const members = this.extractWrapMembers(lines, i + 1, blockEnd, filePath);

                symbols.push({
                    name: wrapName,
                    kind: 'wrap',
                    members,
                    params: [],
                    line: i,
                    column: line.indexOf(wrapName),
                    filePath,
                    documentation: doc,
                });
                i = blockEnd + 1;
                continue;
            }

            // ── bridge declaration ──
            match = trimmed.match(/^(bridge)\s+\.([A-Z_][A-Z0-9_]*)\s*\{/);
            if (match) {
                const bridgeTarget = match[2];
                const blockEnd = this.findBlockEnd(lines, i);
                const members = this.extractBridgeMembers(lines, i + 1, blockEnd, filePath);

                symbols.push({
                    name: `bridge .${bridgeTarget}`,
                    kind: 'bridge',
                    members,
                    params: [],
                    line: i,
                    column: 0,
                    filePath,
                    documentation: doc,
                });
                i = blockEnd + 1;
                continue;
            }

            // ── func/task/flow/hook declarations ──
            match = trimmed.match(/^(?:expose\s+|confine\s+)?(?:suspend\s+)?(func|task|flow|hook)(?:<([^>]+)>)?\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
            if (match) {
                const funcKind = match[1] as SymbolKind;
                const genericParams = match[2] ? match[2].split(',').map(s => s.trim()) : undefined;
                const funcName = match[3];
                const paramsStr = this.extractParenContent(lines, i, line.indexOf('(', line.indexOf(funcName)));
                const params = this.parseParamList(paramsStr);
                const returnType = this.extractReturnType(lines, i, paramsStr);
                const blockEnd = this.findBlockEnd(lines, i);
                const visibility = trimmed.startsWith('expose') ? 'expose' as const : trimmed.startsWith('confine') ? 'confine' as const : '' as const;

                symbols.push({
                    name: funcName,
                    kind: funcKind,
                    members: [],
                    params,
                    returnType,
                    line: i,
                    column: line.indexOf(funcName),
                    filePath,
                    documentation: doc,
                    genericParams,
                    visibility,
                });
                i = blockEnd + 1;
                continue;
            }

            // ── test declaration ──
            match = trimmed.match(/^(test)\s+"([^"]+)"/);
            if (match) {
                const testName = match[2];
                const blockEnd = this.findBlockEnd(lines, i);

                symbols.push({
                    name: testName,
                    kind: 'test',
                    members: [],
                    params: [],
                    line: i,
                    column: line.indexOf(testName),
                    filePath,
                    documentation: doc,
                });
                i = blockEnd + 1;
                continue;
            }

            // ── Top-level var/fin/rem declarations ──
            match = trimmed.match(/^(?:expose\s+|confine\s+)?(var|fin|rem)\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\s*:\s*([^\s=]+))?\s*(?:=\s*(.+))?$/);
            if (match) {
                const mutKind = match[1] as 'var' | 'fin' | 'rem';
                const varName = match[2];
                let varType = match[3] || undefined;
                const initializer = match[4] || undefined;

                // Try to infer type from initializer if no explicit type
                if (!varType && initializer) {
                    varType = this.inferTypeFromInitializer(initializer);
                }

                symbols.push({
                    name: varName,
                    kind: mutKind === 'rem' ? 'var' : mutKind,
                    type: varType,
                    members: [],
                    params: [],
                    line: i,
                    column: line.indexOf(varName),
                    filePath,
                    documentation: doc,
                    mutability: mutKind,
                });
                i++;
                continue;
            }

            i++;
        }

        return symbols;
    }

    // ──────────────────────────────────────────────────
    //  Field/member extraction helpers
    // ──────────────────────────────────────────────────

    private extractPackFields(lines: string[], startLine: number, endLine: number, filePath: string): AzoraSymbol[] {
        const fields: AzoraSymbol[] = [];
        let braceCount = 0;
        let insidePack = false;

        for (let i = startLine; i <= endLine; i++) {
            const line = lines[i];
            for (const ch of line) {
                if (ch === '{') { braceCount++; insidePack = true; }
                if (ch === '}') { braceCount--; }
            }

            // Only extract fields at the top level of the pack (braceCount === 1)
            if (!insidePack || braceCount !== 1) { continue; }

            const trimmed = line.trim();
            const match = trimmed.match(/^(?:confine\s+)?(var|fin)\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\s*:\s*([^\s=]+))?\s*(?:=\s*(.+))?$/);
            if (match) {
                const mutKind = match[1] as 'var' | 'fin';
                const fieldName = match[2];
                let fieldType = match[3] || undefined;
                const initializer = match[4] || undefined;

                if (!fieldType && initializer) {
                    fieldType = this.inferTypeFromInitializer(initializer);
                }

                fields.push({
                    name: fieldName,
                    kind: 'field',
                    type: fieldType,
                    members: [],
                    params: [],
                    line: i,
                    column: line.indexOf(fieldName),
                    filePath,
                    mutability: mutKind,
                    visibility: trimmed.startsWith('confine') ? 'confine' : '',
                });
            }
        }

        return fields;
    }

    private extractEnumVariants(lines: string[], startLine: number, endLine: number, filePath: string): AzoraSymbol[] {
        const variants: AzoraSymbol[] = [];
        let braceCount = 0;
        let foundOpen = false;

        for (let i = startLine; i <= endLine; i++) {
            const line = lines[i];
            for (const ch of line) {
                if (ch === '{') { braceCount++; foundOpen = true; }
                if (ch === '}') { braceCount--; }
            }

            if (!foundOpen || braceCount !== 1) { continue; }

            const trimmed = line.trim();
            if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.length === 0) { continue; }
            if (trimmed === '{' || trimmed === '}') { continue; }

            // Handle comma-separated variants on one line: Red, Green, Blue
            // Also handle variants with params: North(1), South(2)
            const variantText = trimmed.replace(/,$/, '');
            const parts = variantText.split(',');
            for (const part of parts) {
                const p = part.trim();
                if (p.length === 0) { continue; }
                const vm = p.match(/^([A-Z_][a-zA-Z0-9_]*)(?:\(([^)]*)\))?/);
                if (vm) {
                    const params = vm[2] ? this.parseParamList(vm[2]) : [];
                    variants.push({
                        name: vm[1],
                        kind: 'variant',
                        members: [],
                        params,
                        line: i,
                        column: line.indexOf(vm[1]),
                        filePath,
                    });
                }
            }
        }

        return variants;
    }

    private extractSlotVariants(lines: string[], startLine: number, endLine: number, filePath: string): AzoraSymbol[] {
        const variants: AzoraSymbol[] = [];
        let braceCount = 0;
        let foundOpen = false;

        for (let i = startLine; i <= endLine; i++) {
            const line = lines[i];
            for (const ch of line) {
                if (ch === '{') { braceCount++; foundOpen = true; }
                if (ch === '}') { braceCount--; }
            }

            if (!foundOpen || braceCount !== 1) { continue; }

            const trimmed = line.trim();
            if (trimmed.startsWith('//') || trimmed.length === 0) { continue; }

            const vm = trimmed.match(/^([A-Z_][a-zA-Z0-9_]*)(?:\(([^)]*)\))?/);
            if (vm) {
                const params = vm[2] ? this.parseParamList(vm[2]) : [];
                variants.push({
                    name: vm[1],
                    kind: 'variant',
                    members: [],
                    params,
                    line: i,
                    column: line.indexOf(vm[1]),
                    filePath,
                });
            }
        }

        return variants;
    }

    private extractScopeMembers(lines: string[], startLine: number, endLine: number, filePath: string): AzoraSymbol[] {
        const members: AzoraSymbol[] = [];
        let i = startLine;

        while (i <= endLine) {
            const line = lines[i];
            const trimmed = line.trim();

            if (trimmed.length === 0 || trimmed.startsWith('//') || trimmed === '{' || trimmed === '}') {
                i++;
                continue;
            }

            // Skip block comments
            if (trimmed.startsWith('/*')) {
                while (i <= endLine && !lines[i].includes('*/')) { i++; }
                i++;
                continue;
            }

            // Skip doc comments (/**) but extract them
            const doc = this.extractDocComment(lines, i);

            let match: RegExpMatchArray | null;

            // Nested scope
            match = trimmed.match(/^(?:expose\s+)?(scope)\s+([A-Za-z_][a-zA-Z0-9_]*)\s*\{/);
            if (match) {
                const scopeName = match[2];
                const blockEnd = this.findBlockEnd(lines, i);
                const nestedMembers = this.extractScopeMembers(lines, i + 1, blockEnd, filePath);

                members.push({
                    name: scopeName,
                    kind: 'scope',
                    members: nestedMembers,
                    params: [],
                    line: i,
                    column: line.indexOf(scopeName),
                    filePath,
                    documentation: doc,
                });
                i = blockEnd + 1;
                continue;
            }

            // Pack inside scope
            match = trimmed.match(/^(?:expose\s+|confine\s+)?(pack)\s+([A-Z_][a-zA-Z0-9_]*)(?:<([^>]+)>)?\s*\{/);
            if (!match) {
                match = trimmed.match(/^(?:expose\s+|confine\s+)?(pack)\s+([A-Z_][a-zA-Z0-9_]*)(?:<([^>]+)>)?/);
            }
            if (match && match[1] === 'pack') {
                const packName = match[2];
                const genericParams = match[3] ? match[3].split(',').map(s => s.trim()) : undefined;
                const blockEnd = this.findBlockEnd(lines, i);
                const packMembers = this.extractPackFields(lines, i, blockEnd, filePath);

                members.push({
                    name: packName,
                    kind: 'pack',
                    members: packMembers,
                    params: [],
                    line: i,
                    column: line.indexOf(packName),
                    filePath,
                    documentation: doc,
                    genericParams,
                });
                i = blockEnd + 1;
                continue;
            }

            // Enum inside scope
            match = trimmed.match(/^(?:expose\s+|confine\s+)?(enum)\s+([A-Z_][a-zA-Z0-9_]*)(?:\(([^)]*)\))?\s*\{/);
            if (match && match[1] === 'enum') {
                const enumName = match[2];
                const blockEnd = this.findBlockEnd(lines, i);
                const variants = this.extractEnumVariants(lines, i, blockEnd, filePath);

                members.push({
                    name: enumName,
                    kind: 'enum',
                    members: variants,
                    params: [],
                    line: i,
                    column: line.indexOf(enumName),
                    filePath,
                    documentation: doc,
                });
                i = blockEnd + 1;
                continue;
            }

            // Fail inside scope
            match = trimmed.match(/^(fail)\s+([A-Z_][a-zA-Z0-9_]*)\s*\{/);
            if (match) {
                const failName = match[2];
                const blockEnd = this.findBlockEnd(lines, i);
                const variants = this.extractEnumVariants(lines, i, blockEnd, filePath);

                members.push({
                    name: failName,
                    kind: 'fail',
                    members: variants,
                    params: [],
                    line: i,
                    column: line.indexOf(failName),
                    filePath,
                    documentation: doc,
                });
                i = blockEnd + 1;
                continue;
            }

            // Impl inside scope
            match = trimmed.match(/^impl\s+([A-Z_][a-zA-Z0-9_]*)(?:<[^>]*>)?\s*\{/);
            if (match) {
                const targetType = match[1];
                const blockEnd = this.findBlockEnd(lines, i);
                const implMembers = this.extractImplMembers(lines, i + 1, blockEnd, filePath);

                members.push({
                    name: `impl ${targetType}`,
                    kind: 'impl',
                    implTarget: targetType,
                    members: implMembers,
                    params: [],
                    line: i,
                    column: 0,
                    filePath,
                    documentation: doc,
                });
                i = blockEnd + 1;
                continue;
            }

            // impl ctor for TypeName (no braces)
            match = trimmed.match(/^impl\s+(ctor|dtor)\s+for\s+([A-Z_][a-zA-Z0-9_]*)/);
            if (match) {
                const what = match[1];
                const targetType = match[2];
                // Check if there's a block
                if (trimmed.includes('{')) {
                    const blockEnd = this.findBlockEnd(lines, i);
                    i = blockEnd + 1;
                } else {
                    i++;
                }
                members.push({
                    name: `impl ${what} for ${targetType}`,
                    kind: 'impl',
                    implTarget: targetType,
                    operatorName: what,
                    members: [{
                        name: what,
                        kind: 'method',
                        params: [],
                        members: [],
                        line: i - 1,
                        column: 0,
                        filePath,
                    }],
                    params: [],
                    line: i - 1,
                    column: 0,
                    filePath,
                });
                continue;
            }

            // impl oper for TypeName
            match = trimmed.match(/^impl\s+(oper\S+)\s+for\s+([A-Z_][a-zA-Z0-9_]*)(?:<[^>]*>)?/);
            if (match) {
                const operName = match[1];
                const targetType = match[2];
                const blockEnd = this.findBlockEnd(lines, i);

                members.push({
                    name: `impl ${operName} for ${targetType}`,
                    kind: 'impl',
                    implTarget: targetType,
                    operatorName: operName,
                    members: [{
                        name: operName,
                        kind: 'method',
                        params: [],
                        members: [],
                        line: i,
                        column: 0,
                        filePath,
                    }],
                    params: [],
                    line: i,
                    column: 0,
                    filePath,
                });
                i = blockEnd + 1;
                continue;
            }

            // View inside scope
            match = trimmed.match(/^(?:expose\s+)?(view)\s+([A-Z_][a-zA-Z0-9_]*)\s*\(/);
            if (match) {
                const viewName = match[2];
                const paramsStr = this.extractParenContent(lines, i, line.indexOf('('));
                const params = this.parseParamList(paramsStr);
                const blockEnd = this.findBlockEnd(lines, i);

                members.push({
                    name: viewName,
                    kind: 'view',
                    members: [],
                    params,
                    line: i,
                    column: line.indexOf(viewName),
                    filePath,
                    documentation: doc,
                });
                i = blockEnd + 1;
                continue;
            }

            // Function inside scope
            match = trimmed.match(/^(?:expose\s+|confine\s+)?(?:suspend\s+)?(func|task|flow|hook)(?:<([^>]+)>)?\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
            if (match) {
                const funcKind = match[1] as SymbolKind;
                const genericParams = match[2] ? match[2].split(',').map(s => s.trim()) : undefined;
                const funcName = match[3];
                const paramsStr = this.extractParenContent(lines, i, line.indexOf('(', line.indexOf(funcName)));
                const params = this.parseParamList(paramsStr);
                const returnType = this.extractReturnType(lines, i, paramsStr);
                const blockEnd = this.findBlockEnd(lines, i);

                members.push({
                    name: funcName,
                    kind: funcKind,
                    members: [],
                    params,
                    returnType,
                    line: i,
                    column: line.indexOf(funcName),
                    filePath,
                    documentation: doc,
                    genericParams,
                });
                i = blockEnd + 1;
                continue;
            }

            // Expression-bodied function (func name(...): Type = expr)
            match = trimmed.match(/^(?:expose\s+|confine\s+)?(?:suspend\s+)?(func|task|flow|hook)(?:<([^>]+)>)?\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
            if (match) {
                // Already handled above
                i++;
                continue;
            }

            // Variable/constant inside scope
            match = trimmed.match(/^(?:expose\s+|confine\s+)?(var|fin)\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\s*:\s*([^\s=]+))?\s*(?:=\s*(.+))?$/);
            if (match) {
                const mutKind = match[1] as 'var' | 'fin';
                const varName = match[2];
                let varType = match[3] || undefined;
                const initializer = match[4] || undefined;

                if (!varType && initializer) {
                    varType = this.inferTypeFromInitializer(initializer);
                }

                members.push({
                    name: varName,
                    kind: mutKind,
                    type: varType,
                    members: [],
                    params: [],
                    line: i,
                    column: line.indexOf(varName),
                    filePath,
                    documentation: doc,
                    mutability: mutKind,
                });
                i++;
                continue;
            }

            // Bridge inside scope
            match = trimmed.match(/^(bridge)\s+\.([A-Z_][A-Z0-9_]*)\s*\{/);
            if (match) {
                const bridgeTarget = match[2];
                const blockEnd = this.findBlockEnd(lines, i);
                const bridgeMembers = this.extractBridgeMembers(lines, i + 1, blockEnd, filePath);

                members.push({
                    name: `bridge .${bridgeTarget}`,
                    kind: 'bridge',
                    members: bridgeMembers,
                    params: [],
                    line: i,
                    column: 0,
                    filePath,
                });
                i = blockEnd + 1;
                continue;
            }

            i++;
        }

        return members;
    }

    private extractImplMembers(lines: string[], startLine: number, endLine: number, filePath: string): AzoraSymbol[] {
        const members: AzoraSymbol[] = [];
        let i = startLine;

        while (i <= endLine) {
            const line = lines[i];
            const trimmed = line.trim();

            if (trimmed.length === 0 || trimmed.startsWith('//') || trimmed === '{' || trimmed === '}') {
                i++;
                continue;
            }

            // Skip block/doc comments but extract doc
            if (trimmed.startsWith('/*') || trimmed.startsWith('/**')) {
                while (i <= endLine && !lines[i].includes('*/')) { i++; }
                i++;
                continue;
            }

            const doc = this.extractDocComment(lines, i);
            let match: RegExpMatchArray | null;

            // func inside impl
            match = trimmed.match(/^(?:confine\s+)?(?:suspend\s+)?(func)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
            if (match) {
                const funcName = match[2];
                const paramsStr = this.extractParenContent(lines, i, line.indexOf('(', line.indexOf(funcName)));
                const params = this.parseParamList(paramsStr);
                const returnType = this.extractReturnType(lines, i, paramsStr);
                const blockEnd = this.findBlockEnd(lines, i);

                members.push({
                    name: funcName,
                    kind: 'method',
                    members: [],
                    params,
                    returnType,
                    line: i,
                    column: line.indexOf(funcName),
                    filePath,
                    documentation: doc,
                    visibility: trimmed.startsWith('confine') ? 'confine' : '',
                });
                i = blockEnd + 1;
                continue;
            }

            // prop inside impl
            match = trimmed.match(/^(?:confine\s+)?(prop)\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\s*:\s*([^\s={]+))?/);
            if (match) {
                const propName = match[2];
                const propType = match[3] || undefined;
                // Check if prop has a block
                if (trimmed.includes('{')) {
                    const blockEnd = this.findBlockEnd(lines, i);
                    i = blockEnd + 1;
                } else {
                    i++;
                }

                members.push({
                    name: propName,
                    kind: 'property',
                    type: propType,
                    members: [],
                    params: [],
                    line: i - 1,
                    column: line.indexOf(propName),
                    filePath,
                    documentation: doc,
                    visibility: trimmed.startsWith('confine') ? 'confine' : '',
                });
                continue;
            }

            // impl ctor(...)
            match = trimmed.match(/^impl\s+(ctor)(?:\s*\(([^)]*)\))?/);
            if (match) {
                const params = match[2] ? this.parseParamList(match[2]) : [];
                if (trimmed.includes('{')) {
                    const blockEnd = this.findBlockEnd(lines, i);
                    i = blockEnd + 1;
                } else {
                    i++;
                }

                members.push({
                    name: 'ctor',
                    kind: 'method',
                    members: [],
                    params,
                    line: i - 1,
                    column: 0,
                    filePath,
                    documentation: doc,
                });
                continue;
            }

            i++;
        }

        return members;
    }

    private extractBridgeMembers(lines: string[], startLine: number, endLine: number, filePath: string): AzoraSymbol[] {
        const members: AzoraSymbol[] = [];

        for (let i = startLine; i <= endLine; i++) {
            const trimmed = lines[i].trim();
            if (trimmed.length === 0 || trimmed.startsWith('//') || trimmed === '}') { continue; }

            const match = trimmed.match(/^func\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^)]*)\)(?:\s*:\s*(\S+))?/);
            if (match) {
                const funcName = match[1];
                const params = this.parseParamList(match[2]);
                const returnType = match[3] || undefined;

                members.push({
                    name: funcName,
                    kind: 'func',
                    members: [],
                    params,
                    returnType,
                    line: i,
                    column: lines[i].indexOf(funcName),
                    filePath,
                });
            }
        }

        return members;
    }

    private extractWrapMembers(lines: string[], startLine: number, endLine: number, filePath: string): AzoraSymbol[] {
        const members: AzoraSymbol[] = [];

        for (let i = startLine; i <= endLine; i++) {
            const trimmed = lines[i].trim();
            if (trimmed.length === 0 || trimmed.startsWith('//') || trimmed === '}') { continue; }

            // solo references in wrap: solo Logger; solo Config
            const match = trimmed.match(/^solo\s+([A-Z_][a-zA-Z0-9_]*)/);
            if (match) {
                members.push({
                    name: match[1],
                    kind: 'solo',
                    members: [],
                    params: [],
                    line: i,
                    column: lines[i].indexOf(match[1]),
                    filePath,
                });
            }
        }

        return members;
    }

    // ──────────────────────────────────────────────────
    //  Parsing utilities
    // ──────────────────────────────────────────────────

    /**
     * Find the end of a brace-delimited block starting at the given line.
     */
    private findBlockEnd(lines: string[], startLine: number): number {
        let braceCount = 0;
        let foundOpen = false;

        for (let i = startLine; i < lines.length; i++) {
            const line = lines[i];
            // Skip characters inside strings
            let inString = false;
            let stringChar = '';
            for (let j = 0; j < line.length; j++) {
                const ch = line[j];
                if (inString) {
                    if (ch === stringChar && (j === 0 || line[j - 1] !== '\\')) {
                        inString = false;
                    }
                    continue;
                }
                if (ch === '"' || ch === "'") {
                    inString = true;
                    stringChar = ch;
                    continue;
                }
                if (ch === '/' && j + 1 < line.length && line[j + 1] === '/') {
                    break; // Rest of line is comment
                }
                if (ch === '{') {
                    braceCount++;
                    foundOpen = true;
                } else if (ch === '}') {
                    braceCount--;
                    if (foundOpen && braceCount === 0) {
                        return i;
                    }
                }
            }
        }

        // No matching brace found — return the start line
        return startLine;
    }

    /**
     * Extract the content inside parentheses starting at a given position,
     * handling multi-line params and nested parens.
     */
    private extractParenContent(lines: string[], startLine: number, startCol: number): string {
        let parenCount = 0;
        let result = '';
        let started = false;

        for (let i = startLine; i < lines.length; i++) {
            const line = lines[i];
            const start = (i === startLine) ? startCol : 0;

            for (let j = start; j < line.length; j++) {
                const ch = line[j];
                if (ch === '(') {
                    if (started) { result += ch; }
                    parenCount++;
                    started = true;
                } else if (ch === ')') {
                    parenCount--;
                    if (parenCount === 0) {
                        return result;
                    }
                    result += ch;
                } else if (started) {
                    result += ch;
                }
            }
            if (started) { result += ' '; }
        }

        return result;
    }

    /**
     * Parse a comma-separated parameter list: "a: Int, b: String" -> [{name: "a", type: "Int"}, ...]
     */
    private parseParamList(paramsStr: string): Array<{ name: string; type?: string }> {
        const params: Array<{ name: string; type?: string }> = [];
        if (!paramsStr || paramsStr.trim().length === 0) { return params; }

        // Split by comma, but respect nested parens and angle brackets
        const parts = this.splitByComma(paramsStr);

        for (const part of parts) {
            const trimmed = part.trim();
            if (trimmed.length === 0) { continue; }

            // Handle: name: Type = default
            const match = trimmed.match(/^(?:mut\s+|ref\s+)?([a-zA-Z_][a-zA-Z0-9_]*)(?:\s*:\s*(.+?))?(?:\s*=\s*.+)?$/);
            if (match) {
                const paramName = match[1];
                let paramType = match[2]?.trim() || undefined;
                // Clean up type — remove trailing default values
                if (paramType) {
                    // Handle function types like () -> Unit
                    // Don't split on = inside parens
                    const eqIdx = this.findTopLevelEquals(paramType);
                    if (eqIdx >= 0) {
                        paramType = paramType.substring(0, eqIdx).trim();
                    }
                }
                params.push({ name: paramName, type: paramType });
            }
        }

        return params;
    }

    private splitByComma(str: string): string[] {
        const parts: string[] = [];
        let current = '';
        let depth = 0; // tracks (), <>, []

        for (let i = 0; i < str.length; i++) {
            const ch = str[i];
            if (ch === '(' || ch === '<' || ch === '[') { depth++; }
            if (ch === ')' || ch === '>' || ch === ']') { depth--; }
            if (ch === ',' && depth === 0) {
                parts.push(current);
                current = '';
            } else {
                current += ch;
            }
        }
        if (current.trim().length > 0) {
            parts.push(current);
        }

        return parts;
    }

    private findTopLevelEquals(str: string): number {
        let depth = 0;
        for (let i = 0; i < str.length; i++) {
            const ch = str[i];
            if (ch === '(' || ch === '<' || ch === '[') { depth++; }
            if (ch === ')' || ch === '>' || ch === ']') { depth--; }
            if (ch === '=' && depth === 0 && (i === 0 || str[i - 1] !== '!' && str[i - 1] !== '<' && str[i - 1] !== '>')) {
                return i;
            }
        }
        return -1;
    }

    /**
     * Extract the return type from a function declaration line.
     */
    private extractReturnType(lines: string[], startLine: number, paramsStr: string): string | undefined {
        // Look for ): ReturnType pattern after the params
        // The return type is after the closing paren and a colon
        const line = lines[startLine];

        // Find the closing paren of the params
        let parenCount = 0;
        let foundOpen = false;
        let closeParenIdx = -1;

        for (let i = startLine; i < lines.length && i <= startLine + 5; i++) {
            const l = lines[i];
            for (let j = (i === startLine ? 0 : 0); j < l.length; j++) {
                if (l[j] === '(') { parenCount++; foundOpen = true; }
                if (l[j] === ')') {
                    parenCount--;
                    if (foundOpen && parenCount === 0) {
                        closeParenIdx = j;
                        // Look for : after )
                        const rest = l.substring(j + 1).trim();
                        const rtMatch = rest.match(/^:\s*([^\s{=]+(?:![A-Z][a-zA-Z0-9_]*)?)/);
                        if (rtMatch) {
                            return rtMatch[1];
                        }
                        // Check next line
                        if (i + 1 < lines.length) {
                            const nextLine = lines[i + 1].trim();
                            const rtMatch2 = nextLine.match(/^:\s*([^\s{=]+(?:![A-Z][a-zA-Z0-9_]*)?)/);
                            if (rtMatch2) {
                                return rtMatch2[1];
                            }
                        }
                        return undefined;
                    }
                }
            }
        }

        return undefined;
    }

    /**
     * Infer a type from an initializer expression.
     */
    private inferTypeFromInitializer(init: string): string | undefined {
        const trimmed = init.trim();

        // String literal
        if (trimmed.startsWith('"')) { return 'String'; }
        // Char literal
        if (trimmed.startsWith("'") && trimmed.length >= 3) { return 'Char'; }
        // Boolean
        if (trimmed === 'true' || trimmed === 'false') { return 'Bool'; }
        // Real (has a dot)
        if (/^-?\d+\.\d+$/.test(trimmed)) { return 'Real'; }
        // Int
        if (/^-?\d+$/.test(trimmed)) { return 'Int'; }
        // Array literal
        if (trimmed.startsWith('[')) { return undefined; } // Can't infer element type easily
        // Constructor call: TypeName(...)
        const ctorMatch = trimmed.match(/^([A-Z][a-zA-Z0-9_]*)(?:<[^>]+>)?\s*\(/);
        if (ctorMatch) { return ctorMatch[1]; }
        // Modifier() chain
        if (trimmed.startsWith('Modifier')) { return 'Modifier'; }

        return undefined;
    }

    /**
     * Extract doc comments (/** ... *​/) preceding a line.
     */
    private extractDocComment(lines: string[], lineIdx: number): string | undefined {
        // Look backwards for a doc comment block ending just before this line
        let i = lineIdx - 1;

        // Skip blank lines
        while (i >= 0 && lines[i].trim().length === 0) { i--; }

        if (i < 0) { return undefined; }

        // Check if the line above ends a doc comment
        if (!lines[i].trim().endsWith('*/')) { return undefined; }

        // Find the start of the comment block
        const endLine = i;
        while (i >= 0 && !lines[i].trim().startsWith('/**')) { i--; }
        if (i < 0) { return undefined; }

        // Extract the comment text
        const docLines: string[] = [];
        for (let j = i; j <= endLine; j++) {
            let text = lines[j].trim();
            // Remove comment markers
            text = text.replace(/^\/\*\*\s?/, '').replace(/\s?\*\/$/, '').replace(/^\*\s?/, '');
            if (text.length > 0) {
                docLines.push(text);
            }
        }

        return docLines.length > 0 ? docLines.join('\n') : undefined;
    }
}
