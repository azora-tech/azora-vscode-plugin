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
import { AzoraSymbolResolver, AzoraSymbol } from './symbols/AzoraSymbolResolver';

// ──────────────────────────────────────────────────
//  Static language-level completions (keywords, types, constants)
//  These are part of the language spec, not user-defined symbols.
// ──────────────────────────────────────────────────

const KEYWORD_COMPLETIONS: { label: string; detail: string; kind: vscode.CompletionItemKind }[] = [
    // Declarations
    { label: 'var', detail: 'Mutable variable', kind: vscode.CompletionItemKind.Keyword },
    { label: 'fin', detail: 'Immutable variable', kind: vscode.CompletionItemKind.Keyword },
    { label: 'func', detail: 'Function declaration', kind: vscode.CompletionItemKind.Keyword },
    { label: 'hook', detail: 'Hook declaration', kind: vscode.CompletionItemKind.Keyword },
    { label: 'test', detail: 'Test declaration', kind: vscode.CompletionItemKind.Keyword },
    { label: 'pack', detail: 'Struct declaration', kind: vscode.CompletionItemKind.Keyword },
    { label: 'enum', detail: 'Enum declaration', kind: vscode.CompletionItemKind.Keyword },
    { label: 'slot', detail: 'Tagged union declaration', kind: vscode.CompletionItemKind.Keyword },
    { label: 'scope', detail: 'Namespace declaration', kind: vscode.CompletionItemKind.Keyword },
    { label: 'spec', detail: 'Interface/trait declaration', kind: vscode.CompletionItemKind.Keyword },
    { label: 'impl', detail: 'Implementation block', kind: vscode.CompletionItemKind.Keyword },
    { label: 'infx', detail: 'Infix extension', kind: vscode.CompletionItemKind.Keyword },
    { label: 'deco', detail: 'Decorator declaration', kind: vscode.CompletionItemKind.Keyword },
    { label: 'solo', detail: 'Singleton declaration', kind: vscode.CompletionItemKind.Keyword },
    { label: 'wrap', detail: 'DI container', kind: vscode.CompletionItemKind.Keyword },
    { label: 'view', detail: 'Reactive component', kind: vscode.CompletionItemKind.Keyword },
    { label: 'typealias', detail: 'Type alias', kind: vscode.CompletionItemKind.Keyword },
    { label: 'bridge', detail: 'FFI bridge declaration', kind: vscode.CompletionItemKind.Keyword },

    // Control flow
    { label: 'if', detail: 'Conditional', kind: vscode.CompletionItemKind.Keyword },
    { label: 'else', detail: 'Else branch', kind: vscode.CompletionItemKind.Keyword },
    { label: 'for', detail: 'For loop', kind: vscode.CompletionItemKind.Keyword },
    { label: 'loop', detail: 'Infinite loop', kind: vscode.CompletionItemKind.Keyword },
    { label: 'while', detail: 'While loop', kind: vscode.CompletionItemKind.Keyword },
    { label: 'when', detail: 'Pattern matching', kind: vscode.CompletionItemKind.Keyword },
    { label: 'return', detail: 'Return statement', kind: vscode.CompletionItemKind.Keyword },
    { label: 'break', detail: 'Break out of loop', kind: vscode.CompletionItemKind.Keyword },
    { label: 'continue', detail: 'Continue to next iteration', kind: vscode.CompletionItemKind.Keyword },
    { label: 'in', detail: 'In keyword', kind: vscode.CompletionItemKind.Keyword },
    { label: 'as', detail: 'Type cast', kind: vscode.CompletionItemKind.Keyword },
    { label: 'is', detail: 'Type check', kind: vscode.CompletionItemKind.Keyword },
    { label: 'each', detail: 'Each keyword (generic constraint)', kind: vscode.CompletionItemKind.Keyword },
    { label: 'with', detail: 'Indexed iteration', kind: vscode.CompletionItemKind.Keyword },
    { label: 'by', detail: 'Step modifier for loops', kind: vscode.CompletionItemKind.Keyword },
    { label: 'where', detail: 'Generic constraint', kind: vscode.CompletionItemKind.Keyword },
    { label: 'defer', detail: 'Deferred execution', kind: vscode.CompletionItemKind.Keyword },
    { label: 'reverse', detail: 'Reverse iteration', kind: vscode.CompletionItemKind.Keyword },

    // Async
    { label: 'task', detail: 'Async function', kind: vscode.CompletionItemKind.Keyword },
    { label: 'suspend', detail: 'Suspend modifier', kind: vscode.CompletionItemKind.Keyword },
    { label: 'flow', detail: 'Generator function', kind: vscode.CompletionItemKind.Keyword },
    { label: 'yield', detail: 'Yield value', kind: vscode.CompletionItemKind.Keyword },
    { label: 'launch', detail: 'Launch coroutine', kind: vscode.CompletionItemKind.Keyword },
    { label: 'async', detail: 'Async keyword', kind: vscode.CompletionItemKind.Keyword },
    { label: 'await', detail: 'Await result', kind: vscode.CompletionItemKind.Keyword },

    // Error handling
    { label: 'fail', detail: 'Error set declaration', kind: vscode.CompletionItemKind.Keyword },
    { label: 'try', detail: 'Error propagation', kind: vscode.CompletionItemKind.Keyword },
    { label: 'catch', detail: 'Error recovery', kind: vscode.CompletionItemKind.Keyword },

    // Modifiers
    { label: 'expose', detail: 'Public visibility', kind: vscode.CompletionItemKind.Keyword },
    { label: 'confine', detail: 'Private visibility', kind: vscode.CompletionItemKind.Keyword },
    { label: 'inline', detail: 'Compile-time evaluation', kind: vscode.CompletionItemKind.Keyword },
    { label: 'mut', detail: 'Mutable parameter', kind: vscode.CompletionItemKind.Keyword },
    { label: 'ref', detail: 'Reference binding', kind: vscode.CompletionItemKind.Keyword },
    { label: 'lazy', detail: 'Lazy initialization', kind: vscode.CompletionItemKind.Keyword },

    // Other
    { label: 'package', detail: 'Package declaration', kind: vscode.CompletionItemKind.Keyword },
    { label: 'use', detail: 'Import', kind: vscode.CompletionItemKind.Keyword },
    { label: 'platform', detail: 'Platform-specific block', kind: vscode.CompletionItemKind.Keyword },
    { label: 'assert', detail: 'Assertion', kind: vscode.CompletionItemKind.Keyword },
    { label: 'trace', detail: 'Debug trace', kind: vscode.CompletionItemKind.Keyword },
    { label: 'oper', detail: 'Operator overload', kind: vscode.CompletionItemKind.Keyword },
    { label: 'ctor', detail: 'Constructor', kind: vscode.CompletionItemKind.Keyword },
    { label: 'dtor', detail: 'Destructor', kind: vscode.CompletionItemKind.Keyword },
    { label: 'prop', detail: 'Computed property', kind: vscode.CompletionItemKind.Keyword },
    { label: 'type', detail: 'Compile-time type function', kind: vscode.CompletionItemKind.Keyword },
    { label: 'let', detail: 'Compile-time let', kind: vscode.CompletionItemKind.Keyword },
    { label: 'flip', detail: 'Alternating execution (first)', kind: vscode.CompletionItemKind.Keyword },
    { label: 'flop', detail: 'Alternating execution (second)', kind: vscode.CompletionItemKind.Keyword },
    { label: 'rem', detail: 'Reactive state', kind: vscode.CompletionItemKind.Keyword },
    { label: 'effect', detail: 'Side effect', kind: vscode.CompletionItemKind.Keyword },
    { label: 'out', detail: 'Postcondition / out parameter', kind: vscode.CompletionItemKind.Keyword },
    { label: 'inject', detail: 'Dependency injection', kind: vscode.CompletionItemKind.Keyword },
    { label: 'bind', detail: 'Binding', kind: vscode.CompletionItemKind.Keyword },
    { label: 'self', detail: 'Self reference', kind: vscode.CompletionItemKind.Keyword },
    { label: 'it', detail: 'Implicit parameter', kind: vscode.CompletionItemKind.Keyword },

    // Memory
    { label: 'alloc', detail: 'Allocate memory', kind: vscode.CompletionItemKind.Keyword },
    { label: 'drop', detail: 'Deallocate memory', kind: vscode.CompletionItemKind.Keyword },
    { label: 'unsafe', detail: 'Unsafe block', kind: vscode.CompletionItemKind.Keyword },
    { label: 'region', detail: 'Memory region', kind: vscode.CompletionItemKind.Keyword },
    { label: 'threadlocal', detail: 'Thread-local storage', kind: vscode.CompletionItemKind.Keyword },
    { label: 'isolated', detail: 'Isolation modifier', kind: vscode.CompletionItemKind.Keyword },
];

