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

import { AzoraSymbol, SymbolKind } from './AzoraSymbolResolver';

/**
 * Fallback stdlib symbols used when Internal/Std/ files are not found on disk.
 * These are extracted from the actual Azora stdlib source files.
 */

const STDLIB_PATH = '<stdlib>';

/** Creates an AzoraSymbol with the given properties and stdlib defaults. */
function sym(
    name: string,
    kind: SymbolKind,
    opts?: {
        type?: string;
        params?: Array<{ name: string; type?: string }>;
        returnType?: string;
        members?: AzoraSymbol[];
        documentation?: string;
        genericParams?: string[];
        implTarget?: string;
        mutability?: 'var' | 'fin' | 'rem' | '';
        visibility?: 'expose' | 'confine' | '';
    }
): AzoraSymbol {
    return {
        name,
        kind,
        type: opts?.type,
        members: opts?.members || [],
        params: opts?.params || [],
        returnType: opts?.returnType,
        line: 0,
        column: 0,
        filePath: STDLIB_PATH,
        documentation: opts?.documentation,
        genericParams: opts?.genericParams,
        implTarget: opts?.implTarget,
        mutability: opts?.mutability,
        visibility: opts?.visibility,
    };
}

/** Creates a field symbol for use in pack member lists. */
function field(name: string, type: string, mut: 'var' | 'fin' = 'var', vis: '' | 'confine' = ''): AzoraSymbol {
    return sym(name, 'field', { type, mutability: mut, visibility: vis });
}

/** Creates a method symbol for use in type member lists. */
function method(
    name: string,
    params: Array<{ name: string; type?: string }>,
    returnType?: string,
    doc?: string
): AzoraSymbol {
    return sym(name, 'method', { params, returnType, documentation: doc });
}

/** Creates a computed property symbol. */
function prop(name: string, type: string, doc?: string): AzoraSymbol {
    return sym(name, 'property', { type, documentation: doc });
}

/** Creates an enum/slot/fail variant symbol. */
function variant(name: string, params?: Array<{ name: string; type?: string }>): AzoraSymbol {
    return sym(name, 'variant', { params });
}

/** Creates a constant (fin) symbol. */
function constant(name: string, type: string, doc?: string): AzoraSymbol {
    return sym(name, 'fin', { type, documentation: doc, mutability: 'fin' });
}

// ──────────────────────────────────────────────────
//  UI Module (std.ui)
// ──────────────────────────────────────────────────

const modifierFields: AzoraSymbol[] = [
    field('padTop', 'Int'), field('padRight', 'Int'), field('padBottom', 'Int'), field('padLeft', 'Int'),
    field('mrgTop', 'Int'), field('mrgRight', 'Int'), field('mrgBottom', 'Int'), field('mrgLeft', 'Int'),
    field('w', 'Int'), field('h', 'Int'),
    field('maxW', 'Bool'), field('maxH', 'Bool'),
    field('bg', 'String'), field('fg', 'String'),
    field('fSize', 'Int'), field('fWeight', 'String'),
    field('isBold', 'Bool'), field('isItalic', 'Bool'),
    field('bRadius', 'Int'), field('bWidth', 'Int'), field('bColor', 'String'),
    field('gapSize', 'Int'), field('alignValue', 'String'), field('justifyValue', 'String'),
    field('onClick', '() -> Unit'), field('isClickable', 'Bool'),
    field('shadowElevation', 'Int'), field('opacityValue', 'Real'),
];

const modifierMethods: AzoraSymbol[] = [
    method('padding', [{ name: 'all', type: 'Int' }], 'Modifier', 'Sets equal padding on all four sides.'),
    method('paddingH', [{ name: 'horizontal', type: 'Int' }], 'Modifier', 'Sets horizontal (left and right) padding.'),
    method('paddingV', [{ name: 'vertical', type: 'Int' }], 'Modifier', 'Sets vertical (top and bottom) padding.'),
    method('margin', [{ name: 'all', type: 'Int' }], 'Modifier', 'Sets equal margin on all four sides.'),
    method('marginH', [{ name: 'horizontal', type: 'Int' }], 'Modifier', 'Sets horizontal (left and right) margin.'),
    method('marginV', [{ name: 'vertical', type: 'Int' }], 'Modifier', 'Sets vertical (top and bottom) margin.'),
    method('width', [{ name: 'px', type: 'Int' }], 'Modifier', 'Sets the element width in pixels.'),
    method('height', [{ name: 'px', type: 'Int' }], 'Modifier', 'Sets the element height in pixels.'),
    method('fillMaxWidth', [], 'Modifier', 'Makes the element stretch to fill available width.'),
    method('fillMaxHeight', [], 'Modifier', 'Makes the element stretch to fill available height.'),
    method('background', [{ name: 'color', type: 'String' }], 'Modifier', 'Sets the background color.'),
    method('color', [{ name: 'c', type: 'String' }], 'Modifier', 'Sets the foreground (text) color.'),
    method('fontSize', [{ name: 'size', type: 'Int' }], 'Modifier', 'Sets the font size in pixels.'),
    method('fontWeight', [{ name: 'w', type: 'String' }], 'Modifier', 'Sets the font weight.'),
    method('bold', [], 'Modifier', 'Shorthand for setting the font weight to bold.'),
    method('italic', [], 'Modifier', 'Shorthand for setting the font style to italic.'),
    method('borderRadius', [{ name: 'r', type: 'Int' }], 'Modifier', 'Sets the border radius for rounded corners.'),
    method('border', [{ name: 'width', type: 'Int' }, { name: 'color', type: 'String' }], 'Modifier', 'Sets a border with the given width and color.'),
    method('gap', [{ name: 'g', type: 'Int' }], 'Modifier', 'Sets the gap between child elements.'),
    method('align', [{ name: 'a', type: 'String' }], 'Modifier', 'Sets the cross-axis alignment.'),
    method('justify', [{ name: 'j', type: 'String' }], 'Modifier', 'Sets the main-axis justification.'),
    method('clickable', [{ name: 'handler', type: '() -> Unit' }], 'Modifier', 'Makes the element clickable.'),
    method('shadow', [{ name: 'elevation', type: 'Int' }], 'Modifier', 'Applies a box shadow with the given elevation.'),
    method('opacity', [{ name: 'o', type: 'Real' }], 'Modifier', 'Sets the element opacity.'),
];

