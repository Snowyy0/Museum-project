import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDLangVmFromBytes, type DLangVmClient } from '../apps/web/src/dlang/wasmBridge';
import {
    DLANG_CHALLENGES,
    DLANG_SANDBOX_PRESETS,
    verifyChallenge
} from '../apps/web/src/data/dlangChallenges';
import { DGUIDE_LESSONS } from '../apps/web/src/data/dlangGuide';

describe('D-in-D WebAssembly interpreter (dlang-vm.wasm)', () => {
    let vm: DLangVmClient;

    beforeAll(async () => {
        const wasmPath = resolve(process.cwd(), 'apps/web/public/dlang-vm.wasm');
        const bytes = readFileSync(wasmPath);
        vm = await createDLangVmFromBytes(bytes);
    });

    it('reports the D/WASM engine version', () => {
        expect(vm.engineVersion).toBe('v1.0.0');
    });

    it('validates all 6 D-Lang challenge reference solutions', () => {
        for (const challenge of DLANG_CHALLENGES)
        {
            const res = vm.run(challenge.solution);
            expect(res.ok, `${challenge.id}: ${res.error ?? ''}`).toBe(true);
            const check = verifyChallenge(challenge, challenge.solution, res);
            expect(check.passed, `${challenge.id}: ${check.message}`).toBe(true);
        }
    });

    it('rejects unmodified starter templates until solved', () => {
        for (const challenge of DLANG_CHALLENGES)
        {
            const res = vm.run(challenge.starterCode);
            const check = verifyChallenge(challenge, challenge.starterCode, res);
            expect(check.passed, `${challenge.id} starter should not pass`).toBe(false);
        }
    });

    it('runs every sandbox preset cleanly', () => {
        for (const preset of DLANG_SANDBOX_PRESETS)
        {
            const res = vm.run(preset.code);
            expect(res.ok, `${preset.id}: ${res.error ?? ''}`).toBe(true);
            expect(res.stdout.trim().length).toBeGreaterThan(0);
        }
    });

    it('runs all 5 D-Guide onboarding examples cleanly', () => {
        expect(DGUIDE_LESSONS.length).toBe(5);
        for (const lesson of DGUIDE_LESSONS)
        {
            const res = vm.run(lesson.exampleCode);
            expect(res.ok, `${lesson.id}: ${res.error ?? ''}`).toBe(true);
            expect(res.stdout.trim().length).toBeGreaterThan(0);
        }
    });

    it('supports D-specific syntax: ~, ~=, slices with $, to!string, and UFCS', () => {
        const code = `
            import std.stdio;

            int triple(int x) { return x * 3; }

            void main()
            {
                int[] nums = [1, 2, 3];
                nums ~= 4;
                writeln(nums[1 .. $]);
                writeln("val=" ~ to!string(4.triple()));
            }
        `;
        const res = vm.run(code);
        expect(res.ok, res.error ?? '').toBe(true);
        expect(res.stdout.trim()).toBe('[2, 3, 4]\nval=12');
    });

    it('guards against infinite loops and reports line-numbered syntax errors', () => {
        const loopRes = vm.run('void main() { while (true) {} }');
        expect(loopRes.ok).toBe(false);
        expect(loopRes.error).toContain('boucle infinie');

        const syntaxRes = vm.run('void main()\n{\n    int x = 1\n    writeln(x);\n}');
        expect(syntaxRes.ok).toBe(false);
        expect(syntaxRes.errorLine).toBe(4);
    });
});
