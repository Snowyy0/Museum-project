module dlangvm.interpreter;

import dlangvm.containers;
import dlangvm.lexer;
import dlangvm.ast;
import dlangvm.parser;

enum size_t MAX_STR_ARENA = 32_768;
enum size_t MAX_ARR_ARENA = 4_096;
enum size_t MAX_VARS = 512;
enum size_t MAX_SCOPES = 128;
enum size_t MAX_CALL_DEPTH = 64;
enum uint MAX_STEPS = 60_000;
enum size_t MAX_OUTPUT = 16_384;

enum ValueKind : ubyte
{
    voidVal,
    intVal,
    doubleVal,
    boolVal,
    strVal,
    arrVal
}

struct ArrRef
{
    uint offset = 0;
    uint length = 0;
}

struct Value
{
    ValueKind kind = ValueKind.voidVal;
    long i = 0;
    double d = 0.0;
    bool b = false;
    StrRef s;
    ArrRef a;

    static Value makeVoid() pure nothrow @nogc @safe { Value v; v.kind = ValueKind.voidVal; return v; }
    static Value makeInt(long x) pure nothrow @nogc @safe { Value v; v.kind = ValueKind.intVal; v.i = x; return v; }
    static Value makeDouble(double x) pure nothrow @nogc @safe { Value v; v.kind = ValueKind.doubleVal; v.d = x; return v; }
    static Value makeBool(bool x) pure nothrow @nogc @safe { Value v; v.kind = ValueKind.boolVal; v.b = x; return v; }
    static Value makeStr(StrRef sr) pure nothrow @nogc @safe { Value v; v.kind = ValueKind.strVal; v.s = sr; return v; }
    static Value makeArr(ArrRef ar) pure nothrow @nogc @safe { Value v; v.kind = ValueKind.arrVal; v.a = ar; return v; }
}

private struct VarSlot
{
    uint nameStart = 0;
    uint nameLen = 0;
    Value val;
    uint scopeDepth = 0;
}

private enum FlowSignal : ubyte
{
    none,
    returning,
    breaking,
    continuing
}

struct DLangVM
{
    const(char)[] src;
    StaticPool!(Token, MAX_TOKENS) tokens;
    AstArena ast;

    char[MAX_STR_ARENA] strArena = void;
    size_t strArenaLen = 0;

    Value[MAX_ARR_ARENA] arrArena = void;
    size_t arrArenaLen = 0;

    VarSlot[MAX_VARS] vars = void;
    size_t varCount = 0;
    size_t[MAX_SCOPES] scopeMarks = void;
    size_t scopeDepth = 0;
    size_t[MAX_CALL_DEPTH] frameBaseVars = void;
    size_t callDepth = 0;

    long dollarLength = -1;
    FlowSignal flow = FlowSignal.none;
    Value returnVal;

    TextBuf!MAX_OUTPUT output;
    TextBuf!256 errorMsg;
    bool hasError = false;
    uint errorLine = 1;
    uint errorCol = 1;
    uint steps = 0;

    void reset() pure nothrow @nogc @safe
    {
        tokens.reset();
        ast.reset();
        strArenaLen = 0;
        arrArenaLen = 0;
        varCount = 0;
        scopeDepth = 0;
        callDepth = 0;
        dollarLength = -1;
        flow = FlowSignal.none;
        returnVal = Value.makeVoid();
        output.reset();
        errorMsg.reset();
        hasError = false;
        errorLine = 1;
        errorCol = 1;
        steps = 0;
    }

    bool run(const(char)[] source) pure nothrow @nogc @safe
    {
        reset();
        src = source;

        Lexer lex;
        lex.src = source;
        LexResult lr = lex.tokenize(tokens);
        if (!lr.ok)
        {
            setError(lr.errorLine, lr.errorCol, lr.errorMsg.slice());
            return false;
        }

        Parser parser;
        parser.src = source;
        parser.tokens = tokens.slice();
        parser.ast = &ast;
        ParseResult pr = parser.parseProgram();
        if (!pr.ok)
        {
            setError(pr.errorLine, pr.errorCol, pr.errorMsg.slice());
            return false;
        }

        pushScope();

        // Execute top-level statements first (e.g. top-level constants or script-mode code).
        foreach (idx; 0 .. ast.topStmtCount)
        {
            int stIdx = ast.stmtList[ast.topStmtStart + idx];
            execStmt(stIdx);
            if (hasError || flow == FlowSignal.returning) break;
        }

        // If `main()` is declared, invoke it just like a compiled D executable.
        if (!hasError && flow == FlowSignal.none)
        {
            int mainIdx = findFunc("main");
            if (mainIdx >= 0)
            {
                Value[1] emptyArgs;
                callUserFunc(mainIdx, emptyArgs[0 .. 0], ast.funcs[mainIdx].line, ast.funcs[mainIdx].col);
            }
        }

        popScope();
        return !hasError;
    }

    // ---- Error & Step Helpers ----

    private void setError(uint line, uint col, const(char)[] msg) pure nothrow @nogc @safe
    {
        if (hasError) return;
        hasError = true;
        errorLine = line;
        errorCol = col;
        errorMsg.reset();
        errorMsg.putStr(msg);
    }

    private bool tick(uint line, uint col) pure nothrow @nogc @safe
    {
        if (hasError) return false;
        steps++;
        if (steps > MAX_STEPS)
        {
            setError(line, col, "Limite d'exécution atteinte (boucle infinie potentielle).");
            return false;
        }
        return true;
    }

    // ---- Arena Helpers ----

    private const(char)[] srcSpan(uint start, uint len) const pure nothrow @nogc @safe
    {
        if (start > src.length || start + len > src.length) return "";
        return src[start .. start + len];
    }

    private const(char)[] strSlice(StrRef r) return const pure nothrow @nogc @safe
    {
        if (r.offset > strArenaLen || r.offset + r.length > strArenaLen) return "";
        return strArena[r.offset .. r.offset + r.length];
    }