const TYPE_COMPLETIONS: { label: string; detail: string }[] = [
    { label: 'Int', detail: 'Signed integer' },
    { label: 'UInt', detail: 'Unsigned integer' },
    { label: 'Long', detail: 'Signed 64-bit integer' },
    { label: 'ULong', detail: 'Unsigned 64-bit integer' },
    { label: 'Byte', detail: 'Signed 8-bit integer' },
    { label: 'UByte', detail: 'Unsigned 8-bit integer' },
    { label: 'Short', detail: 'Signed 16-bit integer' },
    { label: 'UShort', detail: 'Unsigned 16-bit integer' },
    { label: 'Size', detail: 'Signed pointer-sized integer' },
    { label: 'USize', detail: 'Unsigned pointer-sized integer' },
    { label: 'Cent', detail: 'Signed 128-bit integer' },
    { label: 'UCent', detail: 'Unsigned 128-bit integer' },
    { label: 'Float', detail: '32-bit floating point' },
    { label: 'Real', detail: '64-bit floating point' },
    { label: 'Decimal', detail: 'Arbitrary-precision decimal' },
    { label: 'Bool', detail: 'Boolean' },
    { label: 'String', detail: 'UTF-8 string' },
    { label: 'Char', detail: 'Unicode character' },
    { label: 'Void', detail: 'No value' },
    { label: 'Any', detail: 'Any type' },
    { label: 'Type', detail: 'Compile-time type' },
    { label: 'Never', detail: 'Never returns' },
];

