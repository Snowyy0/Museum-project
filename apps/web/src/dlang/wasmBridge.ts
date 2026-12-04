/**
 * TypeScript bridge to the D-in-D WebAssembly interpreter (`packages/dlang-vm`).
 * Loads the single-origin `/dlang-vm.wasm` binary compiled by LDC2 (-betterC).
 */

interface DLangWasmExports {
    memory: WebAssembly.Memory;
    dvm_version: () => number;
    dvm_input_ptr: () => number;
    dvm_input_cap: () => number;
    dvm_run: (sourceLen: number) => number;
    dvm_output_ptr: () => number;
    dvm_output_len: () => number;
    dvm_error_ptr: () => number;
    dvm_error_len: () => number;
    dvm_error_line: () => number;
    dvm_error_col: () => number;
    dvm_steps: () => number;
}

export interface DLangRunResult {
    ok: boolean;
    stdout: string;
    error: string | null;
    errorLine: number;
    errorCol: number;
    steps: number;
    engineVersion: string;
}

export interface DLangVmClient {
    readonly engineVersion: string;
    run: (source: string) => DLangRunResult;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8');

function formatVersion (raw: number): string
{
    const major = Math.floor(raw / 100);
    const minor = Math.floor((raw % 100) / 10);
    const patch = raw % 10;
    return `v${major}.${minor}.${patch}`;
}

function wrapInstance (instance: WebAssembly.Instance): DLangVmClient
{
    const exports = instance.exports as unknown as DLangWasmExports;
    const engineVersion = formatVersion(exports.dvm_version());

    const run = (source: string): DLangRunResult => {
        const bytes = encoder.encode(source);
        const cap = exports.dvm_input_cap();
        if (bytes.length > cap)
        {
            return {
                ok: false,
                stdout: '',
                error: `Code trop long (${bytes.length} octets, maximum ${cap}).`,
                errorLine: 1,
                errorCol: 1,
                steps: 0,
                engineVersion
            };
        }

        const mem = new Uint8Array(exports.memory.buffer);
        const inPtr = exports.dvm_input_ptr();
        mem.set(bytes, inPtr);

        const ok = exports.dvm_run(bytes.length) === 1;
        const freshMem = new Uint8Array(exports.memory.buffer);
        const outPtr = exports.dvm_output_ptr();
        const outLen = exports.dvm_output_len();
        const errPtr = exports.dvm_error_ptr();
        const errLen = exports.dvm_error_len();

        const stdout = decoder.decode(freshMem.subarray(outPtr, outPtr + outLen));
        const error = ok ? null : decoder.decode(freshMem.subarray(errPtr, errPtr + errLen));

        return {
            ok,
            stdout,
            error,
            errorLine: exports.dvm_error_line(),
            errorCol: exports.dvm_error_col(),
            steps: exports.dvm_steps(),
            engineVersion
        };
    };

    return { engineVersion, run };
}

/** Instantiate the D-in-D VM directly from raw WASM bytes (used in tests and fallback paths). */
export async function createDLangVmFromBytes (bytes: BufferSource): Promise<DLangVmClient>
{
    const { instance } = await WebAssembly.instantiate(bytes, {});
    return wrapInstance(instance);
}

let cachedPromise: Promise<DLangVmClient> | null = null;

/** Load and cache the single-origin `/dlang-vm.wasm` engine for browser use. */
export function loadDLangVm (url = '/dlang-vm.wasm'): Promise<DLangVmClient>
{
    if (cachedPromise) return cachedPromise;
    cachedPromise = (async () => {
        const res = await fetch(url);
        if (!res.ok)
        {
            throw new Error(`Impossible de charger le moteur D/WASM (${res.status}).`);
        }
        const bytes = await res.arrayBuffer();
        return createDLangVmFromBytes(bytes);
    })().catch((err: unknown) => {
        cachedPromise = null;
        throw err;
    });
    return cachedPromise;
}