    private StrRef allocStr(const(char)[] data, uint line, uint col) pure nothrow @nogc @safe
    {
        if (strArenaLen + data.length > MAX_STR_ARENA)
        {
            setError(line, col, "Mémoire de chaînes saturée.");
            return StrRef(0, 0);
        }
        immutable uint off = cast(uint) strArenaLen;
        foreach (c; data)
        {
            strArena[strArenaLen++] = c;
        }
        return StrRef(off, cast(uint) data.length);
    }

    private StrRef decodeStringLiteral(uint start, uint len, uint line, uint col) pure nothrow @nogc @safe
    {
        // Strip outer quotes
        const(char)[] raw = srcSpan(start, len);
        if (raw.length < 2) return StrRef(0, 0);
        raw = raw[1 .. $ - 1];

        immutable uint off = cast(uint) strArenaLen;
        size_t i = 0;
        while (i < raw.length)
        {
            char c = raw[i++];
            if (c == '\\' && i < raw.length)
            {
                char esc = raw[i++];
                switch (esc)
                {
                    case 'n': c = '\n'; break;
                    case 't': c = '\t'; break;
                    case 'r': c = '\r'; break;
                    case '"': c = '"'; break;
                    case '\\': c = '\\'; break;
                    default: c = esc; break;
                }
            }
            if (strArenaLen >= MAX_STR_ARENA)
            {
                setError(line, col, "Mémoire de chaînes saturée.");
                return StrRef(0, 0);
            }
            strArena[strArenaLen++] = c;
        }
        return StrRef(off, cast(uint)(strArenaLen - off));
    }

    private ArrRef allocArr(const(Value)[] elems, uint line, uint col) pure nothrow @nogc @safe
    {
        if (arrArenaLen + elems.length > MAX_ARR_ARENA)
        {
            setError(line, col, "Mémoire de tableaux saturée.");
            return ArrRef(0, 0);
        }
        immutable uint off = cast(uint) arrArenaLen;
        foreach (v; elems)
        {
            arrArena[arrArenaLen++] = v;
        }
        return ArrRef(off, cast(uint) elems.length);
    }

    // ---- Scopes & Variables ----

    private void pushScope() pure nothrow @nogc @safe
    {
        if (scopeDepth < MAX_SCOPES)
        {
            scopeMarks[scopeDepth] = varCount;
            scopeDepth++;
        }
    }

    private void popScope() pure nothrow @nogc @safe
    {
        if (scopeDepth > 0)
        {
            scopeDepth--;
            varCount = scopeMarks[scopeDepth];
        }
    }

    private size_t currentFrameFloor() const pure nothrow @nogc @safe
    {
        return callDepth > 0 ? frameBaseVars[callDepth - 1] : 0;
    }

    private int findVar(const(char)[] name) const pure nothrow @nogc @safe
    {
        // Search local call frame first, then globals (below frameBaseVars[0])
        immutable size_t floor = currentFrameFloor();
        for (size_t i = varCount; i > floor; i--)
        {
            if (strEq(srcSpan(vars[i - 1].nameStart, vars[i - 1].nameLen), name))
            {
                return cast(int)(i - 1);
            }
        }
        if (callDepth > 0)
        {
            immutable size_t globalEnd = frameBaseVars[0];
            for (size_t i = globalEnd; i > 0; i--)
            {
                if (strEq(srcSpan(vars[i - 1].nameStart, vars[i - 1].nameLen), name))
                {
                    return cast(int)(i - 1);
                }
            }
        }
        return -1;
    }

    private void defineVar(uint nameStart, uint nameLen, Value val, uint line, uint col) pure nothrow @nogc @safe
    {
        if (varCount >= MAX_VARS)
        {
            setError(line, col, "Trop de variables locales en mémoire.");
            return;
        }
        vars[varCount].nameStart = nameStart;
        vars[varCount].nameLen = nameLen;
        vars[varCount].val = val;
        vars[varCount].scopeDepth = cast(uint) scopeDepth;
        varCount++;
    }

    private int findFunc(const(char)[] name) const pure nothrow @nogc @safe
    {
        foreach (i; 0 .. ast.funcs.length)
        {
            if (strEq(srcSpan(ast.funcs[i].nameStart, ast.funcs[i].nameLen), name))
            {
                return cast(int) i;
            }
        }
        return -1;
    }

    // ---- Statements ----