const CONSTANT_COMPLETIONS = [
    { label: 'true', detail: 'Boolean true' },
    { label: 'false', detail: 'Boolean false' },
    { label: 'null', detail: 'Null value' },
];

const BRIDGE_TARGET_COMPLETIONS: { label: string; detail: string }[] = [
    { label: 'C', detail: 'C FFI bridge' },
    { label: 'OBJC', detail: 'Objective-C FFI bridge' },
    { label: 'JVM', detail: 'JVM FFI bridge' },
    { label: 'JS', detail: 'JavaScript FFI bridge' },
    { label: 'CS', detail: 'C# FFI bridge' },
    { label: 'PY', detail: 'Python FFI bridge' },
];

const IMPL_MEMBER_COMPLETIONS: { label: string; detail: string; insertText: string }[] = [
    { label: 'ctor', detail: 'Constructor', insertText: 'ctor(${1:params}) {\n\t${0}\n}' },
    { label: 'dtor', detail: 'Destructor', insertText: 'dtor() {\n\t${0}\n}' },
    { label: 'oper+', detail: 'Addition operator', insertText: 'oper+(${1:other}: ${2:Self}): ${3:Self} {\n\t${0}\n}' },
    { label: 'oper-', detail: 'Subtraction operator', insertText: 'oper-(${1:other}: ${2:Self}): ${3:Self} {\n\t${0}\n}' },
    { label: 'oper*', detail: 'Multiplication operator', insertText: 'oper*(${1:other}: ${2:Self}): ${3:Self} {\n\t${0}\n}' },
    { label: 'oper/', detail: 'Division operator', insertText: 'oper/(${1:other}: ${2:Self}): ${3:Self} {\n\t${0}\n}' },
    { label: 'oper==', detail: 'Equality operator', insertText: 'oper==(${1:other}: ${2:Self}): Bool {\n\t${0}\n}' },
    { label: 'oper!=', detail: 'Inequality operator', insertText: 'oper!=(${1:other}: ${2:Self}): Bool {\n\t${0}\n}' },
    { label: 'oper<', detail: 'Less-than operator', insertText: 'oper<(${1:other}: ${2:Self}): Bool {\n\t${0}\n}' },
    { label: 'oper>', detail: 'Greater-than operator', insertText: 'oper>(${1:other}: ${2:Self}): Bool {\n\t${0}\n}' },
    { label: 'oper[]', detail: 'Index operator', insertText: 'oper[](${1:index}: ${2:Int}): ${3:Type} {\n\t${0}\n}' },
];

