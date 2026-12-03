// Product screenshots in the generated pages. The pictures are real screens from the Platform's screenshot capture,
// delivered as PNG files into static/img/shots/ and named after Help keys ("page:activity" -> page-activity.png,
// "studio:agents-public" -> studio-agents-public.png), plus a few named views (console-overview.png, agents.png,
// studio.png, templates-store.png, runs.png, documents.png). shots.json places named views in the guide chapters and
// gives product pages a stand-in view when they have no picture of their own. A file that is not there is skipped:
// no page ever points at a missing picture.
import { existsSync, openSync, readSync, closeSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const SHOTS_URL = '/img/shots';

/** Width and height of a PNG file, or null when the file is missing or not a PNG. */
export function pngSize(file) {
  if (!existsSync(file)) return null;
  const buf = Buffer.alloc(24);
  const fd = openSync(file, 'r');
  try { if (readSync(fd, buf, 0, 24, 0) < 24) return null; } finally { closeSync(fd); }
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (!sig.every((b, i) => buf[i] === b) || buf.toString('latin1', 12, 16) !== 'IHDR') return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

/** The picture's file name for a Help key: "page:activity" -> "page-activity". */
export const shotNameForKey = (key) => key.replace(':', '-');

/** A shot by name (no extension) in the shots folder: { name, src, width, height }, or null. */
export function findShot(shotsDir, name) {
  if (!name || !/^[A-Za-z0-9._-]+$/.test(name)) return null;
  const size = pngSize(join(shotsDir, `${name}.png`));
  return size ? { name, src: `${SHOTS_URL}/${name}.png`, ...size } : null;
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** One line of HTML (an HTML block in CommonMark): the framed picture with its caption. */
export function shotHtml(shot, { alt, caption }) {
  return `<figure class="shot"><div class="bar" aria-hidden="true"><i></i><i></i><i></i></div>`
    + `<img src="${esc(shot.src)}" alt="${esc(alt)}" width="${shot.width}" height="${shot.height}" loading="lazy" decoding="async"/>`
    + `${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`;
}

/** shots.json: { pages: { "<help key>": "<shot name>" }, chapters: [{ file, after, shot, caption, alt }] }. */
export function readShotMap(file) {
  if (!file || !existsSync(file)) return { pages: {}, chapters: [] };
  const m = JSON.parse(readFileSync(file, 'utf8'));
  return { pages: m.pages ?? {}, chapters: Array.isArray(m.chapters) ? m.chapters : [] };
}

/** A heading's words without Markdown marks and without its number ("5.1 Create an agent" -> "create an agent"). */
export const headingWords = (t) => String(t).replace(/[`*_~]/g, '').replace(/^\s*\d+[a-z]?(\.\d+)*\.?\s+/i, '').trim().toLowerCase();

/**
 * Puts `html` after the first paragraph under the heading whose words are `heading` (or straight after the heading when
 * a list, table, code block or another heading follows it). Headings inside code blocks do not count.
 * Returns the new text, or null when there is no such heading.
 */
export function insertAfterHeading(md, heading, html) {
  const lines = md.split('\n');
  const want = headingWords(heading);
  let fence = null;
  for (let i = 0; i < lines.length; i++) {
    const f = lines[i].match(/^\s*(```+|~~~+)/);
    if (f) { if (!fence) fence = f[1][0]; else if (f[1][0] === fence) fence = null; continue; }
    if (fence) continue;
    const h = lines[i].match(/^#{1,6}\s+(.+?)\s*#*\s*$/);
    if (!h || headingWords(h[1]) !== want) continue;
    let j = i + 1;
    while (j < lines.length && lines[j].trim() === '') j++;
    const plain = j < lines.length && !/^\s*([-*+>|#<]|```|~~~|\d+[.)]\s)/.test(lines[j]);
    let at = i + 1;
    if (plain) { while (j < lines.length && lines[j].trim() !== '') j++; at = j; }
    lines.splice(at, 0, ...(lines[at]?.trim() === '' ? ['', html] : ['', html, '']));
    return lines.join('\n');
  }
  return null;
}