    private void execStmt(int stmtIdx) pure nothrow @nogc @safe
    {
        if (stmtIdx < 0 || hasError || flow != FlowSignal.none) return;
        Stmt s = ast.stmts[stmtIdx];
        if (!tick(s.line, s.col)) return;

        final switch (s.kind)
        {
            case StmtKind.empty:
                return;

            case StmtKind.block:
                pushScope();
                foreach (i; 0 .. s.listCount)
                {
                    execStmt(ast.stmtList[s.listStart + i]);
                    if (hasError || flow != FlowSignal.none) break;
                }
                popScope();
                return;

            case StmtKind.varDecl:
                Value initVal = defaultForType(s.typeHint, s.isArrayType);
                if (s.expr1 >= 0)
                {
                    initVal = evalExpr(s.expr1);
                    if (hasError) return;
                    // Coerce int -> double when declared as double
                    if (s.typeHint == TokenKind.kwDouble && !s.isArrayType && initVal.kind == ValueKind.intVal)
                    {
                        initVal = Value.makeDouble(cast(double) initVal.i);
                    }
                }
                defineVar(s.nameStart, s.nameLen, initVal, s.line, s.col);
                return;

            case StmtKind.exprStmt:
                evalExpr(s.expr1);
                return;

            case StmtKind.ifStmt:
                Value cond = evalExpr(s.expr1);
                if (hasError) return;
                if (isTruthy(cond))
                {
                    execStmt(s.stmt1);
                }
                else if (s.stmt2 >= 0)
                {
                    execStmt(s.stmt2);
                }
                return;

            case StmtKind.whileStmt:
                while (!hasError)
                {
                    Value cond = evalExpr(s.expr1);
                    if (hasError || !isTruthy(cond)) break;
                    execStmt(s.stmt1);
                    if (flow == FlowSignal.breaking) { flow = FlowSignal.none; break; }
                    if (flow == FlowSignal.continuing) { flow = FlowSignal.none; continue; }
                    if (flow == FlowSignal.returning) break;
                }
                return;

            case StmtKind.forStmt:
                pushScope();
                if (s.stmt1 >= 0) execStmt(s.stmt1);
                while (!hasError && flow == FlowSignal.none)
                {
                    if (s.expr1 >= 0)
                    {
                        Value c = evalExpr(s.expr1);
                        if (hasError || !isTruthy(c)) break;
                    }
                    execStmt(s.stmt2);
                    if (flow == FlowSignal.breaking) { flow = FlowSignal.none; break; }
                    if (flow == FlowSignal.continuing) { flow = FlowSignal.none; }
                    if (flow == FlowSignal.returning) break;
                    if (s.expr2 >= 0) evalExpr(s.expr2);
                }
                popScope();
                return;

            case StmtKind.foreachRange:
                Value startV = evalExpr(s.expr1);
                if (hasError) return;
                Value endV = evalExpr(s.expr2);
                if (hasError) return;
                if (startV.kind != ValueKind.intVal || endV.kind != ValueKind.intVal)
                {
                    setError(s.line, s.col, "Les bornes d'un intervalle foreach (a .. b) doivent être des entiers.");
                    return;
                }
                for (long k = startV.i; k < endV.i && !hasError; k++)
                {
                    if (!tick(s.line, s.col)) break;
                    pushScope();
                    defineVar(s.nameStart, s.nameLen, Value.makeInt(k), s.line, s.col);
                    execStmt(s.stmt1);
                    popScope();
                    if (flow == FlowSignal.breaking) { flow = FlowSignal.none; break; }
                    if (flow == FlowSignal.continuing) { flow = FlowSignal.none; continue; }
                    if (flow == FlowSignal.returning) break;
                }
                return;

            case StmtKind.foreachIter:
                Value iterV = evalExpr(s.expr1);
                if (hasError) return;
                if (iterV.kind == ValueKind.arrVal)
                {
                    foreach (idx; 0 .. iterV.a.length)
                    {
                        if (!tick(s.line, s.col)) break;
                        pushScope();
                        defineVar(s.nameStart, s.nameLen, arrArena[iterV.a.offset + idx], s.line, s.col);
                        execStmt(s.stmt1);
                        popScope();
                        if (flow == FlowSignal.breaking) { flow = FlowSignal.none; break; }
                        if (flow == FlowSignal.continuing) { flow = FlowSignal.none; continue; }
                        if (flow == FlowSignal.returning) break;
                    }
                }
                else if (iterV.kind == ValueKind.strVal)
                {
                    foreach (idx; 0 .. iterV.s.length)
                    {
                        if (!tick(s.line, s.col)) break;
                        pushScope();
                        defineVar(s.nameStart, s.nameLen, Value.makeStr(StrRef(iterV.s.offset + idx, 1)), s.line, s.col);
                        execStmt(s.stmt1);
                        popScope();
                        if (flow == FlowSignal.breaking) { flow = FlowSignal.none; break; }
                        if (flow == FlowSignal.continuing) { flow = FlowSignal.none; continue; }
                        if (flow == FlowSignal.returning) break;
                    }
                }
                else
                {
                    setError(s.line, s.col, "foreach attend un intervalle (a .. b), un tableau ou une chaîne.");
                }
                return;

            case StmtKind.returnStmt:
                if (s.expr1 >= 0)
                {
                    returnVal = evalExpr(s.expr1);
                }
                else
                {
                    returnVal = Value.makeVoid();
                }
                flow = FlowSignal.returning;
                return;

            case StmtKind.breakStmt:
                flow = FlowSignal.breaking;
                return;

            case StmtKind.continueStmt:
                flow = FlowSignal.continuing;
                return;
        }
    }

    private Value defaultForType(TokenKind k, bool isArray) pure nothrow @nogc @safe
    {
        if (isArray) return Value.makeArr(ArrRef(0, 0));
        switch (k)
        {
            case TokenKind.kwInt: return Value.makeInt(0);
            case TokenKind.kwDouble: return Value.makeDouble(0.0);
            case TokenKind.kwBool: return Value.makeBool(false);
            case TokenKind.kwString: return Value.makeStr(StrRef(0, 0));
            default: return Value.makeVoid();
        }
    }

    private bool isTruthy(Value v) const pure nothrow @nogc @safe
    {
        final switch (v.kind)
        {
            case ValueKind.voidVal: return false;
            case ValueKind.boolVal: return v.b;
            case ValueKind.intVal: return v.i != 0;
            case ValueKind.doubleVal: return v.d != 0.0;
            case ValueKind.strVal: return v.s.length != 0;
            case ValueKind.arrVal: return v.a.length != 0;
        }
    }

    // ---- Expressions ----