const SNIPPET_COMPLETIONS: { label: string; detail: string; insertText: string }[] = [
    { label: 'rem', detail: 'Reactive state declaration', insertText: 'rem ${1:name}: ${2:Type} = ${3:value}' },
    { label: 'effect', detail: 'Side effect block', insertText: 'effect ${1:varName} {\n\t${0}\n}' },
    { label: 'navhost', detail: 'NavHost with routes', insertText: 'NavHost(startRoute: "${1:home}") {\n\troute("${2:home}") {\n\t\t${0}\n\t}\n}' },
    { label: 'bridge block', detail: 'Bridge block with target', insertText: 'bridge .${1|C,OBJC,JVM,JS,CS,PY|} {\n\t${0}\n}' },
    { label: 'expose scope', detail: 'Expose scope block', insertText: 'expose scope ${1:Name} {\n\t${0}\n}' },
    { label: 'inline for', detail: 'Compile-time for loop', insertText: 'inline for \\$${1:i} in ${2:0}..${3:n} {\n\t${0}\n}' },
    { label: 'inline if', detail: 'Compile-time conditional', insertText: 'inline if ${1:condition} {\n\t${0}\n}' },
    { label: 'inline trace', detail: 'Compile-time trace', insertText: 'inline trace "${1:message}"' },
    { label: 'inline assert', detail: 'Compile-time assertion', insertText: 'inline assert ${1:condition} { "${2:message}" }' },
    { label: 'alloc', detail: 'Allocate memory', insertText: 'var ${1:ptr} = alloc ${2:Type}(${3:args})' },
    { label: 'fail set', detail: 'Fail (error set) declaration', insertText: 'fail ${1:ErrorName} {\n\t${2:Variant1},\n\t${3:Variant2}\n}' },
    { label: 'when expr', detail: 'When pattern matching', insertText: 'when ${1:value} {\n\t${2:.Variant1} -> ${3:result1}\n\t${4:.Variant2} -> ${5:result2}\n}' },
    { label: 'for with idx', detail: 'For loop with index', insertText: 'for ${1:item} in ${2:collection} with ${3:idx} {\n\t${0}\n}' },
    { label: 'for by step', detail: 'For loop with step', insertText: 'for ${1:x} by ${2:2} in ${3:range} {\n\t${0}\n}' },
    { label: 'for reverse', detail: 'Reverse for loop', insertText: 'for ${1:x} in reverse ${2:collection} {\n\t${0}\n}' },
    { label: 'async for', detail: 'Async for loop', insertText: 'async for ${1:item} in ${2:flow} {\n\t${0}\n}' },
    { label: 'try catch', detail: 'Try-catch pattern', insertText: '${1:expr} catch ${2:fallback}' },
    { label: 'contract', detail: 'Function with in/out contracts', insertText: 'func ${1:name}(${2:params}): ${3:ReturnType} {\n\tin { assert ${4:precondition} { "${5:msg}" } }\n\tout { ${6:r} -> assert ${7:postcondition} { "${8:msg}" } }\n\t${0}\n}' },
    { label: 'view with rem', detail: 'View with reactive state and effect', insertText: 'view ${1:Name}(${2:params}) {\n\trem ${3:state}: ${4:Type} = ${5:initialValue}\n\teffect ${3:state} {\n\t\t${6:// side effect}\n\t}\n\n\t${0}\n}' },
    { label: 'pack with impl', detail: 'Pack with implementation block', insertText: 'pack ${1:Name} {\n\t${2:field}: ${3:Type}\n}\n\nimpl ${1:Name} {\n\timpl ctor(${2:field}: ${3:Type}) {\n\t\tself.${2:field} = ${2:field}\n\t}\n\t${0}\n}' },
    { label: 'slot with variants', detail: 'Slot with named variants', insertText: 'slot ${1:Name} {\n\t${2:Variant1}(${3:field}: ${4:Type})\n\t${5:Variant2}\n}' },
    { label: 'spec declaration', detail: 'Spec with required functions', insertText: 'spec ${1:Name} {\n\tfunc ${2:method}(${3:params}): ${4:ReturnType}\n}' },
    { label: 'unsafe block', detail: 'Unsafe block for raw memory', insertText: 'unsafe {\n\t${0}\n}' },
    { label: 'region block', detail: 'Memory region block', insertText: 'region ${1:name} {\n\t${0}\n}' },
    { label: 'launch block', detail: 'Launch a coroutine', insertText: 'launch {\n\t${0}\n}' },
    { label: 'platform block', detail: 'Platform-specific block', insertText: 'platform {\n\t${1|macos,windows,linux,ios,android,web|} -> {\n\t\t${0}\n\t}\n}' },
    { label: 'return fail', detail: 'Return an error variant', insertText: 'return fail .${1:Variant}' },
    { label: 'typealias', detail: 'Type alias declaration', insertText: 'typealias ${1:Name} = ${2:Type}' },
    { label: 'defer', detail: 'Deferred execution', insertText: 'defer {\n\t${0}\n}' },
    { label: 'flip flop', detail: 'Alternating execution blocks', insertText: 'flip {\n\t${1:// first execution}\n} flop {\n\t${2:// second execution}\n}' },
];

// ──────────────────────────────────────────────────
//  Helper utilities
// ──────────────────────────────────────────────────

/** Returns the text on the current line up to the cursor position. */
function getLineUpToCursor(document: vscode.TextDocument, position: vscode.Position): string {
    return document.lineAt(position.line).text.substring(0, position.character);
}

/** Checks whether the cursor is inside a view component body by scanning backward for unmatched braces. */
function isInsideViewBody(document: vscode.TextDocument, position: vscode.Position): boolean {
    let braceCount = 0;
    for (let line = position.line; line >= 0; line--) {
        const text = line === position.line
            ? document.lineAt(line).text.substring(0, position.character)
            : document.lineAt(line).text;

        for (let i = text.length - 1; i >= 0; i--) {
            if (text[i] === '}') { braceCount++; }
            if (text[i] === '{') { braceCount--; }
        }

        if (braceCount < 0) {
            const lineText = document.lineAt(line).text;
            if (/\bview\s+[A-Z]/.test(lineText)) {
                return true;
            }
        }
    }
    return false;
}

/**
 * Convert a SymbolKind to a vscode CompletionItemKind.
 */
function symbolKindToCompletionKind(kind: string): vscode.CompletionItemKind {
    switch (kind) {
        case 'pack': return vscode.CompletionItemKind.Struct;
        case 'enum': return vscode.CompletionItemKind.Enum;
        case 'fail': return vscode.CompletionItemKind.Enum;
        case 'slot': return vscode.CompletionItemKind.Enum;
        case 'func': return vscode.CompletionItemKind.Function;
        case 'task': return vscode.CompletionItemKind.Function;
        case 'flow': return vscode.CompletionItemKind.Function;
        case 'hook': return vscode.CompletionItemKind.Function;
        case 'view': return vscode.CompletionItemKind.Class;
        case 'scope': return vscode.CompletionItemKind.Module;
        case 'solo': return vscode.CompletionItemKind.Class;
        case 'wrap': return vscode.CompletionItemKind.Class;
        case 'var': return vscode.CompletionItemKind.Variable;
        case 'fin': return vscode.CompletionItemKind.Constant;
        case 'field': return vscode.CompletionItemKind.Field;
        case 'method': return vscode.CompletionItemKind.Method;
        case 'property': return vscode.CompletionItemKind.Property;
        case 'variant': return vscode.CompletionItemKind.EnumMember;
        case 'bridge': return vscode.CompletionItemKind.Module;
        case 'impl': return vscode.CompletionItemKind.Class;
        case 'test': return vscode.CompletionItemKind.Function;
        default: return vscode.CompletionItemKind.Text;
    }
}

