module dlangvm.ast;

import dlangvm.containers;
import dlangvm.lexer;

enum size_t MAX_EXPRS = 2048;
enum size_t MAX_STMTS = 1024;
enum size_t MAX_FUNCS = 64;
enum size_t MAX_INDEX_LIST = 2048;
enum size_t MAX_PARAMS = 8;

enum ExprKind : ubyte
{
    intLit,
    doubleLit,
    boolLit,
    stringLit,
    ident,
    dollar,       // $ inside index / slice brackets
    arrayLit,     // [e1, e2, ...]
    unary,        // -x, !x
    binary,       // a + b, a ~ b, a == b, ...
    assign,       // lhs = rhs, lhs += rhs, lhs ~= rhs
    postfixInc,   // x++, x--
    call,         // fn(args...) or to!string(x)
    member,       // obj.prop
    ufcsCall,     // obj.fn(args...)
    index,        // arr[i]
    slice         // arr[a .. b]
}

struct Expr
{
    ExprKind kind = ExprKind.intLit;
    uint line = 1;
    uint col = 1;

    long intVal = 0;
    double doubleVal = 0.0;
    bool boolVal = false;

    // Source span for identifiers, member names, template arg, or raw string literal
    uint textStart = 0;
    uint textLen = 0;

    // Optional D template argument (e.g. `string` in `to!string(x)`)
    uint tplStart = 0;
    uint tplLen = 0;

    TokenKind op = TokenKind.eof;
    int left = -1;
    int right = -1;
    int extra = -1;

    // Slice into AstArena.exprList for call arguments or array literal elements
    uint listStart = 0;
    uint listCount = 0;
}

enum StmtKind : ubyte
{
    empty,
    block,
    varDecl,
    exprStmt,
    ifStmt,
    whileStmt,
    forStmt,
    foreachRange, // foreach (i; a .. b) body
    foreachIter,  // foreach (x; arr) body
    returnStmt,
    breakStmt,
    continueStmt
}

struct Stmt
{
    StmtKind kind = StmtKind.empty;
    uint line = 1;
    uint col = 1;

    // Variable name for varDecl / foreach
    uint nameStart = 0;
    uint nameLen = 0;

    // Declared type hint (kwAuto, kwInt, kwDouble, kwString, kwBool) + array flag
    TokenKind typeHint = TokenKind.kwAuto;
    bool isArrayType = false;

    int expr1 = -1; // var init, if cond, while cond, for cond, foreach start/iterable, return val
    int expr2 = -1; // foreach range end, for step
    int stmt1 = -1; // thenBranch, loop body, for init
    int stmt2 = -1; // elseBranch, for body

    // Slice into AstArena.stmtList for blocks
    uint listStart = 0;
    uint listCount = 0;
}

struct ParamSpec
{
    uint nameStart = 0;
    uint nameLen = 0;
    TokenKind typeHint = TokenKind.kwAuto;
    bool isArray = false;
}

struct FuncDecl
{
    uint nameStart = 0;
    uint nameLen = 0;
    uint line = 1;
    uint col = 1;
    ParamSpec[MAX_PARAMS] params;
    uint paramCount = 0;
    int bodyStmt = -1;
}

struct AstArena
{
    StaticPool!(Expr, MAX_EXPRS) exprs;
    StaticPool!(Stmt, MAX_STMTS) stmts;
    StaticPool!(FuncDecl, MAX_FUNCS) funcs;
    StaticPool!(int, MAX_INDEX_LIST) exprList;
    StaticPool!(int, MAX_INDEX_LIST) stmtList;

    // Top-level statements (executed before main() if main() exists, or directly otherwise)
    uint topStmtStart = 0;
    uint topStmtCount = 0;

    void reset() pure nothrow @nogc @safe
    {
        exprs.reset();
        stmts.reset();
        funcs.reset();
        exprList.reset();
        stmtList.reset();
        topStmtStart = 0;
        topStmtCount = 0;
    }
}