    private Value evalExpr(int exprIdx) pure nothrow @nogc @safe
    {
        if (exprIdx < 0 || hasError) return Value.makeVoid();
        Expr e = ast.exprs[exprIdx];
        if (!tick(e.line, e.col)) return Value.makeVoid();

        final switch (e.kind)
        {
            case ExprKind.intLit:
                return Value.makeInt(e.intVal);

            case ExprKind.doubleLit:
                return Value.makeDouble(e.doubleVal);

            case ExprKind.boolLit:
                return Value.makeBool(e.boolVal);

            case ExprKind.stringLit:
                return Value.makeStr(decodeStringLiteral(e.textStart, e.textLen, e.line, e.col));

            case ExprKind.ident:
                const(char)[] name = srcSpan(e.textStart, e.textLen);
                int slot = findVar(name);
                if (slot < 0)
                {
                    TextBuf!128 msg;
                    msg.putStr("Variable inconnue : '");
                    msg.putStr(name);
                    msg.putStr("'.");
                    setError(e.line, e.col, msg.slice());
                    return Value.makeVoid();
                }
                return vars[slot].val;

            case ExprKind.dollar:
                if (dollarLength < 0)
                {
                    setError(e.line, e.col, "Le symbole '$' ne peut être utilisé qu'à l'intérieur de crochets [ ... ].");
                    return Value.makeVoid();
                }
                return Value.makeInt(dollarLength);

            case ExprKind.arrayLit:
                Value[64] elems;
                uint n = e.listCount;
                if (n > 64) n = 64;
                foreach (i; 0 .. n)
                {
                    elems[i] = evalExpr(ast.exprList[e.listStart + i]);
                    if (hasError) return Value.makeVoid();
                }
                return Value.makeArr(allocArr(elems[0 .. n], e.line, e.col));

            case ExprKind.unary:
                Value operand = evalExpr(e.left);
                if (hasError) return Value.makeVoid();
                if (e.op == TokenKind.minus)
                {
                    if (operand.kind == ValueKind.intVal) return Value.makeInt(-operand.i);
                    if (operand.kind == ValueKind.doubleVal) return Value.makeDouble(-operand.d);
                    setError(e.line, e.col, "L'opérateur unaire '-' attend un nombre.");
                    return Value.makeVoid();
                }
                if (e.op == TokenKind.bang)
                {
                    return Value.makeBool(!isTruthy(operand));
                }
                return Value.makeVoid();

            case ExprKind.binary:
                return evalBinary(e);

            case ExprKind.assign:
                return evalAssign(e);

            case ExprKind.postfixInc:
                return evalPostfixInc(e);

            case ExprKind.call:
                return evalCall(e);

            case ExprKind.member:
                return evalMember(e);

            case ExprKind.ufcsCall:
                return evalUfcsCall(e);

            case ExprKind.index:
                return evalIndex(e);

            case ExprKind.slice:
                return evalSlice(e);
        }
    }

    private Value evalBinary(Expr e) pure nothrow @nogc @safe
    {
        // Short-circuit logical operators
        if (e.op == TokenKind.andAnd)
        {
            Value l = evalExpr(e.left);
            if (hasError || !isTruthy(l)) return Value.makeBool(false);
            Value r = evalExpr(e.right);
            return Value.makeBool(isTruthy(r));
        }
        if (e.op == TokenKind.orOr)
        {
            Value l = evalExpr(e.left);
            if (hasError || isTruthy(l)) return Value.makeBool(true);
            Value r = evalExpr(e.right);
            return Value.makeBool(isTruthy(r));
        }

        Value lhs = evalExpr(e.left);
        if (hasError) return Value.makeVoid();
        Value rhs = evalExpr(e.right);
        if (hasError) return Value.makeVoid();

        // D concatenation operator `~` (works on strings and arrays!)
        if (e.op == TokenKind.tilde)
        {
            return concatValues(lhs, rhs, e.line, e.col);
        }

        // Equality
        if (e.op == TokenKind.eq || e.op == TokenKind.neq)
        {
            bool eq = valuesEqual(lhs, rhs);
            return Value.makeBool(e.op == TokenKind.eq ? eq : !eq);
        }

        // Numeric operations
        if ((lhs.kind == ValueKind.intVal || lhs.kind == ValueKind.doubleVal) &&
            (rhs.kind == ValueKind.intVal || rhs.kind == ValueKind.doubleVal))
        {
            bool useDouble = (lhs.kind == ValueKind.doubleVal || rhs.kind == ValueKind.doubleVal);
            if (!useDouble)
            {
                long a = lhs.i;
                long b = rhs.i;
                switch (e.op)
                {
                    case TokenKind.plus: return Value.makeInt(a + b);
                    case TokenKind.minus: return Value.makeInt(a - b);
                    case TokenKind.star: return Value.makeInt(a * b);
                    case TokenKind.slash:
                        if (b == 0) { setError(e.line, e.col, "Division par zéro."); return Value.makeVoid(); }
                        return Value.makeInt(a / b);
                    case TokenKind.percent:
                        if (b == 0) { setError(e.line, e.col, "Modulo par zéro."); return Value.makeVoid(); }
                        return Value.makeInt(a % b);
                    case TokenKind.lt: return Value.makeBool(a < b);
                    case TokenKind.lte: return Value.makeBool(a <= b);
                    case TokenKind.gt: return Value.makeBool(a > b);
                    case TokenKind.gte: return Value.makeBool(a >= b);
                    default: break;
                }
            }
            else
            {
                double a = lhs.kind == ValueKind.doubleVal ? lhs.d : cast(double) lhs.i;
                double b = rhs.kind == ValueKind.doubleVal ? rhs.d : cast(double) rhs.i;
                switch (e.op)
                {
                    case TokenKind.plus: return Value.makeDouble(a + b);
                    case TokenKind.minus: return Value.makeDouble(a - b);
                    case TokenKind.star: return Value.makeDouble(a * b);
                    case TokenKind.slash:
                        if (b == 0.0) { setError(e.line, e.col, "Division par zéro."); return Value.makeVoid(); }
                        return Value.makeDouble(a / b);
                    case TokenKind.lt: return Value.makeBool(a < b);
                    case TokenKind.lte: return Value.makeBool(a <= b);
                    case TokenKind.gt: return Value.makeBool(a > b);
                    case TokenKind.gte: return Value.makeBool(a >= b);
                    default: break;
                }
            }
        }

        setError(e.line, e.col, "Types incompatibles pour cet opérateur binaire (en D, utilisez '~' pour concaténer des chaînes).");
        return Value.makeVoid();
    }

