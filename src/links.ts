// Pure logic of the pane. No Obsidian imports, so the golden vectors and the unit tests run it as is.
// resolvedLinks has the shape of MetadataCache.resolvedLinks: source path -> target path -> link count.
// Obsidian puts links, embeds, links in properties, alias, heading and block links in it, each resolved to a file.

export type ResolvedLinks = Record<string, Record<string, number> | undefined>;

export type ListMode = 'one-way' | 'paired';

export interface BacklinkRow {
	/** Vault path of the note that links to the current note. */
	path: string;
	/** File name without the .md extension. Other files keep their extension. */
	name: string;
	/** Parent folder path, or '' for the vault root. */
	folder: string;
	/** Number of links from this note to the current note. */
	count: number;
}

export interface BacklinkSplit {
	/** Notes that link to the current note, and the current note does not link to them. */
	oneWay: BacklinkRow[];
	/** Notes that link to the current note, and the current note links to them too. */
	paired: BacklinkRow[];
}

/** The name and folder of a vault path. */
export function nameAndFolder(path: string): { name: string; folder: string } {
	if (typeof path !== 'string' || !path) return { name: '', folder: '' };
	const normalized = path.replace(/\\/g, '/');
	const slash = normalized.lastIndexOf('/');
	const base = slash < 0 ? normalized : normalized.slice(slash + 1);
	const folder = slash < 0 ? '' : normalized.slice(0, slash);
	const name = base.toLowerCase().endsWith('.md') ? base.slice(0, -3) : base;
	return { name, folder };
}

/** True when path is in folder or in one of its subfolders. "Daily" does not hold "Daily notes/a.md". */
export function inFolder(path: string, folder: string): boolean {
	if (typeof path !== 'string' || typeof folder !== 'string') return false;
	const p = path.replace(/\\/g, '/').replace(/^\/+/, '');
	const f = folder.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
	if (!p || !f) return false;
	return p.startsWith(f + '/');
}

/** One folder for each non-empty line. Leading and trailing slashes and spaces go. Duplicates go. */
export function parseFolders(text: string): string[] {
	if (typeof text !== 'string' || !text) return [];
	const out: string[] = [];
	for (const line of text.replace(/^\uFEFF/, '').split(/\r\n?|\n/)) {
		const f = line.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '').trim();
		if (f && !out.includes(f)) out.push(f);
	}
	return out;
}

function byName(a: BacklinkRow, b: BacklinkRow): number {
	const an = a.name.toLowerCase();
	const bn = b.name.toLowerCase();
	if (an !== bn) return an < bn ? -1 : 1;
	if (a.path !== b.path) return a.path < b.path ? -1 : 1;
	return 0;
}

/**
 * Splits the backlinks of current into one-way and paired rows, in one pass over the sources.
 * A self link is not a backlink. Sources in a hidden folder do not show. Unresolved links are not in resolvedLinks.
 */
export function splitBacklinks(resolved: ResolvedLinks, current: string | null, hiddenFolders: readonly string[] = []): BacklinkSplit {
	const oneWay: BacklinkRow[] = [];
	const paired: BacklinkRow[] = [];
	if (!resolved || typeof resolved !== 'object' || typeof current !== 'string' || !current) return { oneWay, paired };
	const hidden: readonly string[] = Array.isArray(hiddenFolders) ? hiddenFolders : [];
	const outgoing = resolved[current] && typeof resolved[current] === 'object' ? resolved[current] : {};
	for (const source in resolved) {
		if (!Object.prototype.hasOwnProperty.call(resolved, source)) continue;
		if (source === current) continue;
		const targets = resolved[source];
		const count = targets && typeof targets === 'object' ? targets[current] : undefined;
		if (typeof count !== 'number' || !Number.isFinite(count) || !(count > 0)) continue;
		if (hidden.length && hidden.some((f) => inFolder(source, f))) continue;
		const row: BacklinkRow = { path: source, ...nameAndFolder(source), count };
		const outCount = outgoing[source];
		if (typeof outCount === 'number' && Number.isFinite(outCount) && outCount > 0) paired.push(row);
		else oneWay.push(row);
	}
	oneWay.sort(byName);
	paired.sort(byName);
	return { oneWay, paired };
}

/** The text to add at the end of a note for a link back: one list item on its own line. */
export function linkBackSuffix(text: string, link: string): string {
	const safeLink = typeof link === 'string' ? link : '';
	if (!safeLink) return '';
	const safeText = typeof text === 'string' ? text : '';
	const eol = safeText.includes('\r\n') ? '\r\n' : '\n';
	const body = safeText.replace(/^\uFEFF/, '');
	const lead = body === '' || safeText.endsWith('\n') || safeText.endsWith('\r') ? '' : eol;
	return `${lead}- ${safeLink}${eol}`;
}

/** The note text after a link back. */
export function appendLinkLine(text: string, link: string): string {
	const safeText = typeof text === 'string' ? text : '';
	return safeText + linkBackSuffix(safeText, link);
}
