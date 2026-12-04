import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../..');
const srcDir = join(here, 'src', 'dlangvm');
const outFile = join(repoRoot, 'apps', 'web', 'public', 'dlang-vm.wasm');

function findLdc2() {
    if (process.env.LDC2 && existsSync(process.env.LDC2)) {
        return process.env.LDC2;
    }
    const toolsDir = join(repoRoot, '.tools');
    if (existsSync(toolsDir)) {
        const entries = readdirSync(toolsDir).filter((name) => name.startsWith('ldc2-'));
        for (const entry of entries) {
            const candidate = join(toolsDir, entry, 'bin', process.platform === 'win32' ? 'ldc2.exe' : 'ldc2');
            if (existsSync(candidate)) return candidate;
        }
    }
    return process.platform === 'win32' ? 'ldc2.exe' : 'ldc2';
}

const ldc2 = findLdc2();
mkdirSync(dirname(outFile), { recursive: true });

const sources = [
    join(srcDir, 'containers.d'),
    join(srcDir, 'lexer.d'),
    join(srcDir, 'ast.d'),
    join(srcDir, 'parser.d'),
    join(srcDir, 'interpreter.d'),
    join(srcDir, 'wasm_api.d')
];

const objDir = join(here, 'build');
mkdirSync(objDir, { recursive: true });

const args = [
    '-mtriple=wasm32-unknown-unknown-wasm',
    '-betterC',
    '-O2',
    '-release',
    '-checkaction=halt',
    '-fvisibility=hidden',
    `-od=${objDir}`,
    `-I${join(here, 'src')}`,
    '-L--no-entry',
    '-L--export-dynamic',
    '-L--strip-all',
    `-of=${outFile}`,
    ...sources
];

console.log(`Compiling D-in-D interpreter to WebAssembly with ${ldc2}...`);
execFileSync(ldc2, args, { stdio: 'inherit' });

const bytes = statSync(outFile).size;
console.log(`Built ${outFile} (${(bytes / 1024).toFixed(1)} kB)`);
