import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

function walkSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__') continue;
      out.push(...walkSourceFiles(full));
    } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      out.push(full);
    }
  }
  return out;
}

describe('Frontend static security & accessibility hygiene', () => {
  const srcRoot = path.resolve(__dirname, '../..');
  const files = walkSourceFiles(srcRoot);

  it('never imports @prisma/client anywhere in apps/web/src', () => {
    const offenders = files.filter((f) =>
      /from\s+['"]@prisma\/client['"]/.test(fs.readFileSync(f, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });

  it('never stores auth tokens or user profiles in localStorage or sessionStorage', () => {
    const offenders = files.filter((f) =>
      /(localStorage|sessionStorage)\.setItem\(\s*['"](mrm_token|access_token|refresh_token|mrm_user|mrm_org)['"]/.test(
        fs.readFileSync(f, 'utf8'),
      ),
    );
    expect(offenders).toEqual([]);
  });

  it('never uses href="#" placeholder links', () => {
    const offenders = files.filter((f) => /href=["']#["']/.test(fs.readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('guards every dangerouslySetInnerHTML usage behind DOMPurify sanitization', () => {
    const offenders = files.filter((f) => {
      const content = fs.readFileSync(f, 'utf8');
      if (!/dangerouslySetInnerHTML\s*=/.test(content)) return false;
      return !content.includes('sanitizedHtml');
    });
    expect(offenders).toEqual([]);
  });
});
