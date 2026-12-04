module dlangvm.wasm_api;

import dlangvm.interpreter;

/**
 * Freestanding WebAssembly C ABI for the D-in-D Interpreter.
 * Compiled with:
 *   ldc2 -mtriple=wasm32-unknown-unknown-wasm -betterC -O2 -release ...
 */

enum size_t INPUT_CAPACITY = 16_384;

private __gshared char[INPUT_CAPACITY] gInputBuffer = void;
private __gshared DLangVM gVm = void;

// Freestanding memory intrinsics so LLVM never emits external libc imports in WASM.
extern(C) nothrow @nogc
{
    void* memcpy(void* dst, const(void)* src, size_t n)
    {
        auto d = cast(ubyte*) dst;
        auto s = cast(const(ubyte)*) src;
        foreach (i; 0 .. n) d[i] = s[i];
        return dst;
    }

    void* memmove(void* dst, const(void)* src, size_t n)
    {
        auto d = cast(ubyte*) dst;
        auto s = cast(const(ubyte)*) src;
        if (d < s)
        {
            foreach (i; 0 .. n) d[i] = s[i];
        }
        else if (d > s)
        {
            foreach_reverse (i; 0 .. n) d[i] = s[i];
        }
        return dst;
    }

    void* memset(void* dst, int value, size_t n)
    {
        auto d = cast(ubyte*) dst;
        immutable ubyte b = cast(ubyte) value;
        foreach (i; 0 .. n) d[i] = b;
        return dst;
    }

    int memcmp(const(void)* a, const(void)* b, size_t n)
    {
        auto pa = cast(const(ubyte)*) a;
        auto pb = cast(const(ubyte)*) b;
        foreach (i; 0 .. n)
        {
            if (pa[i] != pb[i]) return cast(int) pa[i] - cast(int) pb[i];
        }
        return 0;
    }
}

// Exported WASM ABI
extern(C) nothrow @nogc
{
    /** Returns engine version integer (100 = v1.0.0, written in D). */
    export uint dvm_version()
    {
        return 100;
    }

    /** Pointer into WASM linear memory where JS writes UTF-8 D source code. */
    export char* dvm_input_ptr()
    {
        return gInputBuffer.ptr;
    }

    /** Maximum source length accepted in bytes. */
    export uint dvm_input_cap()
    {
        return cast(uint) INPUT_CAPACITY;
    }

    /**
     * Lex, parse, and execute `sourceLen` bytes from `dvm_input_ptr()`.
     * Returns 1 on success, 0 on syntax/runtime error.
     */
    export uint dvm_run(uint sourceLen)
    {
        if (sourceLen > INPUT_CAPACITY) sourceLen = cast(uint) INPUT_CAPACITY;
        return gVm.run(gInputBuffer[0 .. sourceLen]) ? 1 : 0;
    }

    /** Pointer to UTF-8 stdout produced by `writeln` / `write`. */
    export const(char)* dvm_output_ptr()
    {
        return gVm.output.data.ptr;
    }

    export uint dvm_output_len()
    {
        return cast(uint) gVm.output.length;
    }

    /** Pointer to UTF-8 error message if `dvm_run` returned 0. */
    export const(char)* dvm_error_ptr()
    {
        return gVm.errorMsg.data.ptr;
    }

    export uint dvm_error_len()
    {
        return cast(uint) gVm.errorMsg.length;
    }

    export uint dvm_error_line()
    {
        return gVm.errorLine;
    }

    export uint dvm_error_col()
    {
        return gVm.errorCol;
    }

    export uint dvm_steps()
    {
        return gVm.steps;
    }
}