const modifierPack = sym('Modifier', 'pack', {
    members: modifierFields,
    documentation: 'A chainable style descriptor for UI elements.',
});

const modifierImpl = sym('impl Modifier', 'impl', {
    implTarget: 'Modifier',
    members: modifierMethods,
});

const uiViews: AzoraSymbol[] = [
    sym('Text', 'view', {
        params: [{ name: 'content', type: 'String' }, { name: 'modifier', type: 'Modifier' }],
        documentation: 'Displays a text string.',
    }),
    sym('Button', 'view', {
        params: [{ name: 'label', type: 'String' }, { name: 'onClick', type: '() -> Unit' }, { name: 'modifier', type: 'Modifier' }],
        documentation: 'Displays a clickable button.',
    }),
    sym('Input', 'view', {
        params: [{ name: 'value', type: 'String' }, { name: 'onInput', type: '(String) -> Unit' }, { name: 'modifier', type: 'Modifier' }],
        documentation: 'Displays a text input field.',
    }),
    sym('Image', 'view', {
        params: [{ name: 'src', type: 'String' }, { name: 'alt', type: 'String' }, { name: 'modifier', type: 'Modifier' }],
        documentation: 'Displays an image.',
    }),
    sym('Link', 'view', {
        params: [{ name: 'href', type: 'String' }, { name: 'label', type: 'String' }, { name: 'modifier', type: 'Modifier' }],
        documentation: 'Displays a hyperlink.',
    }),
    sym('Spacer', 'view', {
        params: [{ name: 'modifier', type: 'Modifier' }],
        documentation: 'Inserts empty space.',
    }),
    sym('Divider', 'view', {
        params: [{ name: 'modifier', type: 'Modifier' }],
        documentation: 'Displays a horizontal divider line.',
    }),
    sym('Icon', 'view', {
        params: [{ name: 'name', type: 'String' }, { name: 'modifier', type: 'Modifier' }],
        documentation: 'Displays an icon by name.',
    }),
    sym('Column', 'view', {
        params: [{ name: 'modifier', type: 'Modifier' }, { name: 'children', type: '() -> Unit' }],
        documentation: 'Arranges children in a vertical stack.',
    }),
    sym('Row', 'view', {
        params: [{ name: 'modifier', type: 'Modifier' }, { name: 'children', type: '() -> Unit' }],
        documentation: 'Arranges children in a horizontal row.',
    }),
    sym('Box', 'view', {
        params: [{ name: 'modifier', type: 'Modifier' }, { name: 'children', type: '() -> Unit' }],
        documentation: 'Stacks children on top of each other.',
    }),
    sym('Card', 'view', {
        params: [{ name: 'modifier', type: 'Modifier' }, { name: 'children', type: '() -> Unit' }],
        documentation: 'Displays children inside an elevated card surface.',
    }),
    sym('ScrollView', 'view', {
        params: [{ name: 'modifier', type: 'Modifier' }, { name: 'children', type: '() -> Unit' }],
        documentation: 'Wraps children in a scrollable viewport.',
    }),
    sym('Center', 'view', {
        params: [{ name: 'modifier', type: 'Modifier' }, { name: 'children', type: '() -> Unit' }],
        documentation: 'Centers its children both horizontally and vertically.',
    }),
    sym('NavHost', 'view', {
        params: [{ name: 'route', type: 'Int' }, { name: 'routes', type: '[String]' }, { name: 'children', type: '() -> Unit' }],
        documentation: 'A navigation host that renders only the child matching the current route index.',
    }),
    // Additional common UI components (from completion provider)
    sym('Header', 'view', { params: [{ name: 'modifier', type: 'Modifier' }, { name: 'children', type: '() -> Unit' }], documentation: 'Header section.' }),
    sym('Footer', 'view', { params: [{ name: 'modifier', type: 'Modifier' }, { name: 'children', type: '() -> Unit' }], documentation: 'Footer section.' }),
    sym('Nav', 'view', { params: [{ name: 'modifier', type: 'Modifier' }, { name: 'children', type: '() -> Unit' }], documentation: 'Navigation section.' }),
    sym('Section', 'view', { params: [{ name: 'modifier', type: 'Modifier' }, { name: 'children', type: '() -> Unit' }], documentation: 'Section container.' }),
    sym('Stack', 'view', { params: [{ name: 'modifier', type: 'Modifier' }, { name: 'children', type: '() -> Unit' }], documentation: 'Stack container.' }),
    sym('Grid', 'view', { params: [{ name: 'modifier', type: 'Modifier' }, { name: 'children', type: '() -> Unit' }], documentation: 'Grid layout.' }),
    sym('Dialog', 'view', { params: [{ name: 'modifier', type: 'Modifier' }, { name: 'children', type: '() -> Unit' }], documentation: 'Dialog overlay.' }),
    sym('Form', 'view', { params: [{ name: 'modifier', type: 'Modifier' }, { name: 'children', type: '() -> Unit' }], documentation: 'Form container.' }),
    sym('Table', 'view', { params: [{ name: 'modifier', type: 'Modifier' }, { name: 'children', type: '() -> Unit' }], documentation: 'Table element.' }),
    sym('TextArea', 'view', { params: [{ name: 'value', type: 'String' }, { name: 'modifier', type: 'Modifier' }], documentation: 'Multi-line text input.' }),
    sym('Dropdown', 'view', { params: [{ name: 'items', type: '[String]' }, { name: 'selected', type: 'Int' }, { name: 'modifier', type: 'Modifier' }], documentation: 'Dropdown select.' }),
    sym('Checkbox', 'view', { params: [{ name: 'checked', type: 'Bool' }, { name: 'modifier', type: 'Modifier' }], documentation: 'Checkbox input.' }),
    sym('Switch', 'view', { params: [{ name: 'on', type: 'Bool' }, { name: 'modifier', type: 'Modifier' }], documentation: 'Toggle switch.' }),
    sym('Slider', 'view', { params: [{ name: 'value', type: 'Real' }, { name: 'min', type: 'Real' }, { name: 'max', type: 'Real' }, { name: 'modifier', type: 'Modifier' }], documentation: 'Slider input.' }),
    sym('ProgressBar', 'view', { params: [{ name: 'value', type: 'Real' }, { name: 'modifier', type: 'Modifier' }], documentation: 'Progress indicator.' }),
    sym('List', 'view', { params: [{ name: 'items', type: '[Any]' }, { name: 'children', type: '(Any) -> Unit' }], documentation: 'List container.' }),
];

