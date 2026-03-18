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

import { parseAzoraToml } from '../tasks';

describe('parseAzoraToml', () => {

    it('parses a basic project config', () => {
        const content = `
name = "my-project"
version = "1.0.0"
target = "interpret"
entry = "src/Main.az"
src = "src"
`;
        const config = parseAzoraToml(content);
        expect(config.name).toBe('my-project');
        expect(config.version).toBe('1.0.0');
        expect(config.targets).toEqual(['interpret']);
        expect(config.entry).toBe('src/Main.az');
        expect(config.src).toBe('src');
    });

    it('parses multiple targets', () => {
        const content = `
name = "app"
targets = ["interpret", "native", "web-js"]
`;
        const config = parseAzoraToml(content);
        expect(config.targets).toEqual(['interpret', 'native', 'web-js']);
    });

    it('uses defaults for missing fields', () => {
        const config = parseAzoraToml('name = "test"');
        expect(config.name).toBe('test');
        expect(config.version).toBe('0.1.0');
        expect(config.targets).toEqual(['interpret']);
        expect(config.entry).toBe('src/Main.az');
        expect(config.src).toBe('src');
    });

    it('ignores comments and blank lines', () => {
        const content = `
# This is a comment
name = "project"

# Another comment
version = "2.0.0"
`;
        const config = parseAzoraToml(content);
        expect(config.name).toBe('project');
        expect(config.version).toBe('2.0.0');
    });

    it('handles quoted and unquoted values', () => {
        const content = `
name = "quoted-name"
version = 1.0.0
`;
        const config = parseAzoraToml(content);
        expect(config.name).toBe('quoted-name');
        expect(config.version).toBe('1.0.0');
    });

    it('rejects invalid targets', () => {
        const content = `
name = "app"
target = "invalid-target"
`;
        const config = parseAzoraToml(content);
        // Should keep default since "invalid-target" is not valid
        expect(config.targets).toEqual(['interpret']);
    });

    it('filters invalid targets from array', () => {
        const content = `
name = "app"
targets = ["interpret", "bad", "native"]
`;
        const config = parseAzoraToml(content);
        expect(config.targets).toEqual(['interpret', 'native']);
    });

    it('handles all valid targets', () => {
        const content = `
targets = ["interpret", "native", "web-js", "web-wasm", "kotlin-jvm", "kmp", "csharp", "python"]
`;
        const config = parseAzoraToml(content);
        expect(config.targets).toHaveLength(8);
    });

    it('handles empty content', () => {
        const config = parseAzoraToml('');
        expect(config.name).toBe('');
        expect(config.targets).toEqual(['interpret']);
    });

    it('handles whitespace around equals', () => {
        const content = `
name   =   "spaced"
version  =  "3.0.0"
`;
        const config = parseAzoraToml(content);
        expect(config.name).toBe('spaced');
        expect(config.version).toBe('3.0.0');
    });

    it('parses single target value', () => {
        const content = `target = "native"`;
        const config = parseAzoraToml(content);
        expect(config.targets).toEqual(['native']);
    });
});