    private Value concatValues(Value lhs, Value rhs, uint line, uint col) pure nothrow @nogc @safe
    {
        if (lhs.kind == ValueKind.strVal && rhs.kind == ValueKind.strVal)
        {
            const(char)[] a = strSlice(lhs.s);
            const(char)[] b = strSlice(rhs.s);
            if (strArenaLen + a.length + b.length > MAX_STR_ARENA)
            {
                setError(line, col, "Mémoire de chaînes saturée.");
                return Value.makeVoid();
            }
            immutable uint off = cast(uint) strArenaLen;
            foreach (c; a) strArena[strArenaLen++] = c;
            foreach (c; b) strArena[strArenaLen++] = c;
            return Value.makeStr(StrRef(off, cast(uint)(a.length + b.length)));
        }
        if (lhs.kind == ValueKind.arrVal && rhs.kind == ValueKind.arrVal)
        {
            immutable size_t total = lhs.a.length + rhs.a.length;
            if (arrArenaLen + total > MAX_ARR_ARENA)
            {
                setError(line, col, "Mémoire de tableaux saturée.");
                return Value.makeVoid();
            }
            immutable uint off = cast(uint) arrArenaLen;
            foreach (i; 0 .. lhs.a.length) arrArena[arrArenaLen++] = arrArena[lhs.a.offset + i];
            foreach (i; 0 .. rhs.a.length) arrArena[arrArenaLen++] = arrArena[rhs.a.offset + i];
            return Value.makeArr(ArrRef(off, cast(uint) total));
        }
        if (lhs.kind == ValueKind.arrVal)
        {
            immutable size_t total = lhs.a.length + 1;
            if (arrArenaLen + total > MAX_ARR_ARENA)
            {
                setError(line, col, "Mémoire de tableaux saturée.");
                return Value.makeVoid();
            }
            immutable uint off = cast(uint) arrArenaLen;
            foreach (i; 0 .. lhs.a.length) arrArena[arrArenaLen++] = arrArena[lhs.a.offset + i];
            arrArena[arrArenaLen++] = rhs;
            return Value.makeArr(ArrRef(off, cast(uint) total));
        }
        setError(line, col, "L'opérateur '~' attend deux chaînes ou un tableau.");
        return Value.makeVoid();
    }

    private bool valuesEqual(Value a, Value b) const pure nothrow @nogc @safe
    {
        if (a.kind != b.kind)
        {
            if (a.kind == ValueKind.intVal && b.kind == ValueKind.doubleVal) return cast(double) a.i == b.d;
            if (a.kind == ValueKind.doubleVal && b.kind == ValueKind.intVal) return a.d == cast(double) b.i;
            return false;
        }
        final switch (a.kind)
        {
            case ValueKind.voidVal: return true;
            case ValueKind.intVal: return a.i == b.i;
            case ValueKind.doubleVal: return a.d == b.d;
            case ValueKind.boolVal: return a.b == b.b;
            case ValueKind.strVal: return strEq(strSlice(a.s), strSlice(b.s));
            case ValueKind.arrVal:
                if (a.a.length != b.a.length) return false;
                foreach (i; 0 .. a.a.length)
                {
                    if (!valuesEqual(arrArena[a.a.offset + i], arrArena[b.a.offset + i])) return false;
                }
                return true;
        }
    }

    private Value applyCompound(TokenKind op, Value curVal, Value rhs, uint line, uint col) pure nothrow @nogc @safe
    {
        if (op == TokenKind.assign) return rhs;
        if (op == TokenKind.tildeAssign) return concatValues(curVal, rhs, line, col);

        if (curVal.kind == ValueKind.intVal && rhs.kind == ValueKind.intVal)
        {
            switch (op)
            {
                case TokenKind.plusAssign: return Value.makeInt(curVal.i + rhs.i);
                case TokenKind.minusAssign: return Value.makeInt(curVal.i - rhs.i);
                case TokenKind.starAssign: return Value.makeInt(curVal.i * rhs.i);
                case TokenKind.slashAssign:
                    if (rhs.i == 0) { setError(line, col, "Division par zéro."); return Value.makeVoid(); }
                    return Value.makeInt(curVal.i / rhs.i);
                default: break;
            }
        }
        if ((curVal.kind == ValueKind.doubleVal || curVal.kind == ValueKind.intVal) &&
            (rhs.kind == ValueKind.doubleVal || rhs.kind == ValueKind.intVal))
        {
            double a = curVal.kind == ValueKind.doubleVal ? curVal.d : cast(double) curVal.i;
            double b = rhs.kind == ValueKind.doubleVal ? rhs.d : cast(double) rhs.i;
            switch (op)
            {
                case TokenKind.plusAssign: return Value.makeDouble(a + b);
                case TokenKind.minusAssign: return Value.makeDouble(a - b);
                case TokenKind.starAssign: return Value.makeDouble(a * b);
                case TokenKind.slashAssign:
                    if (b == 0.0) { setError(line, col, "Division par zéro."); return Value.makeVoid(); }
                    return Value.makeDouble(a / b);
                default: break;
            }
        }
        setError(line, col, "Assignation composée incompatible avec ces types.");
        return Value.makeVoid();
    }