/**
 * Create a CompletionItem from an AzoraSymbol.
 */
function symbolToCompletionItem(sym: AzoraSymbol, sortPrefix: string): vscode.CompletionItem {
    const item = new vscode.CompletionItem(sym.name, symbolKindToCompletionKind(sym.kind));
    item.sortText = sortPrefix + sym.name;

    // Detail line
    if (sym.kind === 'func' || sym.kind === 'method' || sym.kind === 'task' || sym.kind === 'flow' || sym.kind === 'hook') {
        const generics = sym.genericParams ? `<${sym.genericParams.join(', ')}>` : '';
        const params = sym.params.map(p => `${p.name}: ${p.type || 'Any'}`).join(', ');
        const ret = sym.returnType ? `: ${sym.returnType}` : '';
        item.detail = `${sym.kind}${generics} ${sym.name}(${params})${ret}`;
    } else if (sym.kind === 'view') {
        const params = sym.params.filter(p => p.name !== 'children').map(p => `${p.name}: ${p.type || 'Any'}`).join(', ');
        item.detail = `view ${sym.name}(${params})`;
    } else if (sym.kind === 'field' || sym.kind === 'var' || sym.kind === 'fin') {
        item.detail = `${sym.mutability || sym.kind} ${sym.name}: ${sym.type || 'Any'}`;
    } else if (sym.kind === 'property') {
        item.detail = `prop ${sym.name}: ${sym.type || 'Any'}`;
    } else if (sym.kind === 'pack') {
        item.detail = `pack ${sym.name}`;
    } else if (sym.kind === 'enum' || sym.kind === 'fail' || sym.kind === 'slot') {
        item.detail = `${sym.kind} ${sym.name}`;
    } else if (sym.kind === 'scope') {
        item.detail = `scope ${sym.name}`;
    } else if (sym.kind === 'variant') {
        item.detail = sym.name;
    } else {
        item.detail = sym.kind;
    }

    // Documentation
    if (sym.documentation) {
        item.documentation = new vscode.MarkdownString(sym.documentation);
    }

    // Insert text with snippet for functions
    if ((sym.kind === 'func' || sym.kind === 'method' || sym.kind === 'task' || sym.kind === 'flow' || sym.kind === 'hook') && sym.params.length > 0) {
        const snippetParams = sym.params.map((p, idx) => `\${${idx + 1}:${p.name}}`).join(', ');
        item.insertText = new vscode.SnippetString(`${sym.name}(${snippetParams})`);
    }

    return item;
}

// ──────────────────────────────────────────────────
//  Completion Provider
// ──────────────────────────────────────────────────

/**
 * Code completion provider for Azora files. Provides keyword, symbol, dot-access,
 * scope-access, constructor argument, variant, and snippet completions.
 */
export class AzoraCompletionProvider implements vscode.CompletionItemProvider {
    constructor(private resolver: AzoraSymbolResolver) {}

    /** Provides completion items for the current cursor position and context. */
    provideCompletionItems(
        document: vscode.TextDocument,
        position: vscode.Position,
        _token: vscode.CancellationToken,
        _context: vscode.CompletionContext
    ): vscode.CompletionItem[] {
        const linePrefix = getLineUpToCursor(document, position);
        const items: vscode.CompletionItem[] = [];

        // Ensure the current file is parsed
        this.resolver.parseFile(document.uri.fsPath, document.getText());

        // ── Context: after "bridge ." ──
        if (/\bbridge\s+\.\s*$/.test(linePrefix)) {
            for (const bt of BRIDGE_TARGET_COMPLETIONS) {
                const item = new vscode.CompletionItem(bt.label, vscode.CompletionItemKind.EnumMember);
                item.detail = bt.detail;
                item.sortText = '0' + bt.label;
                items.push(item);
            }
            return items;
        }

        // ── Context: after "use scope " ──
        if (/\buse\s+scope\s+$/.test(linePrefix)) {
            return this.getUseScopeCompletions();
        }

        // ── Context: after "use " ──
        if (/\buse\s+$/.test(linePrefix)) {
            return this.getUseCompletions(document);
        }

        // ── Context: dot completions ──
        // Match: identifier. or identifier.method(). or Modifier.chain().
        const dotMatch = linePrefix.match(/([a-zA-Z_][a-zA-Z0-9_]*)(?:\([^)]*\))*\.\s*$/);
        if (dotMatch || /\.\s*$/.test(linePrefix)) {
            return this.getDotCompletions(document, position, linePrefix);
        }

        // ── Context: scope access with :: ──
        const scopeAccessMatch = linePrefix.match(/([a-zA-Z_][a-zA-Z0-9_]*)::\s*$/);
        if (scopeAccessMatch) {
            return this.getScopeAccessCompletions(document, scopeAccessMatch[1]);
        }