// ──────────────────────────────────────────────────
//  Math Module (std.math)
// ──────────────────────────────────────────────────

const mathScope = sym('math', 'scope', {
    members: [
        constant('PI', 'Real', 'The ratio of a circle\'s circumference to its diameter.'),
        constant('E', 'Real', 'Euler\'s number, the base of natural logarithms.'),
        constant('TAU', 'Real', 'The ratio of a circle\'s circumference to its radius (2 * PI).'),
        constant('SQRT2', 'Real', 'The square root of 2.'),
        constant('PHI', 'Real', 'The golden ratio (phi).'),
        constant('INF', 'Real', 'Positive infinity representation.'),
        constant('EPSILON', 'Real', 'The smallest positive real value.'),
    ],
    documentation: 'Core mathematical constants.',
});

const mathFuncs: AzoraSymbol[] = [
    sym('abs', 'func', { params: [{ name: 'x', type: 'T' }], returnType: 'T', genericParams: ['T'], documentation: 'Returns the absolute value of the given number.' }),
    sym('min', 'func', { params: [{ name: 'a', type: 'T' }, { name: 'b', type: 'T' }], returnType: 'T', genericParams: ['T'], documentation: 'Returns the smaller of two values.' }),
    sym('max', 'func', { params: [{ name: 'a', type: 'T' }, { name: 'b', type: 'T' }], returnType: 'T', genericParams: ['T'], documentation: 'Returns the larger of two values.' }),
    sym('clamp', 'func', { params: [{ name: 'x', type: 'T' }, { name: 'lo', type: 'T' }, { name: 'hi', type: 'T' }], returnType: 'T', genericParams: ['T'], documentation: 'Constrains a value within the given range.' }),
    sym('sign', 'func', { params: [{ name: 'x', type: 'T' }], returnType: 'Int', genericParams: ['T'], documentation: 'Returns the sign of a number as an integer.' }),
    sym('lerp', 'func', { params: [{ name: 'a', type: 'Real' }, { name: 'b', type: 'Real' }, { name: 't', type: 'Real' }], returnType: 'Real', documentation: 'Performs linear interpolation between two values.' }),
    sym('floor', 'func', { params: [{ name: 'x', type: 'Real' }], returnType: 'Int', documentation: 'Returns the floor of a real number.' }),
    sym('ceil', 'func', { params: [{ name: 'x', type: 'Real' }], returnType: 'Int', documentation: 'Returns the ceiling of a real number.' }),
    sym('round', 'func', { params: [{ name: 'x', type: 'Real' }], returnType: 'Int', documentation: 'Rounds a real number to the nearest integer.' }),
    sym('frac', 'func', { params: [{ name: 'x', type: 'Real' }], returnType: 'Real', documentation: 'Returns the fractional part of a real number.' }),
    sym('mapRange', 'func', { params: [{ name: 'x', type: 'Real' }, { name: 'inMin', type: 'Real' }, { name: 'inMax', type: 'Real' }, { name: 'outMin', type: 'Real' }, { name: 'outMax', type: 'Real' }], returnType: 'Real', documentation: 'Maps a value from one range to another.' }),
    sym('approxEqual', 'func', { params: [{ name: 'a', type: 'Real' }, { name: 'b', type: 'Real' }, { name: 'epsilon', type: 'Real' }], returnType: 'Bool', documentation: 'Checks if two real numbers are approximately equal.' }),
    // Math/Extra
    sym('pow', 'func', { params: [{ name: 'base', type: 'T' }, { name: 'exp', type: 'Int' }], returnType: 'T', genericParams: ['T'], documentation: 'Computes exponentiation.' }),
    sym('factorial', 'func', { params: [{ name: 'n', type: 'T' }], returnType: 'T', genericParams: ['T'], documentation: 'Computes the factorial of n.' }),
    sym('gcd', 'func', { params: [{ name: 'a', type: 'T' }, { name: 'b', type: 'T' }], returnType: 'T', genericParams: ['T'], documentation: 'Computes the greatest common divisor.' }),
    sym('lcm', 'func', { params: [{ name: 'a', type: 'T' }, { name: 'b', type: 'T' }], returnType: 'T', genericParams: ['T'], documentation: 'Computes the least common multiple.' }),
    sym('isEven', 'func', { params: [{ name: 'n', type: 'T' }], returnType: 'Bool', genericParams: ['T'], documentation: 'Checks if an integer is even.' }),
    sym('isOdd', 'func', { params: [{ name: 'n', type: 'T' }], returnType: 'Bool', genericParams: ['T'], documentation: 'Checks if an integer is odd.' }),
    sym('sum', 'func', { params: [{ name: 'arr', type: '[T]' }], returnType: 'T', genericParams: ['T'], documentation: 'Computes the sum of an integer array.' }),
    sym('sumReal', 'func', { params: [{ name: 'arr', type: '[T]' }], returnType: 'T', genericParams: ['T'], documentation: 'Computes the sum of a real array.' }),
    sym('product', 'func', { params: [{ name: 'arr', type: '[T]' }], returnType: 'T', genericParams: ['T'], documentation: 'Computes the product of an array.' }),
    sym('fib', 'func', { params: [{ name: 'n', type: 'T' }], returnType: 'T', genericParams: ['T'], documentation: 'Computes the Nth Fibonacci number.' }),
    sym('isPrime', 'func', { params: [{ name: 'n', type: 'Int' }], returnType: 'Bool', documentation: 'Checks if a number is prime.' }),
    sym('average', 'func', { params: [{ name: 'arr', type: '[Int]' }], returnType: 'Real', documentation: 'Computes the average of an integer array.' }),
    sym('choose', 'func', { params: [{ name: 'n', type: 'Int' }, { name: 'k', type: 'Int' }], returnType: 'Int', documentation: 'Computes n choose k (binomial coefficient).' }),
    sym('isqrt', 'func', { params: [{ name: 'n', type: 'Int' }], returnType: 'Int', documentation: 'Computes the integer square root.' }),
];

// ──────────────────────────────────────────────────
//  IO Module (std.io)
// ──────────────────────────────────────────────────