    private Value evalAssign(Expr e) pure nothrow @nogc @safe
    {
        Expr lhs = ast.exprs[e.left];
        Value rhs = evalExpr(e.right);
        if (hasError) return Value.makeVoid();

        if (lhs.kind == ExprKind.ident)
        {
            const(char)[] name = srcSpan(lhs.textStart, lhs.textLen);
            int slot = findVar(name);
            if (slot < 0)
            {
                setError(lhs.line, lhs.col, "Variable non déclarée avant assignation.");
                return Value.makeVoid();
            }
            Value nextVal = applyCompound(e.op, vars[slot].val, rhs, e.line, e.col);
            if (hasError) return Value.makeVoid();
            vars[slot].val = nextVal;
            return nextVal;
        }

        if (lhs.kind == ExprKind.index)
        {
            Value container = evalExpr(lhs.left);
            if (hasError) return Value.makeVoid();
            if (container.kind != ValueKind.arrVal)
            {
                setError(lhs.line, lhs.col, "Assignation par index autorisée uniquement sur un tableau.");
                return Value.makeVoid();
            }
            long savedDollar = dollarLength;
            dollarLength = cast(long) container.a.length;
            Value idxV = evalExpr(lhs.right);
            dollarLength = savedDollar;
            if (hasError) return Value.makeVoid();
            if (idxV.kind != ValueKind.intVal || idxV.i < 0 || idxV.i >= container.a.length)
            {
                setError(lhs.line, lhs.col, "Index hors limites lors de l'assignation.");
                return Value.makeVoid();
            }
            size_t pos = container.a.offset + cast(size_t) idxV.i;
            Value nextVal = applyCompound(e.op, arrArena[pos], rhs, e.line, e.col);
            if (hasError) return Value.makeVoid();
            arrArena[pos] = nextVal;
            return nextVal;
        }

        setError(e.line, e.col, "Cible d'assignation invalide.");
        return Value.makeVoid();
    }

    private Value evalPostfixInc(Expr e) pure nothrow @nogc @safe
    {
        Expr lhs = ast.exprs[e.left];
        if (lhs.kind != ExprKind.ident)
        {
            setError(e.line, e.col, "Les opérateurs ++ / -- s'appliquent à une variable.");
            return Value.makeVoid();
        }
        int slot = findVar(srcSpan(lhs.textStart, lhs.textLen));
        if (slot < 0 || vars[slot].val.kind != ValueKind.intVal)
        {
            setError(e.line, e.col, "Variable entière attendue pour ++ / --.");
            return Value.makeVoid();
        }
        Value oldVal = vars[slot].val;
        vars[slot].val.i += (e.op == TokenKind.plusPlus) ? 1 : -1;
        return oldVal;
    }

    private Value evalIndex(Expr e) pure nothrow @nogc @safe
    {
        Value container = evalExpr(e.left);
        if (hasError) return Value.makeVoid();

        long len = -1;
        if (container.kind == ValueKind.arrVal) len = cast(long) container.a.length;
        else if (container.kind == ValueKind.strVal) len = cast(long) container.s.length;
        else
        {
            setError(e.line, e.col, "Indexation autorisée uniquement sur un tableau ou une chaîne.");
            return Value.makeVoid();
        }

        long savedDollar = dollarLength;
        dollarLength = len;
        Value idxV = evalExpr(e.right);
        dollarLength = savedDollar;
        if (hasError) return Value.makeVoid();

        if (idxV.kind != ValueKind.intVal || idxV.i < 0 || idxV.i >= len)
        {
            setError(e.line, e.col, "Index hors limites.");
            return Value.makeVoid();
        }

        if (container.kind == ValueKind.arrVal)
        {
            return arrArena[container.a.offset + cast(size_t) idxV.i];
        }
        return Value.makeStr(StrRef(container.s.offset + cast(uint) idxV.i, 1));
    }

    private Value evalSlice(Expr e) pure nothrow @nogc @safe
    {
        Value container = evalExpr(e.left);
        if (hasError) return Value.makeVoid();

        long len = -1;
        if (container.kind == ValueKind.arrVal) len = cast(long) container.a.length;
        else if (container.kind == ValueKind.strVal) len = cast(long) container.s.length;
        else
        {
            setError(e.line, e.col, "Le découpage [a .. b] s'applique uniquement à un tableau ou une chaîne.");
            return Value.makeVoid();
        }

        long savedDollar = dollarLength;
        dollarLength = len;
        Value startV = evalExpr(e.right);
        Value endV = evalExpr(e.extra);
        dollarLength = savedDollar;
        if (hasError) return Value.makeVoid();

        if (startV.kind != ValueKind.intVal || endV.kind != ValueKind.intVal)
        {
            setError(e.line, e.col, "Les bornes d'un slice [a .. b] doivent être des entiers.");
            return Value.makeVoid();
        }
        if (startV.i < 0 || endV.i < startV.i || endV.i > len)
        {
            setError(e.line, e.col, "Bornes de slice [a .. b] hors limites.");
            return Value.makeVoid();
        }

        immutable uint sOff = cast(uint) startV.i;
        immutable uint sLen = cast(uint)(endV.i - startV.i);
        if (container.kind == ValueKind.arrVal)
        {
            return Value.makeArr(ArrRef(container.a.offset + sOff, sLen));
        }
        return Value.makeStr(StrRef(container.s.offset + sOff, sLen));
    }

    // ---- Calls, Properties & UFCS ----

    private Value evalCall(Expr e) pure nothrow @nogc @safe
    {
        Expr callee = ast.exprs[e.left];
        if (callee.kind != ExprKind.ident)
        {
            setError(e.line, e.col, "Nom de fonction attendu avant '('.");
            return Value.makeVoid();
        }

        const(char)[] fnName = srcSpan(callee.textStart, callee.textLen);
        const(char)[] tplArg = e.tplLen > 0 ? srcSpan(e.tplStart, e.tplLen) : "";

        Value[16] args;
        uint n = e.listCount;
        if (n > 16) n = 16;
        foreach (i; 0 .. n)
        {
            args[i] = evalExpr(ast.exprList[e.listStart + i]);
            if (hasError) return Value.makeVoid();
        }

        return dispatchCall(fnName, tplArg, args[0 .. n], e.line, e.col);
    }

    private Value evalMember(Expr e) pure nothrow @nogc @safe
    {
        Value recv = evalExpr(e.left);
        if (hasError) return Value.makeVoid();

        const(char)[] prop = srcSpan(e.textStart, e.textLen);
        const(char)[] tplArg = e.tplLen > 0 ? srcSpan(e.tplStart, e.tplLen) : "";

        if (strEq(prop, "length"))
        {
            if (recv.kind == ValueKind.strVal) return Value.makeInt(cast(long) recv.s.length);
            if (recv.kind == ValueKind.arrVal) return Value.makeInt(cast(long) recv.a.length);
            setError(e.line, e.col, "La propriété '.length' n'existe que sur les chaînes et les tableaux.");
            return Value.makeVoid();
        }

        // D allows parentheses-free UFCS (e.g. `arr.reverse`, `5.doubler`, `x.to!string`)
        Value[1] args;
        args[0] = recv;
        return dispatchCall(prop, tplArg, args[0 .. 1], e.line, e.col);
    }