        // ── Context: after "impl " (inside an impl block) ──
        if (/\bimpl\s+$/.test(linePrefix)) {
            for (const im of IMPL_MEMBER_COMPLETIONS) {
                const item = new vscode.CompletionItem(im.label, vscode.CompletionItemKind.Method);
                item.detail = im.detail;
                item.insertText = new vscode.SnippetString(im.insertText);
                item.sortText = '0' + im.label;
                items.push(item);
            }
            // Also suggest type names for `impl TypeName`
            this.addTypeNameCompletions(document, items, '1');
        }

        // ── Context: after ".Variant" in when/fail expressions ──
        const variantMatch = linePrefix.match(/\.\s*$/);
        if (variantMatch && this.isInWhenOrFailContext(document, position)) {
            return this.getVariantCompletions(document);
        }

        // ── Context: named argument completions after "(" on a type constructor ──
        const ctorMatch = linePrefix.match(/([A-Z][a-zA-Z0-9_]*)\s*\(\s*$/);
        if (ctorMatch) {
            const typeName = ctorMatch[1];
            const members = this.resolver.getMembersOf(typeName, document.uri.fsPath);
            if (members.length > 0) {
                for (const member of members) {
                    if (member.kind === 'field' && member.visibility !== 'confine') {
                        const item = new vscode.CompletionItem(`${member.name}:`, vscode.CompletionItemKind.Field);
                        item.detail = `${member.name}: ${member.type || 'Any'}`;
                        item.insertText = new vscode.SnippetString(`${member.name}: \${1}`);
                        item.sortText = '0' + member.name;
                        if (member.documentation) {
                            item.documentation = new vscode.MarkdownString(member.documentation);
                        }
                        items.push(item);
                    }
                }
                if (items.length > 0) {
                    return items;
                }
            }
        }

        // ── Context: inside view body -> offer UI components with higher priority ──
        if (isInsideViewBody(document, position)) {
            const allSymbols = this.resolver.getAllSymbols();
            for (const sym of allSymbols) {
                if (sym.kind === 'view') {
                    items.push(symbolToCompletionItem(sym, '1'));
                }
            }
        }

        // ── Global completions ──

        // Keywords
        for (const kw of KEYWORD_COMPLETIONS) {
            const item = new vscode.CompletionItem(kw.label, kw.kind);
            item.detail = kw.detail;
            item.sortText = '3' + kw.label;
            items.push(item);
        }

        // Built-in types
        for (const t of TYPE_COMPLETIONS) {
            const item = new vscode.CompletionItem(t.label, vscode.CompletionItemKind.Class);
            item.detail = t.detail;
            item.sortText = '4' + t.label;
            items.push(item);
        }

        // Constants
        for (const c of CONSTANT_COMPLETIONS) {
            const item = new vscode.CompletionItem(c.label, vscode.CompletionItemKind.Constant);
            item.detail = c.detail;
            item.sortText = '5' + c.label;
            items.push(item);
        }

        // Symbols from current file and imports
        const fileSymbols = this.resolver.getSymbolsForFile(document.uri.fsPath);
        for (const sym of fileSymbols) {
            if (sym.kind === 'impl' || sym.kind === 'bridge' || sym.kind === 'test') { continue; }
            items.push(symbolToCompletionItem(sym, '2'));
        }

        // Symbols from stdlib and all other files
        const stdlibSymbols = this.resolver.getStdlibSymbols();
        for (const sym of stdlibSymbols) {
            if (sym.kind === 'impl' || sym.kind === 'bridge') { continue; }
            // Skip pack/enum fields (they should only appear after dot)
            if (sym.kind === 'field' || sym.kind === 'variant') { continue; }
            items.push(symbolToCompletionItem(sym, '2'));
        }

        // Add symbols from other parsed workspace files
        for (const [fp, syms] of this.getOtherFileSymbols(document.uri.fsPath)) {
            for (const sym of syms) {
                if (sym.kind === 'impl' || sym.kind === 'bridge' || sym.kind === 'test') { continue; }
                if (sym.kind === 'field' || sym.kind === 'variant') { continue; }
                items.push(symbolToCompletionItem(sym, '2'));
            }
        }

        // Snippets
        for (const sn of SNIPPET_COMPLETIONS) {
            const item = new vscode.CompletionItem(sn.label, vscode.CompletionItemKind.Snippet);
            item.detail = sn.detail;
            item.insertText = new vscode.SnippetString(sn.insertText);
            item.sortText = '6' + sn.label;
            items.push(item);
        }

        return items;
    }

    // ── Dot completions ──

