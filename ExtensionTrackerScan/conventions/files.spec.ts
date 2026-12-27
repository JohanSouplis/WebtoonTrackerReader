import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

const ROOT = join(__dirname, '..');

const CODE = readdirSync(join(ROOT, 'src'), {
  recursive: true,
  withFileTypes: true,
})
  .filter((entry) => entry.isFile())
  .map(({ parentPath, name }) => join(parentPath, name).slice(ROOT.length + 1))
  .filter((path) => !/^src\/(assets|fonts)\//.test(path));

const DATA_OR_TEST = /\.(json|spec\.ts|fixture\.ts)$/;

const ROLES: readonly {
  readonly folder: RegExp;
  readonly file: RegExp;
}[] = [
  { folder: /^src\/app\/core\/[^/]+\/use-cases\//, file: /\.use-case\.ts$/ },
  { folder: /\/ports\//, file: /\.port\.ts$/ },
  {
    folder: /^src\/app\/angular\/.+\/service\//,
    file: /\.(vm|rules|port)\.ts$/,
  },
  { folder: /^src\/app\/angular\/.+\/gateways\//, file: /\.gateway\.ts$/ },
  {
    folder: /^src\/app\/angular\/.+\/ui\/organisms\//,
    file: /\.(component\.(ts|html|css)|types\.ts)$/,
  },
  {
    folder: /^src\/app\/angular\/.+\/ui\/pages\//,
    file: /\.(page\.(ts|html|css)|store\.ts|types\.ts)$/,
  },
  {
    folder: /^src\/app\/angular\/design-system\/(atoms|molecules)\//,
    file: /\.(component\.(ts|html|css)|types\.ts)$/,
  },
];

const CORE_FILE =
  /^src\/app\/core\/(container\.ts|shared-kernel\/[^/]+|[^/]+\/(domain|ports|use-cases|gateways|gateways\/in-memory)\/[^/]+)$/;

const COMPONENT =
  /^src\/app\/angular\/.+\/(atoms|molecules|organisms|templates|pages)\//;

describe('File conventions', () => {
  it('should name every file and folder in kebab-case', () => {
    expect(
      CODE.filter((path) => !/^[a-z\d]+([-./][a-z\d]+)*$/.test(path)),
    ).toEqual([]);
  });

  it('should tell the role of a file by the suffix its folder asks for', () => {
    expect(
      CODE.filter((path) => !DATA_OR_TEST.test(path)).filter((path) =>
        ROLES.some(({ folder, file }) => folder.test(path) && !file.test(path)),
      ),
    ).toEqual([]);
  });

  it('should not name a file after a role that does not exist', () => {
    expect(
      CODE.filter((path) =>
        /\.(service|interface|testhelper|facade|module)\.ts$/.test(path),
      ),
    ).toEqual([]);
  });

  it('should keep every core file in a layer of its context', () => {
    expect(
      CODE.filter((path) => path.startsWith('src/app/core/')).filter(
        (path) => !CORE_FILE.test(path),
      ),
    ).toEqual([]);
  });

  it('should keep a component alone in the folder that bears its name', () => {
    expect(
      CODE.filter((path) => COMPONENT.test(path)).filter(
        (path) => basename(path).split('.')[0] !== basename(dirname(path)),
      ),
    ).toEqual([]);
  });

  it('should have a spec beside every use-case, component and page', () => {
    expect(
      CODE.filter((path) => /\.(use-case|component|page)\.ts$/.test(path))
        .map((path) => path.replace(/\.ts$/, '.spec.ts'))
        .filter((spec) => !existsSync(join(ROOT, spec))),
    ).toEqual([]);
  });

  it('should have no comment in the styles', () => {
    expect(
      CODE.filter((path) => /\.s?css$/.test(path)).filter((path) =>
        /\/\*|^\s*\/\//m.test(textOf(path)),
      ),
    ).toEqual([]);
  });
});

const textOf = (path: string): string => readFileSync(join(ROOT, path), 'utf8');
