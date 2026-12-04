import { describe, expect, it } from 'vitest';
import vectors from './vectors/one-way-backlinks.json';
import { appendLinkLine, inFolder, linkBackSuffix, nameAndFolder, parseFolders, splitBacklinks } from '../src/links';

const fns: Record<string, (...args: never[]) => unknown> = { splitBacklinks, appendLinkLine, linkBackSuffix, parseFolders, inFolder, nameAndFolder };

describe('golden vectors (packages/spec/vectors/one-way-backlinks.json)', () => {
	it('covers acceptance cases 1 to 8', () => {
		for (const n of ['1', '2', '3', '4', '5', '6', '7', '8']) expect(vectors.cases.some((c) => c.name.startsWith(`${n} `))).toBe(true);
		expect(vectors.cases.length).toBeGreaterThanOrEqual(20);
	});
	for (const c of vectors.cases) {
		it(c.name, () => {
			const fn = fns[c.fn];
			expect(fn).toBeTypeOf('function');
			expect(fn!(...(c.args as never[]))).toEqual(c.expected);
		});
	}
});

describe('defensive edge cases', () => {
	it('handles null, undefined, and non-string inputs in nameAndFolder, inFolder, parseFolders, linkBackSuffix, and appendLinkLine', () => {
		expect(nameAndFolder(null as unknown as string)).toEqual({ name: '', folder: '' });
		expect(nameAndFolder(undefined as unknown as string)).toEqual({ name: '', folder: '' });
		expect(inFolder(null as unknown as string, 'Daily')).toBe(false);
		expect(inFolder('Daily/a.md', null as unknown as string)).toBe(false);
		expect(parseFolders(null as unknown as string)).toEqual([]);
		expect(parseFolders(undefined as unknown as string)).toEqual([]);
		expect(linkBackSuffix(null as unknown as string, '[[A]]')).toBe('- [[A]]\n');
		expect(linkBackSuffix('Hello', null as unknown as string)).toBe('');
		expect(appendLinkLine(null as unknown as string, '[[A]]')).toBe('- [[A]]\n');
		expect(appendLinkLine('Hello', '')).toBe('Hello');
	});

	it('normalizes Windows backslashes, UTF-8 BOM, CRLF, and standalone CR line endings', () => {
		expect(nameAndFolder('Daily\\2026\\Note.MD')).toEqual({ name: 'Note', folder: 'Daily/2026' });
		expect(inFolder('Daily\\2026\\Note.md', '\\Daily\\2026\\')).toBe(true);
		expect(inFolder('Daily notes\\Note.md', 'Daily')).toBe(false);
		expect(parseFolders('\uFEFFDaily\\2026\\\r\nArchive\r/Daily/2026/')).toEqual(['Daily/2026', 'Archive']);
		expect(linkBackSuffix('Line 1\r\nLine 2', '[[A]]')).toBe('\r\n- [[A]]\r\n');
		expect(linkBackSuffix('Line 1\r\n', '[[A]]')).toBe('- [[A]]\r\n');
		expect(linkBackSuffix('\uFEFF', '[[A]]')).toBe('- [[A]]\n');
	});

	it('guards splitBacklinks against null resolvedLinks, null hiddenFolders, NaN, and Infinity counts', () => {
		expect(splitBacklinks(null as unknown as Record<string, Record<string, number>>, 'a.md')).toEqual({ oneWay: [], paired: [] });
		const resolved = {
			'a.md': { 'b.md': Number.NaN, 'c.md': Number.POSITIVE_INFINITY },
			'b.md': { 'a.md': 1 },
			'c.md': { 'a.md': Number.NaN },
			'd.md': { 'a.md': Number.POSITIVE_INFINITY },
		};
		const result = splitBacklinks(resolved, 'a.md', null as unknown as string[]);
		expect(result.oneWay.map((r) => r.path)).toEqual(['b.md']);
		expect(result.paired).toEqual([]);
	});
});
