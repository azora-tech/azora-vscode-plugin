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

import { AzoraSymbolResolver } from '../symbols/AzoraSymbolResolver';

describe('AzoraSymbolResolver', () => {
    let resolver: AzoraSymbolResolver;

    beforeEach(() => {
        resolver = new AzoraSymbolResolver();
    });

    describe('parseFile', () => {
        it('extracts func declarations', () => {
            const source = `func add(a: Int, b: Int): Int {
    return a + b
}`;
            const symbols = resolver.parseFile('/test.az', source);
            const func = symbols.find(s => s.name === 'add' && s.kind === 'func');
            expect(func).toBeDefined();
            expect(func!.params).toHaveLength(2);
            expect(func!.params[0].name).toBe('a');
            expect(func!.params[0].type).toBe('Int');
            expect(func!.returnType).toBe('Int');
        });

        it('extracts pack declarations with fields', () => {
            const source = `pack Point {
    var x: Int
    var y: Int
}`;
            const symbols = resolver.parseFile('/test.az', source);
            const pack = symbols.find(s => s.name === 'Point' && s.kind === 'pack');
            expect(pack).toBeDefined();
            expect(pack!.members.length).toBeGreaterThanOrEqual(2);
        });

        it('extracts enum declarations', () => {
            const source = `enum Color {
    Red,
    Green,
    Blue
}`;
            const symbols = resolver.parseFile('/test.az', source);
            const enumSym = symbols.find(s => s.name === 'Color' && s.kind === 'enum');
            expect(enumSym).toBeDefined();
            expect(enumSym!.members.length).toBeGreaterThanOrEqual(3);
        });

        it('extracts scope declarations', () => {
            const source = `scope MathUtils {
    func square(x: Int): Int {
        return x * x
    }
}`;
            const symbols = resolver.parseFile('/test.az', source);
            const scope = symbols.find(s => s.name === 'MathUtils' && s.kind === 'scope');
            expect(scope).toBeDefined();
        });

        it('extracts view declarations', () => {
            const source = `view MyView(title: String) {
    Text(title)
}`;
            const symbols = resolver.parseFile('/test.az', source);
            const view = symbols.find(s => s.name === 'MyView' && s.kind === 'view');
            expect(view).toBeDefined();
            expect(view!.params.some(p => p.name === 'title')).toBe(true);
        });

        it('extracts task declarations', () => {
            const source = `task fetchData(url: String): String {
    return await http.get(url)
}`;
            const symbols = resolver.parseFile('/test.az', source);
            const task = symbols.find(s => s.name === 'fetchData' && s.kind === 'task');
            expect(task).toBeDefined();
            expect(task!.returnType).toBe('String');
        });

        it('extracts test declarations', () => {
            const source = `test "addition works" {
    assert add(1, 2) == 3 { "Expected 3" }
}`;
            const symbols = resolver.parseFile('/test.az', source);
            const test = symbols.find(s => s.kind === 'test');
            expect(test).toBeDefined();
            expect(test!.name).toBe('addition works');
        });

        it('extracts variable declarations', () => {
            const source = `var count: Int = 0
fin name: String = "hello"`;
            const symbols = resolver.parseFile('/test.az', source);
            const varSym = symbols.find(s => s.name === 'count' && s.kind === 'var');
            const finSym = symbols.find(s => s.name === 'name' && s.kind === 'fin');
            expect(varSym).toBeDefined();
            expect(finSym).toBeDefined();
        });

        it('extracts fail declarations', () => {
            const source = `fail NetworkError {
    Timeout,
    ConnectionRefused,
    NotFound
}`;
            const symbols = resolver.parseFile('/test.az', source);
            const fail = symbols.find(s => s.name === 'NetworkError' && s.kind === 'fail');
            expect(fail).toBeDefined();
            expect(fail!.members.length).toBeGreaterThanOrEqual(3);
        });

        it('extracts slot declarations', () => {
            const source = `slot Shape {
    Circle(radius: Float)
    Rectangle(width: Float, height: Float)
}`;
            const symbols = resolver.parseFile('/test.az', source);
            const slot = symbols.find(s => s.name === 'Shape' && s.kind === 'slot');
            expect(slot).toBeDefined();
        });

        it('extracts impl blocks', () => {
            const source = `impl Point {
    func distance(): Float {
        return 0.0
    }
}`;
            const symbols = resolver.parseFile('/test.az', source);
            const impl = symbols.find(s => s.kind === 'impl');
            expect(impl).toBeDefined();
        });

        it('extracts generic func declarations', () => {
            // Generic params go after keyword: func<T> name(...)
            const source = `func<T> identity(value: T): T {
    return value
}`;
            const symbols = resolver.parseFile('/test.az', source);
            const func = symbols.find(s => s.name === 'identity' && s.kind === 'func');
            expect(func).toBeDefined();
            expect(func!.genericParams).toBeDefined();
            expect(func!.genericParams).toContain('T');
        });

        it('extracts doc comments', () => {
            const source = `/** Adds two numbers. */
func add(a: Int, b: Int): Int {
    return a + b
}`;
            const symbols = resolver.parseFile('/test.az', source);
            const func = symbols.find(s => s.name === 'add');
            expect(func).toBeDefined();
            expect(func!.documentation).toContain('Adds two numbers');
        });

        it('extracts visibility modifiers', () => {
            const source = `expose func publicFunc(): Void {}
confine func privateFunc(): Void {}`;
            const symbols = resolver.parseFile('/test.az', source);
            const exposedFunc = symbols.find(s => s.name === 'publicFunc');
            const confinedFunc = symbols.find(s => s.name === 'privateFunc');
            expect(exposedFunc).toBeDefined();
            expect(exposedFunc!.visibility).toBe('expose');
            expect(confinedFunc).toBeDefined();
            expect(confinedFunc!.visibility).toBe('confine');
        });

        it('handles empty file', () => {
            const symbols = resolver.parseFile('/test.az', '');
            expect(symbols).toHaveLength(0);
        });

        it('handles comments-only file', () => {
            const symbols = resolver.parseFile('/test.az', '// just a comment\n/* block */');
            expect(symbols).toHaveLength(0);
        });
    });

    describe('findSymbol', () => {
        it('finds symbol in current file', () => {
            resolver.parseFile('/test.az', 'func hello(): Void {}');
            const sym = resolver.findSymbol('hello', '/test.az');
            expect(sym).toBeDefined();
            expect(sym!.name).toBe('hello');
        });

        it('finds symbol across files', () => {
            resolver.parseFile('/a.az', 'pack Color { r: Int }');
            const sym = resolver.findSymbol('Color', '/b.az');
            expect(sym).toBeDefined();
            expect(sym!.name).toBe('Color');
        });

        it('returns undefined for unknown symbol', () => {
            resolver.parseFile('/test.az', 'func hello(): Void {}');
            const sym = resolver.findSymbol('nonexistent', '/test.az');
            expect(sym).toBeUndefined();
        });
    });

    describe('getMembersOf', () => {
        it('returns fields for pack', () => {
            resolver.parseFile('/test.az', `pack Point {
    var x: Int
    var y: Int
}`);
            const members = resolver.getMembersOf('Point', '/test.az');
            expect(members.some(m => m.name === 'x')).toBe(true);
            expect(members.some(m => m.name === 'y')).toBe(true);
        });

        it('returns variants for enum', () => {
            resolver.parseFile('/test.az', `enum Color {
    Red,
    Green,
    Blue
}`);
            const members = resolver.getMembersOf('Color', '/test.az');
            expect(members.some(m => m.name === 'Red')).toBe(true);
            expect(members.some(m => m.name === 'Green')).toBe(true);
            expect(members.some(m => m.name === 'Blue')).toBe(true);
        });

        it('returns empty array for unknown type', () => {
            const members = resolver.getMembersOf('Unknown', '/test.az');
            expect(members).toHaveLength(0);
        });

        it('includes impl methods for pack', () => {
            resolver.parseFile('/test.az', `pack Point {
    var x: Int
    var y: Int
}

impl Point {
    func magnitude(): Float {
        return 0.0
    }
}`);
            const members = resolver.getMembersOf('Point', '/test.az');
            expect(members.some(m => m.name === 'magnitude')).toBe(true);
        });
    });

    describe('getAllParsedFiles', () => {
        it('returns all parsed file paths', () => {
            resolver.parseFile('/a.az', 'func a(): Void {}');
            resolver.parseFile('/b.az', 'func b(): Void {}');
            const files = resolver.getAllParsedFiles();
            expect(files).toContain('/a.az');
            expect(files).toContain('/b.az');
        });

        it('returns empty array when no files parsed', () => {
            const files = resolver.getAllParsedFiles();
            expect(files).toHaveLength(0);
        });
    });

    describe('invalidateFile', () => {
        it('removes symbols for invalidated file', () => {
            resolver.parseFile('/test.az', 'func hello(): Void {}');
            expect(resolver.getSymbolsForFile('/test.az')).toHaveLength(1);
            resolver.invalidateFile('/test.az');
            expect(resolver.getSymbolsForFile('/test.az')).toHaveLength(0);
        });
    });

    describe('getTypeOf', () => {
        it('resolves variable type from declaration', () => {
            resolver.parseFile('/test.az', 'var count: Int = 0');
            const type = resolver.getTypeOf('count', '/test.az', 0);
            expect(type).toBe('Int');
        });

        it('returns undefined for unknown variable', () => {
            resolver.parseFile('/test.az', 'var count: Int = 0');
            const type = resolver.getTypeOf('unknown', '/test.az', 0);
            expect(type).toBeUndefined();
        });
    });
});
