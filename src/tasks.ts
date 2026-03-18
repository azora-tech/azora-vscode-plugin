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

/**
 * Task provider for Azora run configurations.
 *
 * Reads `azora.toml` from the workspace root and creates run/build tasks
 * for each target defined in the project manifest. Supports:
 * - interpret: direct execution
 * - native: compile then run
 * - web-js, web-wasm, kotlin-jvm, kmp, csharp, python: compile targets
 */
export class AzoraTaskProvider implements vscode.TaskProvider {
    static readonly type = 'azora';

    private config: AzoraProjectConfig | undefined;
    private workspaceRoot: string | undefined;

    constructor() {
        const folders = vscode.workspace.workspaceFolders;
        if (folders && folders.length > 0) {
            this.workspaceRoot = folders[0].uri.fsPath;
            this.loadConfig();
        }
    }

    /** Returns all Azora run/build tasks derived from the azora.toml project manifest. */
    provideTasks(): vscode.Task[] {
        if (!this.config || !this.workspaceRoot) { return []; }

        const tasks: vscode.Task[] = [];

        for (const target of this.config.targets) {
            if (target === 'interpret') {
                tasks.push(this.createTask(
                    `Run (interpret)`,
                    `azora-build run --target interpret`,
                    vscode.TaskGroup.Build
                ));
            } else if (target === 'native') {
                tasks.push(this.createTask(
                    `Build (native)`,
                    `azora-build build --target native`,
                    vscode.TaskGroup.Build
                ));
                tasks.push(this.createTask(
                    `Run (native)`,
                    `azora-build build --target native && azora-build run --target native`,
                    vscode.TaskGroup.Build
                ));
            } else {
                tasks.push(this.createTask(
                    `Build (${target})`,
                    `azora-build build --target ${target}`,
                    vscode.TaskGroup.Build
                ));
            }
        }

        return tasks;
    }

    /** Resolves a task definition. Returns the task unchanged. */
    resolveTask(task: vscode.Task): vscode.Task | undefined {
        return task;
    }

    /** Creates a VS Code Task with the given name, shell command, and task group. */
    private createTask(name: string, command: string, group: vscode.TaskGroup): vscode.Task {
        const definition: vscode.TaskDefinition = {
            type: AzoraTaskProvider.type,
            command
        };

        const execution = new vscode.ShellExecution(command, {
            cwd: this.workspaceRoot
        });

        const task = new vscode.Task(
            definition,
            vscode.TaskScope.Workspace,
            name,
            'Azora',
            execution
        );
        task.group = group;
        task.presentationOptions = {
            reveal: vscode.TaskRevealKind.Always,
            panel: vscode.TaskPanelKind.Shared
        };

        return task;
    }

    /** Loads and parses the azora.toml file from the workspace root. */
    private loadConfig(): void {
        if (!this.workspaceRoot) { return; }

        const tomlPath = path.join(this.workspaceRoot, 'azora.toml');
        try {
            if (fs.existsSync(tomlPath)) {
                const content = fs.readFileSync(tomlPath, 'utf-8');
                this.config = parseAzoraToml(content);
            }
        } catch {
            // Silently ignore parse errors
        }
    }
}

/** Parsed project configuration from an azora.toml manifest. */
export interface AzoraProjectConfig {
    name: string;
    version: string;
    targets: string[];
    entry: string;
    src: string;
}

const VALID_TARGETS = ['interpret', 'native', 'web-js', 'web-wasm', 'kotlin-jvm', 'kmp', 'csharp', 'python'];

/**
 * Simple TOML parser for azora.toml project manifests.
 */
export function parseAzoraToml(content: string): AzoraProjectConfig {
    const config: AzoraProjectConfig = {
        name: '',
        version: '0.1.0',
        targets: ['interpret'],
        entry: 'src/Main.az',
        src: 'src'
    };

    const lines = content.split('\n');
    for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith('#') || trimmed.length === 0) { continue; }

        const eqIndex = trimmed.indexOf('=');
        if (eqIndex < 0) { continue; }

        const key = trimmed.substring(0, eqIndex).trim();
        let value = trimmed.substring(eqIndex + 1).trim();

        // Strip quotes
        if (value.startsWith('"') && value.endsWith('"')) {
            value = value.substring(1, value.length - 1);
        }

        switch (key) {
            case 'name':
                config.name = value;
                break;
            case 'version':
                config.version = value;
                break;
            case 'entry':
                config.entry = value;
                break;
            case 'src':
                config.src = value;
                break;
            case 'target':
                // Single target
                if (VALID_TARGETS.includes(value)) {
                    config.targets = [value];
                }
                break;
            case 'targets':
                // Array: targets = ["interpret", "native"]
                if (value.startsWith('[') && value.endsWith(']')) {
                    const inner = value.substring(1, value.length - 1);
                    const targets = inner
                        .split(',')
                        .map(t => t.trim().replace(/^"|"$/g, ''))
                        .filter(t => VALID_TARGETS.includes(t));
                    if (targets.length > 0) {
                        config.targets = targets;
                    }
                }
                break;
        }
    }

    return config;
}

/**
 * Registers a file watcher for azora.toml and shows a notification when
 * the config changes.
 */
export function registerTomlWatcher(context: vscode.ExtensionContext): void {
    const watcher = vscode.workspace.createFileSystemWatcher('**/azora.toml');

    watcher.onDidChange(() => {
        vscode.window.showInformationMessage(
            'azora.toml has changed. Reload to update run configurations.',
            'Reload'
        ).then(selection => {
            if (selection === 'Reload') {
                vscode.commands.executeCommand('workbench.action.reloadWindow');
            }
        });
    });

    context.subscriptions.push(watcher);
}
