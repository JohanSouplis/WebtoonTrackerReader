import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import * as ts from 'typescript';

describe('duplicated code', () => {
  it('should declare each function once', () => {
    const filesOf = new Map<string, string[]>();
    for (const file of sourceFiles()) {
      for (const code of functionsOf(file)) {
        filesOf.set(code, [...(filesOf.get(code) ?? []), relative(ROOT, file)]);
      }
    }

    const duplicates = [...filesOf].filter(([, files]) => files.length > 1);

    expect(duplicates).toEqual([]);
  });
});

const ROOT = join(__dirname, '..');

const sourceFiles = (): string[] =>
  readdirSync(join(ROOT, 'src'), { recursive: true, encoding: 'utf8' })
    .filter((file) => /(?<!\.(spec|fixture))\.ts$/.test(file))
    .map((file) => join(ROOT, 'src', file));

const functionsOf = (file: string): string[] => {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
  );
  return source.statements
    .filter((statement) => ts.isVariableStatement(statement))
    .flatMap(({ declarationList }) => [...declarationList.declarations])
    .filter(({ initializer }) => initializer && ts.isArrowFunction(initializer))
    .map((declaration) => declaration.getText(source));
};