    private Value evalUfcsCall(Expr e) pure nothrow @nogc @safe
    {
        Value recv = evalExpr(e.left);
        if (hasError) return Value.makeVoid();

        const(char)[] fnName = srcSpan(e.textStart, e.textLen);
        const(char)[] tplArg = e.tplLen > 0 ? srcSpan(e.tplStart, e.tplLen) : "";

        // UFCS: prepend receiver as the first argument -> `recv.fn(a, b)` becomes `fn(recv, a, b)`!
        Value[17] args;
        args[0] = recv;
        uint n = e.listCount;
        if (n > 16) n = 16;
        foreach (i; 0 .. n)
        {
            args[1 + i] = evalExpr(ast.exprList[e.listStart + i]);
            if (hasError) return Value.makeVoid();
        }

        return dispatchCall(fnName, tplArg, args[0 .. 1 + n], e.line, e.col);
    }

    private Value dispatchCall(const(char)[] name, const(char)[] tplArg, const(Value)[] args, uint line, uint col) pure nothrow @nogc @safe
    {
        // 1. User-defined functions (supports normal calls & UFCS!)
        int fnIdx = findFunc(name);
        if (fnIdx >= 0)
        {
            return callUserFunc(fnIdx, args, line, col);
        }

        // 2. Built-in I/O
        if (strEq(name, "writeln") || strEq(name, "write"))
        {
            foreach (v; args)
            {
                formatValueTo(output, v, false);
            }
            if (strEq(name, "writeln")) output.putChar('\n');
            return Value.makeVoid();
        }

        // 3. D conversions: `to!string(x)`, `to!int(x)`, `toString(x)`
        if (strEq(name, "toString") || (strEq(name, "to") && strEq(tplArg, "string")))
        {
            if (args.length != 1)
            {
                setError(line, col, "to!string attend exactement 1 argument.");
                return Value.makeVoid();
            }
            TextBuf!256 tmp;
            formatValueTo(tmp, args[0], false);
            return Value.makeStr(allocStr(tmp.slice(), line, col));
        }
        if (strEq(name, "to") && strEq(tplArg, "int"))
        {
            if (args.length != 1)
            {
                setError(line, col, "to!int attend exactement 1 argument.");
                return Value.makeVoid();
            }
            if (args[0].kind == ValueKind.intVal) return args[0];
            if (args[0].kind == ValueKind.doubleVal) return Value.makeInt(cast(long) args[0].d);
            if (args[0].kind == ValueKind.strVal)
            {
                long parsed;
                if (parseIntSlice(strSlice(args[0].s), parsed)) return Value.makeInt(parsed);
            }
            setError(line, col, "Impossible de convertir cette valeur en int.");
            return Value.makeVoid();
        }

        // 4. String & array helpers (usable directly or via UFCS!)
        if (strEq(name, "toUpper") || strEq(name, "toLower"))
        {
            if (args.length != 1 || args[0].kind != ValueKind.strVal)
            {
                setError(line, col, "toUpper/toLower attend une chaîne de caractères.");
                return Value.makeVoid();
            }
            const(char)[] s = strSlice(args[0].s);
            if (strArenaLen + s.length > MAX_STR_ARENA)
            {
                setError(line, col, "Mémoire de chaînes saturée.");
                return Value.makeVoid();
            }
            bool up = strEq(name, "toUpper");
            immutable uint off = cast(uint) strArenaLen;
            foreach (c; s)
            {
                char ch = c;
                if (up && ch >= 'a' && ch <= 'z') ch = cast(char)(ch - 32);
                else if (!up && ch >= 'A' && ch <= 'Z') ch = cast(char)(ch + 32);
                strArena[strArenaLen++] = ch;
            }
            return Value.makeStr(StrRef(off, cast(uint) s.length));
        }

        if (strEq(name, "strip"))
        {
            if (args.length != 1 || args[0].kind != ValueKind.strVal)
            {
                setError(line, col, "strip attend une chaîne de caractères.");
                return Value.makeVoid();
            }
            const(char)[] s = strSlice(args[0].s);
            size_t a = 0;
            size_t b = s.length;
            while (a < b && isSpace(s[a])) a++;
            while (b > a && isSpace(s[b - 1])) b--;
            return Value.makeStr(StrRef(args[0].s.offset + cast(uint) a, cast(uint)(b - a)));
        }

        if (strEq(name, "reverse"))
        {
            if (args.length != 1)
            {
                setError(line, col, "reverse attend 1 argument (chaîne ou tableau).");
                return Value.makeVoid();
            }
            if (args[0].kind == ValueKind.strVal)
            {
                const(char)[] s = strSlice(args[0].s);
                if (strArenaLen + s.length > MAX_STR_ARENA)
                {
                    setError(line, col, "Mémoire de chaînes saturée.");
                    return Value.makeVoid();
                }
                immutable uint off = cast(uint) strArenaLen;
                foreach_reverse (c; s) strArena[strArenaLen++] = c;
                return Value.makeStr(StrRef(off, cast(uint) s.length));
            }
            if (args[0].kind == ValueKind.arrVal)
            {
                immutable size_t n = args[0].a.length;
                if (arrArenaLen + n > MAX_ARR_ARENA)
                {
                    setError(line, col, "Mémoire de tableaux saturée.");
                    return Value.makeVoid();
                }
                immutable uint off = cast(uint) arrArenaLen;
                foreach_reverse (i; 0 .. n) arrArena[arrArenaLen++] = arrArena[args[0].a.offset + i];
                return Value.makeArr(ArrRef(off, cast(uint) n));
            }
            setError(line, col, "reverse attend une chaîne ou un tableau.");
            return Value.makeVoid();
        }

        if (strEq(name, "join"))
        {
            if (args.length < 1 || args.length > 2 || args[0].kind != ValueKind.arrVal)
            {
                setError(line, col, "join attend un tableau et un séparateur optionnel (ex. mots.join(\", \")).");
                return Value.makeVoid();
            }
            const(char)[] sep = "";
            if (args.length == 2)
            {
                if (args[1].kind != ValueKind.strVal)
                {
                    setError(line, col, "Le séparateur de join doit être une chaîne.");
                    return Value.makeVoid();
                }
                sep = strSlice(args[1].s);
            }
            TextBuf!1024 tmp;
            foreach (i; 0 .. args[0].a.length)
            {
                if (i > 0) tmp.putStr(sep);
                formatValueTo(tmp, arrArena[args[0].a.offset + i], false);
            }
            return Value.makeStr(allocStr(tmp.slice(), line, col));
        }

        if (strEq(name, "sum"))
        {
            if (args.length != 1 || args[0].kind != ValueKind.arrVal)
            {
                setError(line, col, "sum attend un tableau de nombres.");
                return Value.makeVoid();
            }
            long total = 0;
            foreach (i; 0 .. args[0].a.length)
            {
                Value el = arrArena[args[0].a.offset + i];
                if (el.kind == ValueKind.intVal) total += el.i;
            }
            return Value.makeInt(total);
        }

        if (strEq(name, "front") || strEq(name, "back"))
        {
            if (args.length != 1)
            {
                setError(line, col, "front/back attend un tableau ou une chaîne.");
                return Value.makeVoid();
            }
            bool isFront = strEq(name, "front");
            if (args[0].kind == ValueKind.arrVal && args[0].a.length > 0)
            {
                return arrArena[args[0].a.offset + (isFront ? 0 : args[0].a.length - 1)];
            }
            if (args[0].kind == ValueKind.strVal && args[0].s.length > 0)
            {
                return Value.makeStr(StrRef(args[0].s.offset + (isFront ? 0 : args[0].s.length - 1), 1));
            }
            setError(line, col, "Impossible d'appeler front/back sur une collection vide.");
            return Value.makeVoid();
        }

        if (strEq(name, "abs"))
        {
            if (args.length != 1) { setError(line, col, "abs attend 1 nombre."); return Value.makeVoid(); }
            if (args[0].kind == ValueKind.intVal) return Value.makeInt(args[0].i < 0 ? -args[0].i : args[0].i);
            if (args[0].kind == ValueKind.doubleVal) return Value.makeDouble(args[0].d < 0 ? -args[0].d : args[0].d);
        }

        if (strEq(name, "min") || strEq(name, "max"))
        {
            if (args.length == 2 && args[0].kind == ValueKind.intVal && args[1].kind == ValueKind.intVal)
            {
                bool isMin = strEq(name, "min");
                return Value.makeInt(isMin ? (args[0].i < args[1].i ? args[0].i : args[1].i)
                                           : (args[0].i > args[1].i ? args[0].i : args[1].i));
            }
        }

        TextBuf!160 msg;
        msg.putStr("Fonction inconnue : '");
        msg.putStr(name);
        msg.putStr("'.");
        setError(line, col, msg.slice());
        return Value.makeVoid();
    }