const fmtScope = sym('fmt', 'scope', {
    members: [
        constant('newline', 'String', 'A newline character.'),
        constant('tab', 'String', 'A tab character.'),
        constant('space', 'String', 'A single space character.'),
    ],
});

const ioFuncs: AzoraSymbol[] = [
    sym('separator', 'func', { params: [{ name: 'char', type: 'String' }, { name: 'length', type: 'Int' }], returnType: 'String', documentation: 'Creates a separator string by repeating a character.' }),
    sym('header', 'func', { params: [{ name: 'title', type: 'String' }, { name: 'width', type: 'Int' }], returnType: 'String', documentation: 'Prints a formatted section header.' }),
    // IO/Convert
    sym('intToString', 'func', { params: [{ name: 'n', type: 'T' }], returnType: 'String', genericParams: ['T'], documentation: 'Converts an integer to its string representation.' }),
    sym('realToString', 'func', { params: [{ name: 'n', type: 'T' }], returnType: 'String', genericParams: ['T'], documentation: 'Converts a real number to its string representation.' }),
    sym('boolToString', 'func', { params: [{ name: 'b', type: 'T' }], returnType: 'String', genericParams: ['T'], documentation: 'Converts a boolean to its string representation.' }),
    sym('padLeft', 'func', { params: [{ name: 's', type: 'T' }, { name: 'count', type: 'Int' }, { name: 'char', type: 'T' }], returnType: 'T', genericParams: ['T'], documentation: 'Pads a string on the left.' }),
    sym('padRight', 'func', { params: [{ name: 's', type: 'T' }, { name: 'count', type: 'Int' }, { name: 'char', type: 'T' }], returnType: 'T', genericParams: ['T'], documentation: 'Pads a string on the right.' }),
    sym('repeatString', 'func', { params: [{ name: 's', type: 'T' }, { name: 'count', type: 'Int' }], returnType: 'T', genericParams: ['T'], documentation: 'Repeats a string the given number of times.' }),
    sym('joinArray', 'func', { params: [{ name: 'arr', type: '[T]' }, { name: 'sep', type: 'T' }], returnType: 'T', genericParams: ['T'], documentation: 'Joins an array of strings with a separator.' }),
];

// ──────────────────────────────────────────────────
//  String Module (std.string)
// ──────────────────────────────────────────────────

const stringError = sym('StringError', 'fail', {
    members: [variant('IndexOutOfBounds'), variant('EmptyString'), variant('InvalidFormat')],
    documentation: 'Errors that can occur during string operations.',
});

const stringFuncs: AzoraSymbol[] = [
    sym('strLength', 'func', { params: [{ name: 's', type: 'String' }], returnType: 'Int', documentation: 'Returns the length of a string.' }),
    sym('strCharAt', 'func', { params: [{ name: 's', type: 'String' }, { name: 'index', type: 'Int' }], returnType: 'Char!StringError', documentation: 'Returns the character at the given index.' }),
    sym('strSlice', 'func', { params: [{ name: 's', type: 'String' }, { name: 'start', type: 'Int' }, { name: 'end', type: 'Int' }], returnType: 'String', documentation: 'Extracts a substring from start (inclusive) to end (exclusive).' }),
    sym('strStartsWith', 'func', { params: [{ name: 's', type: 'String' }, { name: 'prefix', type: 'String' }], returnType: 'Bool', documentation: 'Checks if a string starts with the given prefix.' }),
    sym('strEndsWith', 'func', { params: [{ name: 's', type: 'String' }, { name: 'suffix', type: 'String' }], returnType: 'Bool', documentation: 'Checks if a string ends with the given suffix.' }),
    sym('strContains', 'func', { params: [{ name: 's', type: 'String' }, { name: 'sub', type: 'String' }], returnType: 'Bool', documentation: 'Checks if a string contains the given substring.' }),
    sym('strIndexOf', 'func', { params: [{ name: 's', type: 'String' }, { name: 'sub', type: 'String' }], returnType: 'Int', documentation: 'Finds the first occurrence of a substring.' }),
    sym('strTrim', 'func', { params: [{ name: 's', type: 'String' }], returnType: 'String', documentation: 'Removes whitespace from both ends of a string.' }),
    sym('strToUpper', 'func', { params: [{ name: 's', type: 'String' }], returnType: 'String', documentation: 'Converts a string to uppercase.' }),
    sym('strToLower', 'func', { params: [{ name: 's', type: 'String' }], returnType: 'String', documentation: 'Converts a string to lowercase.' }),
    sym('strReplace', 'func', { params: [{ name: 's', type: 'String' }, { name: 'old', type: 'String' }, { name: 'new', type: 'String' }], returnType: 'String', documentation: 'Replaces all occurrences of a substring.' }),
    sym('strSplit', 'func', { params: [{ name: 's', type: 'String' }, { name: 'delim', type: 'String' }], returnType: '[String]', documentation: 'Splits a string by a delimiter.' }),
    sym('strToChars', 'func', { params: [{ name: 's', type: 'String' }], returnType: '[Char]', documentation: 'Converts a string to an array of characters.' }),
    sym('charsToString', 'func', { params: [{ name: 'chars', type: '[Char]' }], returnType: 'String', documentation: 'Builds a string from an array of characters.' }),
    sym('strIsEmpty', 'func', { params: [{ name: 's', type: 'String' }], returnType: 'Bool', documentation: 'Checks if a string is empty.' }),
    sym('strIsNotEmpty', 'func', { params: [{ name: 's', type: 'String' }], returnType: 'Bool', documentation: 'Checks if a string is not empty.' }),
    sym('strReverse', 'func', { params: [{ name: 's', type: 'String' }], returnType: 'String', documentation: 'Reverses a string.' }),
    sym('strRepeat', 'func', { params: [{ name: 's', type: 'String' }, { name: 'n', type: 'Int' }], returnType: 'String', documentation: 'Repeats a string the given number of times.' }),
    sym('strIsNumeric', 'func', { params: [{ name: 's', type: 'String' }], returnType: 'Bool', documentation: 'Checks if a string contains only digits.' }),
    sym('strIsAlpha', 'func', { params: [{ name: 's', type: 'String' }], returnType: 'Bool', documentation: 'Checks if a string contains only alphabetic characters.' }),
];

