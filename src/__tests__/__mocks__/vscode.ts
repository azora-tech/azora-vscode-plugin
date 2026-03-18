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

export enum DiagnosticSeverity {
    Error = 0,
    Warning = 1,
    Information = 2,
    Hint = 3
}

export enum CompletionItemKind {
    Text = 0,
    Method = 1,
    Function = 2,
    Constructor = 3,
    Field = 4,
    Variable = 5,
    Class = 6,
    Interface = 7,
    Module = 8,
    Property = 9,
    Unit = 10,
    Value = 11,
    Enum = 12,
    Keyword = 13,
    Snippet = 14,
    Color = 15,
    File = 16,
    Reference = 17,
    Folder = 18,
    EnumMember = 19,
    Constant = 20,
    Struct = 21,
    Event = 22,
    Operator = 23,
    TypeParameter = 24,
    Object = 25
}

export enum SymbolKind {
    File = 0,
    Module = 1,
    Namespace = 2,
    Package = 3,
    Class = 4,
    Method = 5,
    Property = 6,
    Field = 7,
    Constructor = 8,
    Enum = 9,
    Interface = 10,
    Function = 11,
    Variable = 12,
    Constant = 13,
    String = 14,
    Number = 15,
    Boolean = 16,
    Array = 17,
    Object = 18,
    Key = 19,
    Null = 20,
    EnumMember = 21,
    Struct = 22,
    Event = 23,
    Operator = 24,
    TypeParameter = 25
}

export enum FoldingRangeKind {
    Comment = 1,
    Imports = 2,
    Region = 3
}

export enum TaskRevealKind {
    Always = 1,
    Silent = 2,
    Never = 3
}

export enum TaskPanelKind {
    Shared = 1,
    Dedicated = 2,
    New = 3
}

export enum ConfigurationTarget {
    Global = 1,
    Workspace = 2,
    WorkspaceFolder = 3
}

export const TaskScope = {
    Global: 1,
    Workspace: 2
};

export const TaskGroup = {
    Clean: { id: 'clean' },
    Build: { id: 'build' },
    Rebuild: { id: 'rebuild' },
    Test: { id: 'test' }
};

export class Position {
    constructor(public line: number, public character: number) {}
}

export class Range {
    constructor(
        public startLine: number,
        public startChar: number,
        public endLine: number,
        public endChar: number
    ) {}
    get start() { return new Position(this.startLine, this.startChar); }
    get end() { return new Position(this.endLine, this.endChar); }
}

export class Location {
    constructor(public uri: any, public range: Range) {}
}

export class Diagnostic {
    constructor(
        public range: Range,
        public message: string,
        public severity: DiagnosticSeverity
    ) {}
}

export class FoldingRange {
    constructor(
        public start: number,
        public end: number,
        public kind?: FoldingRangeKind
    ) {}
}

export class CompletionItem {
    public detail?: string;
    public sortText?: string;
    public insertText?: any;
    public documentation?: any;
    constructor(public label: string, public kind?: CompletionItemKind) {}
}

export class SnippetString {
    constructor(public value: string) {}
}

export class MarkdownString {
    public isTrusted = false;
    private parts: string[] = [];
    constructor(value?: string) { if (value) { this.parts.push(value); } }
    appendCodeblock(code: string, lang?: string) { this.parts.push(code); return this; }
    appendMarkdown(md: string) { this.parts.push(md); return this; }
    toString() { return this.parts.join('\n'); }
}

export class DocumentSymbol {
    constructor(
        public name: string,
        public detail: string,
        public kind: SymbolKind,
        public range: Range,
        public selectionRange: Range
    ) {}
}

export class Task {
    public group: any;
    public presentationOptions: any;
    constructor(
        public definition: any,
        public scope: any,
        public name: string,
        public source: string,
        public execution: any
    ) {}
}

export class ShellExecution {
    constructor(public command: string, public options?: any) {}
}

export class Uri {
    public fsPath: string;
    private constructor(fsPath: string) { this.fsPath = fsPath; }
    static file(path: string) { return new Uri(path); }
}

export const languages = {
    createDiagnosticCollection: (name: string) => ({
        name,
        set: jest.fn(),
        delete: jest.fn(),
        clear: jest.fn(),
        dispose: jest.fn()
    }),
    registerCompletionItemProvider: jest.fn(),
    registerDefinitionProvider: jest.fn(),
    registerHoverProvider: jest.fn(),
    registerReferenceProvider: jest.fn(),
    registerFoldingRangeProvider: jest.fn(),
    registerDocumentSymbolProvider: jest.fn()
};

export const workspace = {
    workspaceFolders: undefined as any,
    textDocuments: [],
    getConfiguration: jest.fn(() => ({
        get: jest.fn(),
        update: jest.fn(() => Promise.resolve())
    })),
    createFileSystemWatcher: jest.fn(() => ({
        onDidChange: jest.fn(),
        onDidCreate: jest.fn(),
        onDidDelete: jest.fn(),
        dispose: jest.fn()
    })),
    onDidChangeTextDocument: jest.fn(),
    onDidOpenTextDocument: jest.fn(),
    onDidCloseTextDocument: jest.fn()
};

export const window = {
    showInformationMessage: jest.fn(() => Promise.resolve(undefined)),
    showErrorMessage: jest.fn(() => Promise.resolve(undefined))
};

export const tasks = {
    registerTaskProvider: jest.fn()
};

export const commands = {
    executeCommand: jest.fn()
};