    private Value callUserFunc(int fnIdx, const(Value)[] args, uint line, uint col) pure nothrow @nogc @safe
    {
        if (callDepth >= MAX_CALL_DEPTH)
        {
            setError(line, col, "Profondeur de récursion maximale atteinte (64 appels).");
            return Value.makeVoid();
        }
        FuncDecl fn = ast.funcs[fnIdx];
        if (args.length != fn.paramCount)
        {
            TextBuf!160 msg;
            msg.putStr("Nombre d'arguments incorrect pour '");
            msg.putStr(srcSpan(fn.nameStart, fn.nameLen));
            msg.putStr("' (attendu : ");
            msg.putInt(fn.paramCount);
            msg.putStr(", reçu : ");
            msg.putInt(cast(long) args.length);
            msg.putStr(").");
            setError(line, col, msg.slice());
            return Value.makeVoid();
        }

        frameBaseVars[callDepth] = varCount;
        callDepth++;
        pushScope();

        foreach (i; 0 .. fn.paramCount)
        {
            defineVar(fn.params[i].nameStart, fn.params[i].nameLen, args[i], fn.line, fn.col);
        }

        execStmt(fn.bodyStmt);

        Value ret = Value.makeVoid();
        if (flow == FlowSignal.returning)
        {
            ret = returnVal;
            flow = FlowSignal.none;
            returnVal = Value.makeVoid();
        }

        popScope();
        callDepth--;
        return ret;
    }

    // ---- Formatting ----

    private void formatValueTo(size_t Cap)(ref TextBuf!Cap buf, Value v, bool quoteStrings) const pure nothrow @nogc @safe
    {
        final switch (v.kind)
        {
            case ValueKind.voidVal:
                buf.putStr("void");
                return;
            case ValueKind.intVal:
                buf.putInt(v.i);
                return;
            case ValueKind.doubleVal:
                buf.putDouble(v.d);
                return;
            case ValueKind.boolVal:
                buf.putStr(v.b ? "true" : "false");
                return;
            case ValueKind.strVal:
                if (quoteStrings) buf.putChar('"');
                buf.putStr(strSlice(v.s));
                if (quoteStrings) buf.putChar('"');
                return;
            case ValueKind.arrVal:
                buf.putChar('[');
                foreach (i; 0 .. v.a.length)
                {
                    if (i > 0) buf.putStr(", ");
                    formatValueTo(buf, arrArena[v.a.offset + i], true);
                }
                buf.putChar(']');
                return;
        }
    }
}