// ──────────────────────────────────────────────────
//  Char Module (std.char)
// ──────────────────────────────────────────────────

const charFuncs: AzoraSymbol[] = [
    sym('charToCode', 'func', { params: [{ name: 'c', type: 'Char' }], returnType: 'Int', documentation: 'Returns the Unicode code point of a character.' }),
    sym('codeToChar', 'func', { params: [{ name: 'code', type: 'Int' }], returnType: 'Char', documentation: 'Returns the character for a Unicode code point.' }),
    sym('charIsDigit', 'func', { params: [{ name: 'c', type: 'Char' }], returnType: 'Bool', documentation: 'Checks if a character is an ASCII digit.' }),
    sym('charIsAlpha', 'func', { params: [{ name: 'c', type: 'Char' }], returnType: 'Bool', documentation: 'Checks if a character is an ASCII letter.' }),
    sym('charIsAlphanumeric', 'func', { params: [{ name: 'c', type: 'Char' }], returnType: 'Bool', documentation: 'Checks if a character is alphanumeric.' }),
    sym('charIsUpper', 'func', { params: [{ name: 'c', type: 'Char' }], returnType: 'Bool', documentation: 'Checks if a character is uppercase.' }),
    sym('charIsLower', 'func', { params: [{ name: 'c', type: 'Char' }], returnType: 'Bool', documentation: 'Checks if a character is lowercase.' }),
    sym('charIsWhitespace', 'func', { params: [{ name: 'c', type: 'Char' }], returnType: 'Bool', documentation: 'Checks if a character is whitespace.' }),
    sym('charToUpper', 'func', { params: [{ name: 'c', type: 'Char' }], returnType: 'Char', documentation: 'Converts a character to uppercase.' }),
    sym('charToLower', 'func', { params: [{ name: 'c', type: 'Char' }], returnType: 'Char', documentation: 'Converts a character to lowercase.' }),
    sym('charIsAscii', 'func', { params: [{ name: 'c', type: 'Char' }], returnType: 'Bool', documentation: 'Checks if a character is an ASCII character.' }),
    sym('charIsPrintable', 'func', { params: [{ name: 'c', type: 'Char' }], returnType: 'Bool', documentation: 'Checks if a character is printable.' }),
    sym('charIsHexDigit', 'func', { params: [{ name: 'c', type: 'Char' }], returnType: 'Bool', documentation: 'Checks if a character is a hexadecimal digit.' }),
    sym('hexDigitToInt', 'func', { params: [{ name: 'c', type: 'Char' }], returnType: 'Int', documentation: 'Converts a hex digit character to its integer value.' }),
    sym('digitToInt', 'func', { params: [{ name: 'c', type: 'Char' }], returnType: 'Int', documentation: 'Converts a digit character to its integer value.' }),
    sym('intToDigit', 'func', { params: [{ name: 'n', type: 'Int' }], returnType: 'Char', documentation: 'Converts an integer (0-9) to a digit character.' }),
];

// ──────────────────────────────────────────────────
//  Functional Module (std.functional)
// ──────────────────────────────────────────────────

const functionalFuncs: AzoraSymbol[] = [
    sym('identity', 'func', { params: [{ name: 'x', type: 'T' }], returnType: 'T', genericParams: ['T'], documentation: 'Returns the identity value.' }),
    sym('map', 'func', { params: [{ name: 'arr', type: '[T]' }, { name: 'f', type: '(T) -> T' }], returnType: '[T]', genericParams: ['T'], documentation: 'Applies a transformation to each element of an array.' }),
    sym('filter', 'func', { params: [{ name: 'arr', type: '[T]' }, { name: 'pred', type: '(T) -> Bool' }], returnType: '[T]', genericParams: ['T'], documentation: 'Returns elements that satisfy the predicate.' }),
    sym('reduce', 'func', { params: [{ name: 'arr', type: '[T]' }, { name: 'initial', type: 'T' }, { name: 'f', type: '(T, T) -> T' }], returnType: 'T', genericParams: ['T'], documentation: 'Reduces an array to a single value.' }),
    sym('forEach', 'func', { params: [{ name: 'arr', type: '[T]' }, { name: 'action', type: '(T) -> Unit' }], returnType: 'Unit', genericParams: ['T'], documentation: 'Applies an action to each element.' }),
    sym('any', 'func', { params: [{ name: 'arr', type: '[T]' }, { name: 'pred', type: '(T) -> Bool' }], returnType: 'Bool', genericParams: ['T'], documentation: 'Returns true if any element satisfies the predicate.' }),
    sym('all', 'func', { params: [{ name: 'arr', type: '[T]' }, { name: 'pred', type: '(T) -> Bool' }], returnType: 'Bool', genericParams: ['T'], documentation: 'Returns true if all elements satisfy the predicate.' }),
    sym('none', 'func', { params: [{ name: 'arr', type: '[T]' }, { name: 'pred', type: '(T) -> Bool' }], returnType: 'Bool', genericParams: ['T'], documentation: 'Returns true if no elements satisfy the predicate.' }),
    sym('take', 'func', { params: [{ name: 'arr', type: '[T]' }, { name: 'n', type: 'Int' }], returnType: '[T]', genericParams: ['T'], documentation: 'Returns the first N elements.' }),
    sym('drop', 'func', { params: [{ name: 'arr', type: '[T]' }, { name: 'n', type: 'Int' }], returnType: '[T]', genericParams: ['T'], documentation: 'Skips the first N elements.' }),
    sym('zip', 'func', { params: [{ name: 'a', type: '[T]' }, { name: 'b', type: '[T]' }], returnType: '[[T]]', genericParams: ['T'], documentation: 'Zips two arrays into an array of pairs.' }),
    sym('fill', 'func', { params: [{ name: 'value', type: 'T' }, { name: 'count', type: 'Int' }], returnType: '[T]', genericParams: ['T'], documentation: 'Creates an array filled with a given value.' }),
    sym('generate', 'func', { params: [{ name: 'count', type: 'T' }, { name: 'f', type: '(T) -> T' }], returnType: '[T]', genericParams: ['T'], documentation: 'Generates an array by applying a function to each index.' }),
    sym('countWhere', 'func', { params: [{ name: 'arr', type: '[T]' }, { name: 'pred', type: '(T) -> Bool' }], returnType: 'Int', genericParams: ['T'], documentation: 'Counts elements that satisfy a predicate.' }),
    sym('findOr', 'func', { params: [{ name: 'arr', type: '[T]' }, { name: 'pred', type: '(T) -> Bool' }, { name: 'default', type: 'T' }], returnType: 'T', genericParams: ['T'], documentation: 'Finds the first element satisfying a predicate, or returns the default.' }),
];

