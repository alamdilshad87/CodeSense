import * as path from 'path';

/**
 * Which files belong in the index, and how import specifiers map to them.
 * No VS Code imports here, so everything is unit-testable with plain Node.
 */

const SOURCE_FILE = /\.(m|c)?[jt]sx?$/;
const EXCLUDED_DIRS = ['node_modules', 'out', 'dist', 'build', 'coverage', '.git', '.next', '.angular'];

export const SOURCE_GLOB = '**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}';
export const EXCLUDE_GLOB = `**/{${EXCLUDED_DIRS.join(',')}}/**`;

const EXTENSIONS = ['.ts', '.tsx', '.mts', '.cts', '.d.ts', '.js', '.jsx', '.mjs', '.cjs'];

/** Same rules as the globs above, for a single workspace-relative path. */
export function isIndexable(relativePath: string): boolean {
  if (path.isAbsolute(relativePath) || !SOURCE_FILE.test(relativePath)) { return false; }
  const dirs = relativePath.split(/[\\/]/).slice(0, -1);
  return !dirs.some(d => EXCLUDED_DIRS.includes(d));
}

/** Find the indexed file a relative import points at, or undefined. */
export function resolveImport(
  fromFile: string, specifier: string, has: (file: string) => boolean,
): string | undefined {
  const base = path.resolve(path.dirname(fromFile), specifier);
  // ESM-style TS projects write './foo.js' for a './foo.ts' source.
  const stripped = base.replace(/\.(m|c)?jsx?$/, '');
  const candidates = [
    base,
    ...EXTENSIONS.map(ext => base + ext),
    ...(stripped === base ? [] : EXTENSIONS.map(ext => stripped + ext)),
    // path.join, not '/': index keys use the platform's separator.
    ...EXTENSIONS.map(ext => path.join(base, `index${ext}`)),
  ];
  return candidates.find(has);
}
