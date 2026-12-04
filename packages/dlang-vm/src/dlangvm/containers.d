module dlangvm.containers;

/**
 * Zero-GC, bounds-checked containers and CTFE character tables for the D-in-D WebAssembly VM.
 * Uses D templates, CTFE, slices, pure/nothrow/@nogc attributes, and contracts.
 */

enum ubyte CHAR_ALPHA = 1 << 0;
enum ubyte CHAR_DIGIT = 1 << 1;
enum ubyte CHAR_SPACE = 1 << 2;
enum ubyte CHAR_IDENT = 1 << 3;

/** Compile-Time Function Execution (CTFE): generates an ASCII lookup table at compile time. */
private ubyte[256] buildCharTable() pure nothrow @nogc @safe
{
    ubyte[256] table;
    foreach (i; 0 .. 256)
    {
        ubyte flags = 0;
        if ((i >= 'a' && i <= 'z') || (i >= 'A' && i <= 'Z') || i == '_')
        {
            flags |= CHAR_ALPHA | CHAR_IDENT;
        }
        if (i >= '0' && i <= '9')
        {
            flags |= CHAR_DIGIT | CHAR_IDENT;
        }
        if (i == ' ' || i == '\t' || i == '\r' || i == '\n')
        {
            flags |= CHAR_SPACE;
        }
        table[i] = flags;
    }
    return table;
}

/** Evaluated entirely at compile time by LDC/DMD via CTFE. */
enum ubyte[256] CHAR_TABLE = buildCharTable();

bool isAlpha(char c) pure nothrow @nogc @safe
{
    return (CHAR_TABLE[cast(ubyte) c] & CHAR_ALPHA) != 0;
}

bool isDigit(char c) pure nothrow @nogc @safe
{
    return (CHAR_TABLE[cast(ubyte) c] & CHAR_DIGIT) != 0;
}

bool isIdentChar(char c) pure nothrow @nogc @safe
{
    return (CHAR_TABLE[cast(ubyte) c] & CHAR_IDENT) != 0;
}

bool isSpace(char c) pure nothrow @nogc @safe
{
    return (CHAR_TABLE[cast(ubyte) c] & CHAR_SPACE) != 0;
}

/** Fixed-capacity generic pool allocated inside WASM linear memory (zero GC). */
struct StaticPool(T, size_t Capacity)
{
    T[Capacity] items = void;
    size_t length = 0;

    void reset() pure nothrow @nogc @safe
    {
        length = 0;
    }

    int push(T value) pure nothrow @nogc @safe
    {
        if (length >= Capacity) return -1;
        immutable int idx = cast(int) length;
        items[length] = value;
        length++;
        return idx;
    }

    ref inout(T) opIndex(size_t idx) inout pure nothrow @nogc @safe
    in (idx < length)
    {
        return items[idx];
    }

    const(T)[] slice() const pure nothrow @nogc @safe
    {
        return items[0 .. length];
    }
}

/** Fixed-capacity text builder for stdout, errors, and string concatenation. */
struct TextBuf(size_t Capacity)
{
    char[Capacity] data = void;
    size_t length = 0;
    bool truncated = false;

    void reset() pure nothrow @nogc @safe
    {
        length = 0;
        truncated = false;
    }

    void putChar(char c) pure nothrow @nogc @safe
    {
        if (length < Capacity)
        {
            data[length++] = c;
        }
        else
        {
            truncated = true;
        }
    }

    void putStr(const(char)[] s) pure nothrow @nogc @safe
    {
        foreach (c; s)
        {
            putChar(c);
        }
    }

    void putInt(long v) pure nothrow @nogc @safe
    {
        if (v == 0)
        {
            putChar('0');
            return;
        }
        ulong mag;
        if (v < 0)
        {
            putChar('-');
            mag = cast(ulong)(-(v + 1)) + 1;
        }
        else
        {
            mag = cast(ulong) v;
        }
        char[24] tmp;
        size_t n = 0;
        while (mag > 0)
        {
            tmp[n++] = cast(char)('0' + (mag % 10));
            mag /= 10;
        }
        while (n > 0)
        {
            n--;
            putChar(tmp[n]);
        }
    }

    void putDouble(double v) pure nothrow @nogc @safe
    {
        if (v != v)
        {
            putStr("NaN");
            return;
        }
        if (v < 0)
        {
            putChar('-');
            v = -v;
        }
        // Round to 6 decimal places for clean readable output.
        long scaled = cast(long)(v * 1_000_000.0 + 0.5);
        long whole = scaled / 1_000_000;
        long frac = scaled % 1_000_000;
        putInt(whole);
        if (frac == 0) return;

        putChar('.');
        char[6] digits;
        long rem = frac;
        foreach_reverse (i; 0 .. 6)
        {
            digits[i] = cast(char)('0' + (rem % 10));
            rem /= 10;
        }
        size_t end = 6;
        while (end > 1 && digits[end - 1] == '0') end--;
        putStr(digits[0 .. end]);
    }

    const(char)[] slice() const pure nothrow @nogc @safe
    {
        return data[0 .. length];
    }
}

/** Byte-by-byte slice equality (avoids druntime TypeInfo dependency in -betterC). */
bool strEq(const(char)[] a, const(char)[] b) pure nothrow @nogc @safe
{
    if (a.length != b.length) return false;
    foreach (i; 0 .. a.length)
    {
        if (a[i] != b[i]) return false;
    }
    return true;
}

/** Parse a signed base-10 integer slice. */
bool parseIntSlice(const(char)[] s, out long result) pure nothrow @nogc @safe
{
    if (s.length == 0) return false;
    size_t i = 0;
    bool neg = false;
    if (s[0] == '-')
    {
        neg = true;
        i = 1;
    }
    else if (s[0] == '+')
    {
        i = 1;
    }
    if (i >= s.length) return false;
    long acc = 0;
    for (; i < s.length; i++)
    {
        char c = s[i];
        if (c == '_') continue; // D supports digit separators like 1_000
        if (!isDigit(c)) return false;
        acc = acc * 10 + (c - '0');
    }
    result = neg ? -acc : acc;
    return true;
}

/** Parse a floating-point slice (e.g. 3.14). */
double parseDoubleSlice(const(char)[] s) pure nothrow @nogc @safe
{
    double whole = 0.0;
    double frac = 0.0;
    double div = 1.0;
    bool inFrac = false;
    foreach (c; s)
    {
        if (c == '_') continue;
        if (c == '.')
        {
            inFrac = true;
            continue;
        }
        if (!isDigit(c)) break;
        if (!inFrac)
        {
            whole = whole * 10.0 + (c - '0');
        }
        else
        {
            div *= 10.0;
            frac += (c - '0') / div;
        }
    }
    return whole + frac;
}

/** Lightweight slice reference into the VM string arena. */
struct StrRef
{
    uint offset = 0;
    uint length = 0;
}
