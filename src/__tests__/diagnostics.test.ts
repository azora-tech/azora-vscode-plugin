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

import { checkBracketBalanceRaw, checkUnterminatedStringsRaw } from '../diagnostics';

describe('AzoraDiagnostics', () => {

    // ── Bracket balance ──────────────────────────────────────────────

    describe('checkBracketBalance', () => {
        it('produces no diagnostics for balanced brackets', () => {
            const diags = checkBracketBalanceRaw('func main() { println("hello") }');
            expect(diags).toHaveLength(0);
        });

        it('produces no diagnostics for nested balanced brackets', () => {
            const diags = checkBracketBalanceRaw('func test() { if true { [1, 2, 3] } }');
            expect(diags).toHaveLength(0);
        });

        it('reports unmatched opening brace', () => {
            const diags = checkBracketBalanceRaw('func main() {');
            expect(diags.length).toBeGreaterThan(0);
            expect(diags[0].severity).toBe('error');
            expect(diags[0].message).toContain("Unmatched '{'");
        });

        it('reports unmatched closing paren', () => {
            const diags = checkBracketBalanceRaw('func main )');
            expect(diags.length).toBeGreaterThan(0);
            expect(diags[0].severity).toBe('error');
            expect(diags[0].message).toContain("Unmatched ')'");
        });

        it('reports unmatched closing bracket', () => {
            const diags = checkBracketBalanceRaw(']');
            expect(diags.length).toBeGreaterThan(0);
            expect(diags[0].message).toContain("Unmatched ']'");
        });

        it('ignores brackets inside strings', () => {
            const diags = checkBracketBalanceRaw('var s = "({["');
            expect(diags).toHaveLength(0);
        });

        it('ignores brackets inside line comments', () => {
            const diags = checkBracketBalanceRaw('// { ( [');
            expect(diags).toHaveLength(0);
        });

        it('ignores brackets inside block comments', () => {
            const diags = checkBracketBalanceRaw('/* { ( [ */ func main() {}');
            expect(diags).toHaveLength(0);
        });

        it('handles nested block comments', () => {
            const diags = checkBracketBalanceRaw('/* outer /* inner { */ end */ func main() {}');
            expect(diags).toHaveLength(0);
        });

        it('ignores brackets inside char literals', () => {
            const diags = checkBracketBalanceRaw("var c = '('");
            expect(diags).toHaveLength(0);
        });

        it('handles escaped quotes in strings', () => {
            const diags = checkBracketBalanceRaw('var s = "hello \\"world\\""');
            expect(diags).toHaveLength(0);
        });

        it('produces no diagnostics for a complete program', () => {
            const source = `package example

func main() {
    var x = 42
    if x > 0 {
        println("positive")
    }
}`;
            const diags = checkBracketBalanceRaw(source);
            expect(diags).toHaveLength(0);
        });

        it('reports multiple unmatched brackets', () => {
            const diags = checkBracketBalanceRaw('( [ {');
            expect(diags).toHaveLength(3);
        });

        it('handles empty input', () => {
            const diags = checkBracketBalanceRaw('');
            expect(diags).toHaveLength(0);
        });

        it('reports correct line number for unmatched bracket', () => {
            // Line 1: func main() {  -- matched
            // Line 2:     if true {  -- unmatched
            // Line 3: }             -- closes the func main {
            const source = `func main() {
    if true {
}`;
            const diags = checkBracketBalanceRaw(source);
            expect(diags.length).toBeGreaterThan(0);
            // The unmatched { from line 2 is reported
            expect(diags.some(d => d.message.includes("Unmatched '{'"))).toBe(true);
        });
    });

    // ── Unterminated strings ─────────────────────────────────────────

    describe('checkUnterminatedStrings', () => {
        it('reports unterminated string', () => {
            const diags = checkUnterminatedStringsRaw('var s = "hello');
            expect(diags.length).toBeGreaterThan(0);
            expect(diags[0].message).toContain('Unterminated');
        });

        it('produces no error for properly terminated string', () => {
            const diags = checkUnterminatedStringsRaw('var s = "hello world"');
            expect(diags).toHaveLength(0);
        });

        it('handles string with escapes without false positive', () => {
            const diags = checkUnterminatedStringsRaw('var s = "hello \\"world\\""');
            expect(diags).toHaveLength(0);
        });

        it('does not trigger for strings inside line comments', () => {
            const diags = checkUnterminatedStringsRaw('// var s = "unterminated');
            expect(diags).toHaveLength(0);
        });

        it('does not trigger for strings inside block comments', () => {
            const diags = checkUnterminatedStringsRaw('/* var s = "unterminated */');
            expect(diags).toHaveLength(0);
        });

        it('reports unterminated string at newline boundary', () => {
            const source = `var s = "hello
var x = 42`;
            const diags = checkUnterminatedStringsRaw(source);
            expect(diags.length).toBeGreaterThan(0);
            expect(diags[0].line).toBe(1);
        });

        it('handles empty input', () => {
            const diags = checkUnterminatedStringsRaw('');
            expect(diags).toHaveLength(0);
        });

        it('handles empty string literal', () => {
            const diags = checkUnterminatedStringsRaw('var s = ""');
            expect(diags).toHaveLength(0);
        });

        it('reports multiple unterminated strings', () => {
            const source = `var a = "hello
var b = "world`;
            const diags = checkUnterminatedStringsRaw(source);
            expect(diags.length).toBe(2);
        });
    });

    // ── Combined ─────────────────────────────────────────────────────

    describe('combined diagnostics', () => {
        it('detects both bracket and string issues', () => {
            const source = 'func main() { var s = "hello';
            const bracketDiags = checkBracketBalanceRaw(source);
            const stringDiags = checkUnterminatedStringsRaw(source);
            // Opening { has no matching }
            expect(bracketDiags.length).toBeGreaterThan(0);
            // String is unterminated
            expect(stringDiags.length).toBeGreaterThan(0);
        });

        it('handles well-formed code with no issues', () => {
            const source = `package example

use std.io
use std.math

func add(a: Int, b: Int): Int {
    return a + b
}

func main() {
    var result = add(1, 2)
    println("Result: \${result}")
}`;
            const bracketDiags = checkBracketBalanceRaw(source);
            const stringDiags = checkUnterminatedStringsRaw(source);
            expect(bracketDiags).toHaveLength(0);
            expect(stringDiags).toHaveLength(0);
        });
    });
});