// ──────────────────────────────────────────────────
//  Container Module: List, Map, Set
// ──────────────────────────────────────────────────

const listMethods: AzoraSymbol[] = [
    prop('length', 'Int', 'The number of elements in the list.'),
    prop('isEmpty', 'Bool', 'Whether the list contains no elements.'),
    prop('isNotEmpty', 'Bool', 'Whether the list contains at least one element.'),
    prop('first', 'T', 'The first element in the list.'),
    prop('last', 'T', 'The last element in the list.'),
    prop('reversed', 'List<T>', 'A new list with elements in reverse order.'),
    method('get', [{ name: 'index', type: 'Int' }], 'T', 'Returns the element at the given index.'),
    method('add', [{ name: 'element', type: 'T' }], undefined, 'Appends an element to the end of the list.'),
    method('insert', [{ name: 'index', type: 'Int' }, { name: 'element', type: 'T' }], undefined, 'Inserts an element at the specified index.'),
    method('set', [{ name: 'index', type: 'Int' }, { name: 'element', type: 'T' }], undefined, 'Replaces the element at the specified index.'),
    method('removeAt', [{ name: 'index', type: 'Int' }], 'T', 'Removes and returns the element at the specified index.'),
    method('removeFirst', [], 'T', 'Removes and returns the first element.'),
    method('removeLast', [], 'T', 'Removes and returns the last element.'),
    method('clear', [], undefined, 'Removes all elements from the list.'),
    method('contains', [{ name: 'element', type: 'T' }], 'Bool', 'Checks whether the list contains the given element.'),
    method('indexOf', [{ name: 'element', type: 'T' }], 'Int', 'Returns the index of the first occurrence.'),
    method('lastIndexOf', [{ name: 'element', type: 'T' }], 'Int', 'Returns the index of the last occurrence.'),
    method('forEach', [{ name: 'action', type: '(T) -> Unit' }], undefined, 'Executes the given action on each element.'),
    method('map', [{ name: 'transform', type: '(T) -> T' }], 'List<T>', 'Returns a new list with each element transformed.'),
    method('filter', [{ name: 'predicate', type: '(T) -> Bool' }], 'List<T>', 'Returns a new list with elements matching the predicate.'),
    method('any', [{ name: 'predicate', type: '(T) -> Bool' }], 'Bool', 'Returns true if at least one element satisfies the predicate.'),
    method('all', [{ name: 'predicate', type: '(T) -> Bool' }], 'Bool', 'Returns true if all elements satisfy the predicate.'),
    method('none', [{ name: 'predicate', type: '(T) -> Bool' }], 'Bool', 'Returns true if no elements satisfy the predicate.'),
    method('count', [{ name: 'predicate', type: '(T) -> Bool' }], 'Int', 'Counts elements that satisfy the predicate.'),
    method('subList', [{ name: 'from', type: 'Int' }, { name: 'to', type: 'Int' }], 'List<T>', 'Returns a sub-range of the list.'),
    method('toArray', [], '[T]', 'Copies all elements into a raw array.'),
    method('toString', [], 'String', 'Returns a string representation.'),
];

const listPack = sym('List', 'pack', {
    genericParams: ['T'],
    members: [
        field('data', '[T]*', 'var', 'confine'),
        field('size', 'Int', 'var', 'confine'),
        field('capacity', 'Int', 'var', 'confine'),
    ],
    documentation: 'A generic, dynamically-sized, ordered collection of elements.',
});

const listImpl = sym('impl List', 'impl', { implTarget: 'List', members: listMethods });

const mapMethods: AzoraSymbol[] = [
    prop('length', 'Int', 'The number of key-value pairs.'),
    prop('isEmpty', 'Bool', 'Whether the map contains no entries.'),
    prop('isNotEmpty', 'Bool', 'Whether the map contains at least one entry.'),
    method('put', [{ name: 'key', type: 'K' }, { name: 'value', type: 'V' }], undefined, 'Associates the given key with the given value.'),
    method('get', [{ name: 'key', type: 'K' }], 'V', 'Returns the value associated with the given key.'),
    method('getOrDefault', [{ name: 'key', type: 'K' }, { name: 'default', type: 'V' }], 'V', 'Returns the value or a default.'),
    method('remove', [{ name: 'key', type: 'K' }], 'V', 'Removes the entry with the given key.'),
    method('containsKey', [{ name: 'key', type: 'K' }], 'Bool', 'Checks whether the map contains the given key.'),
    method('containsValue', [{ name: 'value', type: 'V' }], 'Bool', 'Checks whether the map contains the given value.'),
    method('clear', [], undefined, 'Removes all entries.'),
    method('forEach', [{ name: 'action', type: '(K, V) -> Unit' }], undefined, 'Executes the given action on each key-value pair.'),
    method('keys', [], '[K]', 'Returns an array of all keys.'),
    method('values', [], '[V]', 'Returns an array of all values.'),
    method('toString', [], 'String', 'Returns a string representation.'),
];

const mapPack = sym('Map', 'pack', {
    genericParams: ['K', 'V'],
    members: [],
    documentation: 'A generic key-value dictionary.',
});

const mapImpl = sym('impl Map', 'impl', { implTarget: 'Map', members: mapMethods });