    /** Returns member completions after a dot (`.`) on a type or variable. */
    private getDotCompletions(
        document: vscode.TextDocument,
        position: vscode.Position,
        linePrefix: string
    ): vscode.CompletionItem[] {
        const items: vscode.CompletionItem[] = [];

        // Extract the identifier before the dot (handling chained calls)
        // Match patterns like: Modifier.method().  or  variable.  or  Type.
        const beforeDot = linePrefix.replace(/\.\s*$/, '');

        // Find the root identifier by working backwards through chains
        const typeName = this.resolveChainType(document, position, beforeDot);

        if (typeName) {
            const members = this.resolver.getMembersOf(typeName, document.uri.fsPath);
            for (const member of members) {
                // Skip confine members
                if (member.visibility === 'confine') { continue; }
                const item = symbolToCompletionItem(member, '0');
                items.push(item);
            }
        }

        return items;
    }

    /**
     * Resolve the type of a potentially chained expression for dot completions.
     * E.g., "Modifier.padding(16)" -> "Modifier" (since padding returns Modifier)
     *       "myVar" -> look up type of myVar
     */
    private resolveChainType(
        document: vscode.TextDocument,
        position: vscode.Position,
        expr: string
    ): string | undefined {
        const trimmed = expr.trim();

        // If it ends with a method/property call chain, strip back to find the root
        // Pattern: Identifier.call().call().call()
        // Or: Identifier(args)
        // Or: just Identifier

        // Strip trailing call chains to find the root identifier
        let current = trimmed;

        // Handle chained method calls: remove .method(...) from the end repeatedly
        while (true) {
            // Remove trailing .methodName(...) or .propertyName
            const chainMatch = current.match(/^(.+?)\.([a-zA-Z_][a-zA-Z0-9_]*)(?:\([^)]*\))?\s*$/);
            if (chainMatch) {
                const base = chainMatch[1].trim();
                const memberName = chainMatch[2];

                // Resolve the type of the base
                const baseType = this.resolveChainType(document, position, base);
                if (baseType) {
                    // Look up the member's return type
                    const members = this.resolver.getMembersOf(baseType, document.uri.fsPath);
                    const member = members.find(m => m.name === memberName);
                    if (member) {
                        return member.returnType || member.type || baseType;
                    }
                }
                return baseType;
            }

            break;
        }