const setMethods: AzoraSymbol[] = [
    prop('length', 'Int', 'The number of elements.'),
    prop('isEmpty', 'Bool', 'Whether the set contains no elements.'),
    prop('isNotEmpty', 'Bool', 'Whether the set contains at least one element.'),
    method('add', [{ name: 'element', type: 'T' }], 'Bool', 'Adds an element to the set.'),
    method('remove', [{ name: 'element', type: 'T' }], 'Bool', 'Removes an element from the set.'),
    method('contains', [{ name: 'element', type: 'T' }], 'Bool', 'Checks whether the set contains the given element.'),
    method('clear', [], undefined, 'Removes all elements.'),
    method('union', [{ name: 'other', type: 'Set<T>' }], 'Set<T>', 'Returns a new set with all elements from both sets.'),
    method('intersect', [{ name: 'other', type: 'Set<T>' }], 'Set<T>', 'Returns elements present in both sets.'),
    method('difference', [{ name: 'other', type: 'Set<T>' }], 'Set<T>', 'Returns elements in this set but not in the other.'),
    method('forEach', [{ name: 'action', type: '(T) -> Unit' }], undefined, 'Executes the given action on each element.'),
    method('filter', [{ name: 'predicate', type: '(T) -> Bool' }], 'Set<T>', 'Returns elements matching the predicate.'),
    method('any', [{ name: 'predicate', type: '(T) -> Bool' }], 'Bool', 'Returns true if any element matches.'),
    method('all', [{ name: 'predicate', type: '(T) -> Bool' }], 'Bool', 'Returns true if all elements match.'),
    method('toArray', [], '[T]', 'Copies all elements into a raw array.'),
    method('toString', [], 'String', 'Returns a string representation.'),
];

const setPack = sym('Set', 'pack', {
    genericParams: ['T'],
    members: [],
    documentation: 'A generic collection that stores unique elements.',
});

const setImpl = sym('impl Set', 'impl', { implTarget: 'Set', members: setMethods });

// ──────────────────────────────────────────────────
//  GFX Module (std.gfx)
// ──────────────────────────────────────────────────

const gfxColorPack = sym('GfxColor', 'pack', {
    members: [
        field('r', 'Real'), field('g', 'Real'), field('b', 'Real'), field('a', 'Real'),
    ],
    documentation: 'An RGBA color with components in [0.0, 1.0].',
});

const gfxColorImpl = sym('impl GfxColor', 'impl', {
    implTarget: 'GfxColor',
    members: [method('toHex', [], 'Int', 'Converts the color to a packed hex integer.')],
});

const gfxRectPack = sym('GfxRect', 'pack', {
    members: [field('x', 'Real'), field('y', 'Real'), field('width', 'Real'), field('height', 'Real')],
    documentation: 'A 2D axis-aligned rectangle.',
});

const gfxVertexPack = sym('GfxVertex', 'pack', {
    members: [
        field('x', 'Real'), field('y', 'Real'), field('u', 'Real'), field('v', 'Real'),
        field('r', 'Real'), field('g', 'Real'), field('b', 'Real'), field('a', 'Real'),
    ],
    documentation: 'A 2D vertex with position and texture coordinates.',
});

const gfxShaderPack = sym('GfxShader', 'pack', {
    members: [field('programId', 'Int'), field('vertexId', 'Int'), field('fragmentId', 'Int')],
    documentation: 'A compiled shader program handle.',
});

const gfxTexturePack = sym('GfxTexture', 'pack', {
    members: [field('textureId', 'Int'), field('width', 'Int'), field('height', 'Int')],
    documentation: 'A texture handle.',
});

const gfxRendererPack = sym('GfxRenderer', 'pack', {
    members: [
        field('shader', 'GfxShader'), field('vao', 'Int'), field('vbo', 'Int'),
        field('screenWidth', 'Int'), field('screenHeight', 'Int'), field('initialized', 'Bool'),
    ],
    documentation: 'Renderer state for 2D batch rendering.',
});

const gfxError = sym('GfxError', 'fail', {
    members: [
        variant('ShaderCompileError'), variant('ProgramLinkError'), variant('TextureLoadError'),
        variant('ContextCreationFailed'), variant('FramebufferIncomplete'),
    ],
});

const colorsScope = sym('colors', 'scope', {
    members: [
        constant('BLACK', 'GfxColor'), constant('WHITE', 'GfxColor'), constant('RED', 'GfxColor'),
        constant('GREEN', 'GfxColor'), constant('BLUE', 'GfxColor'), constant('YELLOW', 'GfxColor'),
        constant('CYAN', 'GfxColor'), constant('MAGENTA', 'GfxColor'), constant('ORANGE', 'GfxColor'),
        constant('GRAY', 'GfxColor'), constant('DARK_GRAY', 'GfxColor'), constant('TRANSPARENT', 'GfxColor'),
    ],
    documentation: 'Common predefined colors.',
});

const gfxFuncs: AzoraSymbol[] = [
    sym('gfxSetViewport', 'func', { params: [{ name: 'x', type: 'Int' }, { name: 'y', type: 'Int' }, { name: 'width', type: 'Int' }, { name: 'height', type: 'Int' }], documentation: 'Sets the viewport and clears the screen.' }),
    sym('gfxClear', 'func', { params: [{ name: 'color', type: 'GfxColor' }], documentation: 'Clears the screen with the given color.' }),
    sym('gfxEnableBlend', 'func', { params: [], documentation: 'Enables alpha blending.' }),
    sym('gfxDisableBlend', 'func', { params: [], documentation: 'Disables alpha blending.' }),
    sym('gfxDrawRect', 'func', { params: [{ name: 'rect', type: 'GfxRect' }, { name: 'color', type: 'GfxColor' }, { name: 'screenWidth', type: 'Int' }, { name: 'screenHeight', type: 'Int' }], documentation: 'Draws a filled colored rectangle.' }),
];

// ──────────────────────────────────────────────────
//  OS Module (std.os)
// ──────────────────────────────────────────────────

const osWindowPack = sym('OsWindow', 'pack', {
    members: [
        field('handle', 'Int'), field('width', 'Int'), field('height', 'Int'),
        field('title', 'String'), field('isOpen', 'Bool'),
    ],
    documentation: 'Represents an OS window with an OpenGL ES context.',
});

const osWindowImpl = sym('impl OsWindow', 'impl', {
    implTarget: 'OsWindow',
    members: [prop('shouldClose', 'Bool', 'Whether the window should close.')],
});

const keyStatePack = sym('KeyState', 'pack', {
    members: [
        field('up', 'Bool'), field('down', 'Bool'), field('left', 'Bool'), field('right', 'Bool'),
        field('space', 'Bool'), field('escape', 'Bool'), field('enter', 'Bool'),
        field('p', 'Bool'), field('r', 'Bool'),
    ],
    documentation: 'Snapshot of keyboard input state.',
});