        // Handle constructor call: TypeName(args)
        const ctorMatch = current.match(/^([A-Z][a-zA-Z0-9_]*)(?:<[^>]+>)?\s*\([^)]*\)\s*$/);
        if (ctorMatch) {
            return ctorMatch[1];
        }

        // Handle just a type name (starts with uppercase)
        if (/^[A-Z][a-zA-Z0-9_]*$/.test(current)) {
            return current;
        }

        // Handle a variable name (starts with lowercase)
        const varMatch = current.match(/^([a-zA-Z_][a-zA-Z0-9_]*)$/);
        if (varMatch) {
            return this.resolver.getTypeOf(varMatch[1], document.uri.fsPath, position.line);
        }

        return undefined;
    }

    // ── Scope access completions (scope::member) ──

    /** Returns member completions after a scope access operator (`::`). */
    private getScopeAccessCompletions(document: vscode.TextDocument, scopeName: string): vscode.CompletionItem[] {
        const items: vscode.CompletionItem[] = [];
        const members = this.resolver.getMembersOf(scopeName, document.uri.fsPath);

        for (const member of members) {
            if (member.visibility === 'confine') { continue; }
            items.push(symbolToCompletionItem(member, '0'));
        }

        return items;
    }

    // ── Use completions ──

    /** Returns module and file path completions after a `use` keyword. */
    private getUseCompletions(document: vscode.TextDocument): vscode.CompletionItem[] {
        const items: vscode.CompletionItem[] = [];

        // Static module suggestions
        const staticModules = [
            { label: 'std.ui', detail: 'Standard UI library' },
            { label: 'std.os', detail: 'OS interaction library' },
            { label: 'std.gfx', detail: 'Graphics library' },
            { label: 'std.io', detail: 'I/O library' },
            { label: 'std.math', detail: 'Math library' },
            { label: 'std.net', detail: 'Networking library' },
            { label: 'std.collections', detail: 'Collections library' },
            { label: 'std.time', detail: 'Time library' },
            { label: 'std.crypto', detail: 'Cryptography library' },
            { label: 'std.json', detail: 'JSON library' },
            { label: 'engine.ecs', detail: 'Entity Component System' },
            { label: 'engine.window', detail: 'Window management' },
            { label: 'engine.renderer', detail: 'Rendering engine' },
            { label: 'engine.physics', detail: 'Physics engine' },
            { label: 'engine.event', detail: 'Event system' },
            { label: 'engine.ui', detail: 'Engine UI system' },
            { label: 'engine.audio', detail: 'Audio system' },
            { label: 'engine.input', detail: 'Input system' },
            { label: 'scope', detail: 'Import scope members' },
        ];

        for (const m of staticModules) {
            const item = new vscode.CompletionItem(m.label, vscode.CompletionItemKind.Module);
            item.detail = m.detail;
            item.sortText = '0' + m.label;
            items.push(item);
        }

        // Scan for directories/files relative to the current file
        const currentDir = path.dirname(document.uri.fsPath);
        try {
            const entries = fs.readdirSync(currentDir, { withFileTypes: true });
            for (const entry of entries) {
                if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') {
                    // Suggest as wildcard import: folder.*
                    const item = new vscode.CompletionItem(`${entry.name}.*`, vscode.CompletionItemKind.Folder);
                    item.detail = `Import all from ${entry.name}/`;
                    item.sortText = '1' + entry.name;
                    items.push(item);
                } else if (entry.isFile() && entry.name.endsWith('.az') && entry.name !== path.basename(document.uri.fsPath)) {
                    const modName = entry.name.replace(/\.az$/, '');
                    const item = new vscode.CompletionItem(modName, vscode.CompletionItemKind.File);
                    item.detail = `Import ${entry.name}`;
                    item.sortText = '1' + modName;
                    items.push(item);
                }
            }
        } catch {
            // Silently ignore FS errors
        }

        // Also check for sibling directories from the workspace root
        const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        if (workspaceRoot && workspaceRoot !== currentDir) {
            try {
                const rootEntries = fs.readdirSync(workspaceRoot, { withFileTypes: true });
                for (const entry of rootEntries) {
                    if (entry.isDirectory() && !entry.name.startsWith('.') &&
                        !['node_modules', 'out', 'build', '.gradle', 'compiler', 'Internal'].includes(entry.name)) {
                        // Check if this dir has .az files
                        try {
                            const dirFiles = fs.readdirSync(path.join(workspaceRoot, entry.name));
                            if (dirFiles.some(f => f.endsWith('.az'))) {
                                const item = new vscode.CompletionItem(`${entry.name}.*`, vscode.CompletionItemKind.Folder);
                                item.detail = `Import all from ${entry.name}/`;
                                item.sortText = '1' + entry.name;
                                items.push(item);
                            }
                        } catch { /* skip */ }
                    }
                }
            } catch { /* skip */ }
        }

        return items;
    }

    /** Returns scope name completions after `use scope`. */
    private getUseScopeCompletions(): vscode.CompletionItem[] {
        const completions = [
            { label: 'std', detail: 'Standard library scope' },
            { label: 'engine', detail: 'Engine scope' },
        ];

        return completions.map(c => {
            const item = new vscode.CompletionItem(c.label, vscode.CompletionItemKind.Module);
            item.detail = c.detail;
            item.sortText = '0' + c.label;
            return item;
        });
    }

    // ── Variant completions ──

    /** Checks whether the cursor is in a `when` or `fail` context for variant completions. */
    private isInWhenOrFailContext(document: vscode.TextDocument, position: vscode.Position): boolean {
        // Look backwards for 'when' keyword or 'fail' return context
        for (let line = position.line; line >= Math.max(0, position.line - 10); line--) {
            const text = document.lineAt(line).text;
            if (/\bwhen\b/.test(text) || /\breturn\s+fail\b/.test(text) || /\bfail\s+\./.test(text)) {
                return true;
            }
        }
        return false;
    }

    /** Returns enum, fail, and slot variant completions. */
    private getVariantCompletions(document: vscode.TextDocument): vscode.CompletionItem[] {
        const items: vscode.CompletionItem[] = [];
        const allSymbols = this.resolver.getAllSymbols();

        for (const sym of allSymbols) {
            if (sym.kind === 'enum' || sym.kind === 'fail' || sym.kind === 'slot') {
                for (const variant of sym.members) {
                    if (variant.kind === 'variant') {
                        const item = new vscode.CompletionItem(variant.name, vscode.CompletionItemKind.EnumMember);
                        item.detail = `${sym.name}.${variant.name}`;
                        item.sortText = '0' + variant.name;
                        items.push(item);
                    }
                }
            }
        }

        return items;
    }

    // ── Type name completions (for impl TypeName, type annotations, etc.) ──

    /** Adds type name completions (pack, enum, fail, slot, solo, view) to the items list. */
    private addTypeNameCompletions(document: vscode.TextDocument, items: vscode.CompletionItem[], sortPrefix: string): void {
        const allSymbols = this.resolver.getAllSymbols();
        const seen = new Set<string>();

        for (const sym of allSymbols) {
            if ((sym.kind === 'pack' || sym.kind === 'enum' || sym.kind === 'fail' ||
                 sym.kind === 'slot' || sym.kind === 'solo' || sym.kind === 'view') && !seen.has(sym.name)) {
                seen.add(sym.name);
                items.push(symbolToCompletionItem(sym, sortPrefix));
            }
        }
    }

    // ── Helper to get symbols from other files ──

    /** Yields symbols from imported and workspace files other than the current file. */
    private *getOtherFileSymbols(currentFilePath: string): Generator<[string, AzoraSymbol[]]> {
        // Get import file paths
        const imports = this.resolver.getImportsForFile(currentFilePath);
        const seen = new Set<string>([currentFilePath]);

        for (const imp of imports) {
            if (seen.has(imp)) { continue; }
            seen.add(imp);

            // Parse the file if not already parsed
            try {
                const content = fs.readFileSync(imp, 'utf-8');
                this.resolver.parseFile(imp, content);
            } catch { continue; }

            const syms = this.resolver.getSymbolsForFile(imp);
            if (syms.length > 0) {
                yield [imp, syms];
            }
        }
    }
}