const osClockPack = sym('OsClock', 'pack', {
    members: [
        field('startTime', 'Real'), field('lastFrame', 'Real'),
        field('deltaTime', 'Real'), field('frameCount', 'Int'),
    ],
    documentation: 'High-resolution timing state.',
});

const osClockImpl = sym('impl OsClock', 'impl', {
    implTarget: 'OsClock',
    members: [
        method('tick', [], undefined, 'Updates the clock state.'),
        prop('elapsed', 'Real', 'Total elapsed time.'),
        prop('fps', 'Int', 'Current frames per second.'),
    ],
});

const osError = sym('OsError', 'fail', {
    members: [
        variant('InitFailed'), variant('WindowCreateFailed'), variant('FileNotFound'),
        variant('PermissionDenied'), variant('InvalidHandle'), variant('Timeout'),
    ],
});

const keyScope = sym('key', 'scope', {
    members: [
        constant('SPACE', 'Int'), constant('ESCAPE', 'Int'), constant('ENTER', 'Int'),
        constant('RIGHT', 'Int'), constant('LEFT', 'Int'), constant('DOWN', 'Int'), constant('UP', 'Int'),
        constant('A', 'Int'), constant('D', 'Int'), constant('S', 'Int'), constant('W', 'Int'),
        constant('P', 'Int'), constant('R', 'Int'), constant('Q', 'Int'),
    ],
    documentation: 'Key constants.',
});

const osFuncs: AzoraSymbol[] = [
    sym('osCreateWindow', 'func', { params: [{ name: 'width', type: 'Int' }, { name: 'height', type: 'Int' }, { name: 'title', type: 'String' }], returnType: 'OsWindow', documentation: 'Creates an OS window with an OpenGL ES 3.0 context.' }),
    sym('osDestroyWindow', 'func', { params: [{ name: 'window', type: 'OsWindow' }], documentation: 'Destroys an OS window.' }),
    sym('osPollEvents', 'func', { params: [{ name: 'window', type: 'OsWindow' }], returnType: 'OsWindow', documentation: 'Polls OS events and updates the window state.' }),
    sym('osSwapBuffers', 'func', { params: [{ name: 'window', type: 'OsWindow' }], documentation: 'Swaps the front and back buffers.' }),
    sym('osGetKeyState', 'func', { params: [{ name: 'window', type: 'OsWindow' }], returnType: 'KeyState', documentation: 'Reads the current keyboard state.' }),
    sym('osGetTime', 'func', { params: [], returnType: 'Real', documentation: 'Returns the current time in seconds.' }),
];

// ──────────────────────────────────────────────────
//  GL Constants scope
// ──────────────────────────────────────────────────

const glScope = sym('gl', 'scope', {
    members: [
        constant('COLOR_BUFFER_BIT', 'Int'), constant('DEPTH_BUFFER_BIT', 'Int'), constant('STENCIL_BUFFER_BIT', 'Int'),
        constant('POINTS', 'Int'), constant('LINES', 'Int'), constant('LINE_LOOP', 'Int'),
        constant('LINE_STRIP', 'Int'), constant('TRIANGLES', 'Int'), constant('TRIANGLE_STRIP', 'Int'),
        constant('TRIANGLE_FAN', 'Int'), constant('VERTEX_SHADER', 'Int'), constant('FRAGMENT_SHADER', 'Int'),
        constant('COMPILE_STATUS', 'Int'), constant('LINK_STATUS', 'Int'),
        constant('ARRAY_BUFFER', 'Int'), constant('ELEMENT_ARRAY_BUFFER', 'Int'),
        constant('STATIC_DRAW', 'Int'), constant('DYNAMIC_DRAW', 'Int'), constant('STREAM_DRAW', 'Int'),
        constant('FLOAT', 'Int'), constant('INT', 'Int'), constant('UNSIGNED_INT', 'Int'),
        constant('TEXTURE_2D', 'Int'), constant('RGBA', 'Int'), constant('RGB', 'Int'),
        constant('BLEND', 'Int'), constant('SRC_ALPHA', 'Int'), constant('ONE_MINUS_SRC_ALPHA', 'Int'),
        constant('DEPTH_TEST', 'Int'), constant('FRAMEBUFFER', 'Int'),
        constant('TEXTURE0', 'Int'), constant('TEXTURE1', 'Int'), constant('TEXTURE2', 'Int'),
        constant('TRUE', 'Int'), constant('FALSE', 'Int'),
    ],
    documentation: 'OpenGL ES 3.0 constants.',
});

const shaderSrcScope = sym('shaderSrc', 'scope', {
    members: [
        constant('VERT_2D', 'String', 'Default vertex shader for 2D colored quads.'),
        constant('FRAG_2D', 'String', 'Default fragment shader for 2D colored quads.'),
    ],
});

// ──────────────────────────────────────────────────
//  Phase Enum (for ECS)
// ──────────────────────────────────────────────────

const phaseEnum = sym('Phase', 'enum', {
    members: [
        variant('Startup'), variant('First'), variant('PreUpdate'),
        variant('OnUpdate'), variant('PostUpdate'), variant('Last'), variant('FixedUpdate'),
    ],
    documentation: 'Execution phases for the ECS system scheduler.',
});

// ──────────────────────────────────────────────────
//  Public export
// ──────────────────────────────────────────────────

/** Returns hardcoded standard library symbols used as a fallback when the Azora SDK is not available on disk. */
export function getStdlibFallbackSymbols(): AzoraSymbol[] {
    return [
        // UI
        modifierPack, modifierImpl,
        ...uiViews,
        // Math
        mathScope, ...mathFuncs,
        // IO
        fmtScope, ...ioFuncs,
        // String
        stringError, ...stringFuncs,
        // Char
        ...charFuncs,
        // Functional
        ...functionalFuncs,
        // Containers
        listPack, listImpl,
        mapPack, mapImpl,
        setPack, setImpl,
        // GFX
        gfxColorPack, gfxColorImpl, gfxRectPack, gfxVertexPack,
        gfxShaderPack, gfxTexturePack, gfxRendererPack,
        gfxError, colorsScope, glScope, shaderSrcScope,
        ...gfxFuncs,
        // OS
        osWindowPack, osWindowImpl, keyStatePack, osClockPack, osClockImpl,
        osError, keyScope,
        ...osFuncs,
        // ECS
        phaseEnum,
    ];
}
