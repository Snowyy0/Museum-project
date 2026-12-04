module dlangvm.parser;

import dlangvm.containers;
import dlangvm.lexer;
import dlangvm.ast;

struct ParseResult
{
    bool ok = true;
    uint errorLine = 1;
    uint errorCol = 1;
    TextBuf!192 errorMsg;
}

struct Parser
{
    const(char)[] src;
    const(Token)[] tokens;
    AstArena* ast;
    size_t pos = 0;
    ParseResult result;

    private Token cur() const pure nothrow @nogc @safe
    {
        if (pos >= tokens.length) return Token(TokenKind.eof, cast(uint) src.length, 0, 1, 1);
        return tokens[pos];
    }

    private Token look(size_t offset) const pure nothrow @nogc @safe
    {
        if (pos + offset >= tokens.length) return Token(TokenKind.eof, cast(uint) src.length, 0, 1, 1);
        return tokens[pos + offset];
    }

    private Token advance() pure nothrow @nogc @safe
    {
        Token t = cur();
        if (pos + 1 < tokens.length) pos++;
        return t;
    }

    private bool check(TokenKind k) const pure nothrow @nogc @safe
    {
        return cur().kind == k;
    }

    private bool match(TokenKind k) pure nothrow @nogc @safe
    {
        if (check(k))
        {
            advance();
            return true;
        }
        return false;
    }

    private void fail(Token tok, const(char)[] msg) pure nothrow @nogc @safe
    {
        if (!result.ok) return;
        result.ok = false;
        result.errorLine = tok.line;
        result.errorCol = tok.col;
        result.errorMsg.reset();
        result.errorMsg.putStr(msg);
    }

    private bool expect(TokenKind k, const(char)[] msg) pure nothrow @nogc @safe
    {
        if (check(k))
        {
            advance();
            return true;
        }
        fail(cur(), msg);
        return false;
    }

    private bool isTypeKeyword(TokenKind k) const pure nothrow @nogc @safe
    {
        return k == TokenKind.kwVoid || k == TokenKind.kwAuto || k == TokenKind.kwInt
            || k == TokenKind.kwDouble || k == TokenKind.kwString || k == TokenKind.kwBool;
    }

    private bool parseTypeSpec(out TokenKind typeKind, out bool isArray) pure nothrow @nogc @safe
    {
        typeKind = cur().kind;
        isArray = false;
        if (!isTypeKeyword(typeKind)) return false;
        advance();
        if (check(TokenKind.lBracket) && look(1).kind == TokenKind.rBracket)
        {
            advance();
            advance();
            isArray = true;
        }
        return true;
    }

    /** Look ahead to check whether current position starts a function declaration: Type Name ( ... ) { */
    private bool isFuncDeclAhead() const pure nothrow @nogc @safe
    {
        if (!isTypeKeyword(cur().kind)) return false;
        size_t i = 1;
        if (look(i).kind == TokenKind.lBracket && look(i + 1).kind == TokenKind.rBracket)
        {
            i += 2;
        }
        return look(i).kind == TokenKind.ident && look(i + 1).kind == TokenKind.lParen;
    }

    private bool isVarDeclAhead() const pure nothrow @nogc @safe
    {
        if (!isTypeKeyword(cur().kind) || cur().kind == TokenKind.kwVoid) return false;
        size_t i = 1;
        if (look(i).kind == TokenKind.lBracket && look(i + 1).kind == TokenKind.rBracket)
        {
            i += 2;
        }
        return look(i).kind == TokenKind.ident && look(i + 1).kind != TokenKind.lParen;
    }

    ParseResult parseProgram() pure nothrow @nogc @safe
    {
        result.ok = true;
        result.errorMsg.reset();

        int[256] topStmts;
        uint topCount = 0;

        while (!check(TokenKind.eof) && result.ok)
        {
            if (match(TokenKind.kwImport))
            {
                parseImport();
                continue;
            }
            if (isFuncDeclAhead())
            {
                parseFuncDecl();
                continue;
            }
            int st = parseStmt();
            if (!result.ok) break;
            if (st >= 0 && topCount < topStmts.length)
            {
                topStmts[topCount++] = st;
            }
        }

        if (result.ok)
        {
            ast.topStmtStart = cast(uint) ast.stmtList.length;
            ast.topStmtCount = topCount;
            foreach (i; 0 .. topCount)
            {
                if (ast.stmtList.push(topStmts[i]) < 0)
                {
                    fail(cur(), "Programme trop volumineux (limite d'instructions dépassée).");
                    break;
                }
            }
        }
        return result;
    }

    /** Parse `import std.stdio;` or `import std.stdio, std.string;` (accepted cleanly as no-op). */
    private void parseImport() pure nothrow @nogc @safe
    {
        while (result.ok)
        {
            if (!expect(TokenKind.ident, "Nom de module attendu après 'import'.")) return;
            while (match(TokenKind.dot))
            {
                if (!expect(TokenKind.ident, "Identifiant de sous-module attendu après '.'.")) return;
            }
            if (!match(TokenKind.comma)) break;
        }
        expect(TokenKind.semicolon, "Point-virgule ';' attendu à la fin de l'instruction 'import'.");
    }

    private void parseFuncDecl() pure nothrow @nogc @safe
    {
        TokenKind retType;
        bool retArr;
        parseTypeSpec(retType, retArr);

        Token nameTok = cur();
        if (!expect(TokenKind.ident, "Nom de fonction attendu.")) return;
        if (!expect(TokenKind.lParen, "Parenthèse '(' attendue après le nom de la fonction.")) return;

        FuncDecl fn;
        fn.nameStart = nameTok.start;
        fn.nameLen = nameTok.length;
        fn.line = nameTok.line;
        fn.col = nameTok.col;
        fn.paramCount = 0;

        if (!check(TokenKind.rParen))
        {
            while (result.ok)
            {
                if (fn.paramCount >= MAX_PARAMS)
                {
                    fail(cur(), "Trop de paramètres dans la fonction (maximum 8).");
                    return;
                }
                TokenKind pType;
                bool pArr;
                if (!parseTypeSpec(pType, pArr))
                {
                    fail(cur(), "Type de paramètre attendu (ex. int, string, auto).");
                    return;
                }
                Token pName = cur();
                if (!expect(TokenKind.ident, "Nom de paramètre attendu.")) return;

                ParamSpec ps;
                ps.nameStart = pName.start;
                ps.nameLen = pName.length;
                ps.typeHint = pType;
                ps.isArray = pArr;
                fn.params[fn.paramCount++] = ps;

                if (!match(TokenKind.comma)) break;
            }
        }
        if (!expect(TokenKind.rParen, "Parenthèse ')' attendue après les paramètres.")) return;
        if (!check(TokenKind.lBrace))
        {
            fail(cur(), "Accolade '{' attendue pour le corps de la fonction.");
            return;
        }
        fn.bodyStmt = parseBlock();
        if (!result.ok) return;

        if (ast.funcs.push(fn) < 0)
        {
            fail(nameTok, "Trop de fonctions définies (limite atteinte).");
        }
    }

    private int addStmt(Stmt s) pure nothrow @nogc @safe
    {
        int idx = ast.stmts.push(s);
        if (idx < 0)
        {
            fail(cur(), "Programme trop complexe (limite d'instructions AST atteinte).");
        }
        return idx;
    }

    private int addExpr(Expr e) pure nothrow @nogc @safe
    {
        int idx = ast.exprs.push(e);
        if (idx < 0)
        {
            fail(cur(), "Programme trop complexe (limite d'expressions AST atteinte).");
        }
        return idx;
    }

    private int parseBlock() pure nothrow @nogc @safe
    {
        Token brace = cur();
        if (!expect(TokenKind.lBrace, "Accolade '{' attendue.")) return -1;

        int[256] localStmts;
        uint count = 0;
        while (!check(TokenKind.rBrace) && !check(TokenKind.eof) && result.ok)
        {
            if (match(TokenKind.kwImport))
            {
                parseImport();
                continue;
            }
            int st = parseStmt();
            if (!result.ok) return -1;
            if (st >= 0 && count < localStmts.length)
            {
                localStmts[count++] = st;
            }
        }
        if (!expect(TokenKind.rBrace, "Accolade fermante '}' attendue.")) return -1;

        Stmt blk;
        blk.kind = StmtKind.block;
        blk.line = brace.line;
        blk.col = brace.col;
        blk.listStart = cast(uint) ast.stmtList.length;
        blk.listCount = count;
        foreach (i; 0 .. count)
        {
            if (ast.stmtList.push(localStmts[i]) < 0)
            {
                fail(brace, "Bloc trop volumineux (limite atteinte).");
                return -1;
            }
        }
        return addStmt(blk);
    }

    private int parseStmt() pure nothrow @nogc @safe
    {
        if (match(TokenKind.semicolon))
        {
            Stmt s;
            s.kind = StmtKind.empty;
            return addStmt(s);
        }
        if (check(TokenKind.lBrace)) return parseBlock();
        if (check(TokenKind.kwIf)) return parseIf();
        if (check(TokenKind.kwWhile)) return parseWhile();
        if (check(TokenKind.kwFor)) return parseFor();
        if (check(TokenKind.kwForeach)) return parseForeach();
        if (check(TokenKind.kwReturn)) return parseReturn();
        if (check(TokenKind.kwBreak))
        {
            Token t = advance();
            expect(TokenKind.semicolon, "Point-virgule ';' attendu après 'break'.");
            Stmt s;
            s.kind = StmtKind.breakStmt;
            s.line = t.line;
            s.col = t.col;
            return addStmt(s);
        }
        if (check(TokenKind.kwContinue))
        {
            Token t = advance();
            expect(TokenKind.semicolon, "Point-virgule ';' attendu après 'continue'.");
            Stmt s;
            s.kind = StmtKind.continueStmt;
            s.line = t.line;
            s.col = t.col;
            return addStmt(s);
        }
        if (isVarDeclAhead())
        {
            int vd = parseVarDecl(true);
            return vd;
        }

        Token startTok = cur();
        int ex = parseExpr();
        if (!result.ok) return -1;
        expect(TokenKind.semicolon, "Point-virgule ';' attendu à la fin de l'instruction.");
        Stmt s;
        s.kind = StmtKind.exprStmt;
        s.line = startTok.line;
        s.col = startTok.col;
        s.expr1 = ex;
        return addStmt(s);
    }

    private int parseVarDecl(bool requireSemicolon) pure nothrow @nogc @safe
    {
        Token startTok = cur();
        TokenKind tKind;
        bool isArr;
        parseTypeSpec(tKind, isArr);

        Token nameTok = cur();
        if (!expect(TokenKind.ident, "Nom de variable attendu.")) return -1;

        int initExpr = -1;
        if (match(TokenKind.assign))
        {
            initExpr = parseExpr();
            if (!result.ok) return -1;
        }
        if (requireSemicolon)
        {
            expect(TokenKind.semicolon, "Point-virgule ';' attendu après la déclaration de variable.");
        }

        Stmt s;
        s.kind = StmtKind.varDecl;
        s.line = startTok.line;
        s.col = startTok.col;
        s.nameStart = nameTok.start;
        s.nameLen = nameTok.length;
        s.typeHint = tKind;
        s.isArrayType = isArr;
        s.expr1 = initExpr;
        return addStmt(s);
    }

    private int parseIf() pure nothrow @nogc @safe
    {
        Token tok = advance();
        if (!expect(TokenKind.lParen, "Parenthèse '(' attendue après 'if'.")) return -1;
        int cond = parseExpr();
        if (!result.ok) return -1;
        if (!expect(TokenKind.rParen, "Parenthèse ')' attendue après la condition 'if'.")) return -1;
        int thenBr = parseStmt();
        if (!result.ok) return -1;
        int elseBr = -1;
        if (match(TokenKind.kwElse))
        {
            elseBr = parseStmt();
            if (!result.ok) return -1;
        }
        Stmt s;
        s.kind = StmtKind.ifStmt;
        s.line = tok.line;
        s.col = tok.col;
        s.expr1 = cond;
        s.stmt1 = thenBr;
        s.stmt2 = elseBr;
        return addStmt(s);
    }

    private int parseWhile() pure nothrow @nogc @safe
    {
        Token tok = advance();
        if (!expect(TokenKind.lParen, "Parenthèse '(' attendue après 'while'.")) return -1;
        int cond = parseExpr();
        if (!result.ok) return -1;
        if (!expect(TokenKind.rParen, "Parenthèse ')' attendue après la condition 'while'.")) return -1;
        int bodyS = parseStmt();
        if (!result.ok) return -1;
        Stmt s;
        s.kind = StmtKind.whileStmt;
        s.line = tok.line;
        s.col = tok.col;
        s.expr1 = cond;
        s.stmt1 = bodyS;
        return addStmt(s);
    }

    private int parseFor() pure nothrow @nogc @safe
    {
        Token tok = advance();
        if (!expect(TokenKind.lParen, "Parenthèse '(' attendue après 'for'.")) return -1;

        int initS = -1;
        if (!check(TokenKind.semicolon))
        {
            if (isVarDeclAhead())
            {
                initS = parseVarDecl(false);
            }
            else
            {
                int e = parseExpr();
                if (!result.ok) return -1;
                Stmt es;
                es.kind = StmtKind.exprStmt;
                es.line = tok.line;
                es.col = tok.col;
                es.expr1 = e;
                initS = addStmt(es);
            }
        }
        if (!expect(TokenKind.semicolon, "Point-virgule ';' attendu dans la boucle 'for'.")) return -1;

        int condE = -1;
        if (!check(TokenKind.semicolon))
        {
            condE = parseExpr();
            if (!result.ok) return -1;
        }
        if (!expect(TokenKind.semicolon, "Second point-virgule ';' attendu dans la boucle 'for'.")) return -1;

        int stepE = -1;
        if (!check(TokenKind.rParen))
        {
            stepE = parseExpr();
            if (!result.ok) return -1;
        }
        if (!expect(TokenKind.rParen, "Parenthèse ')' attendue après l'en-tête 'for'.")) return -1;

        int bodyS = parseStmt();
        if (!result.ok) return -1;

        Stmt s;
        s.kind = StmtKind.forStmt;
        s.line = tok.line;
        s.col = tok.col;
        s.stmt1 = initS;
        s.expr1 = condE;
        s.expr2 = stepE;
        s.stmt2 = bodyS;
        return addStmt(s);
    }

    /** Parse D's iconic `foreach (i; 0 .. 10)` and `foreach (x; arr)` (with optional type annotation). */
    private int parseForeach() pure nothrow @nogc @safe
    {
        Token tok = advance();
        if (!expect(TokenKind.lParen, "Parenthèse '(' attendue après 'foreach'.")) return -1;

        // Optional variable type like `foreach (int i; 0 .. 10)`
        if (isTypeKeyword(cur().kind))
        {
            TokenKind dummyT;
            bool dummyA;
            parseTypeSpec(dummyT, dummyA);
        }

        Token varTok = cur();
        if (!expect(TokenKind.ident, "Nom de variable attendu dans 'foreach'.")) return -1;
        if (!expect(TokenKind.semicolon, "Point-virgule ';' attendu dans 'foreach (var; ...)' .")) return -1;

        int firstE = parseExpr();
        if (!result.ok) return -1;

        bool isRange = false;
        int secondE = -1;
        if (match(TokenKind.dotDot))
        {
            isRange = true;
            secondE = parseExpr();
            if (!result.ok) return -1;
        }

        if (!expect(TokenKind.rParen, "Parenthèse ')' attendue après l'en-tête 'foreach'.")) return -1;
        int bodyS = parseStmt();
        if (!result.ok) return -1;

        Stmt s;
        s.kind = isRange ? StmtKind.foreachRange : StmtKind.foreachIter;
        s.line = tok.line;
        s.col = tok.col;
        s.nameStart = varTok.start;
        s.nameLen = varTok.length;
        s.expr1 = firstE;
        s.expr2 = secondE;
        s.stmt1 = bodyS;
        return addStmt(s);
    }

    private int parseReturn() pure nothrow @nogc @safe
    {
        Token tok = advance();
        int val = -1;
        if (!check(TokenKind.semicolon))
        {
            val = parseExpr();
            if (!result.ok) return -1;
        }
        expect(TokenKind.semicolon, "Point-virgule ';' attendu après 'return'.");
        Stmt s;
        s.kind = StmtKind.returnStmt;
        s.line = tok.line;
        s.col = tok.col;
        s.expr1 = val;
        return addStmt(s);
    }

    // ---- Expressions ----

    private int parseExpr() pure nothrow @nogc @safe
    {
        return parseAssign();
    }

    private bool isAssignOp(TokenKind k) const pure nothrow @nogc @safe
    {
        return k == TokenKind.assign || k == TokenKind.plusAssign || k == TokenKind.minusAssign
            || k == TokenKind.starAssign || k == TokenKind.slashAssign || k == TokenKind.tildeAssign;
    }

    private int parseAssign() pure nothrow @nogc @safe
    {
        int lhs = parseOr();
        if (!result.ok) return -1;
        if (isAssignOp(cur().kind))
        {
            Token op = advance();
            int rhs = parseAssign();
            if (!result.ok) return -1;
            Expr e;
            e.kind = ExprKind.assign;
            e.line = op.line;
            e.col = op.col;
            e.op = op.kind;
            e.left = lhs;
            e.right = rhs;
            return addExpr(e);
        }
        return lhs;
    }

    private int parseOr() pure nothrow @nogc @safe
    {
        int lhs = parseAnd();
        while (check(TokenKind.orOr) && result.ok)
        {
            Token op = advance();
            int rhs = parseAnd();
            Expr e;
            e.kind = ExprKind.binary;
            e.line = op.line;
            e.col = op.col;
            e.op = op.kind;
            e.left = lhs;
            e.right = rhs;
            lhs = addExpr(e);
        }
        return lhs;
    }

    private int parseAnd() pure nothrow @nogc @safe
    {
        int lhs = parseEquality();
        while (check(TokenKind.andAnd) && result.ok)
        {
            Token op = advance();
            int rhs = parseEquality();
            Expr e;
            e.kind = ExprKind.binary;
            e.line = op.line;
            e.col = op.col;
            e.op = op.kind;
            e.left = lhs;
            e.right = rhs;
            lhs = addExpr(e);
        }
        return lhs;
    }

    private int parseEquality() pure nothrow @nogc @safe
    {
        int lhs = parseComparison();
        while ((check(TokenKind.eq) || check(TokenKind.neq)) && result.ok)
        {
            Token op = advance();
            int rhs = parseComparison();
            Expr e;
            e.kind = ExprKind.binary;
            e.line = op.line;
            e.col = op.col;
            e.op = op.kind;
            e.left = lhs;
            e.right = rhs;
            lhs = addExpr(e);
        }
        return lhs;
    }

    private int parseComparison() pure nothrow @nogc @safe
    {
        int lhs = parseAdditive();
        while ((check(TokenKind.lt) || check(TokenKind.lte) || check(TokenKind.gt) || check(TokenKind.gte)) && result.ok)
        {
            Token op = advance();
            int rhs = parseAdditive();
            Expr e;
            e.kind = ExprKind.binary;
            e.line = op.line;
            e.col = op.col;
            e.op = op.kind;
            e.left = lhs;
            e.right = rhs;
            lhs = addExpr(e);
        }
        return lhs;
    }

    private int parseAdditive() pure nothrow @nogc @safe
    {
        int lhs = parseMultiplicative();
        while ((check(TokenKind.plus) || check(TokenKind.minus) || check(TokenKind.tilde)) && result.ok)
        {
            Token op = advance();
            int rhs = parseMultiplicative();
            Expr e;
            e.kind = ExprKind.binary;
            e.line = op.line;
            e.col = op.col;
            e.op = op.kind;
            e.left = lhs;
            e.right = rhs;
            lhs = addExpr(e);
        }
        return lhs;
    }

    private int parseMultiplicative() pure nothrow @nogc @safe
    {
        int lhs = parseUnary();
        while ((check(TokenKind.star) || check(TokenKind.slash) || check(TokenKind.percent)) && result.ok)
        {
            Token op = advance();
            int rhs = parseUnary();
            Expr e;
            e.kind = ExprKind.binary;
            e.line = op.line;
            e.col = op.col;
            e.op = op.kind;
            e.left = lhs;
            e.right = rhs;
            lhs = addExpr(e);
        }
        return lhs;
    }

    private int parseUnary() pure nothrow @nogc @safe
    {
        if (check(TokenKind.minus) || check(TokenKind.bang))
        {
            Token op = advance();
            int operand = parseUnary();
            Expr e;
            e.kind = ExprKind.unary;
            e.line = op.line;
            e.col = op.col;
            e.op = op.kind;
            e.left = operand;
            return addExpr(e);
        }
        return parsePostfix();
    }

    private bool parseArgList(out uint listStart, out uint listCount) pure nothrow @nogc @safe
    {
        listStart = 0;
        listCount = 0;
        if (!expect(TokenKind.lParen, "Parenthèse '(' attendue.")) return false;

        int[16] args;
        uint count = 0;
        if (!check(TokenKind.rParen))
        {
            while (result.ok)
            {
                if (count >= args.length)
                {
                    fail(cur(), "Trop d'arguments dans l'appel de fonction (maximum 16).");
                    return false;
                }
                int a = parseExpr();
                if (!result.ok) return false;
                args[count++] = a;
                if (!match(TokenKind.comma)) break;
            }
        }
        if (!expect(TokenKind.rParen, "Parenthèse ')' attendue après les arguments.")) return false;

        listStart = cast(uint) ast.exprList.length;
        listCount = count;
        foreach (i; 0 .. count)
        {
            if (ast.exprList.push(args[i]) < 0)
            {
                fail(cur(), "Limite de liste d'arguments dépassée.");
                return false;
            }
        }
        return true;
    }

    private int parsePostfix() pure nothrow @nogc @safe
    {
        int expr = parsePrimary();
        if (!result.ok) return -1;

        while (result.ok)
        {
            // Direct call: fn(args...)
            if (check(TokenKind.lParen))
            {
                Token lp = cur();
                uint start, count;
                if (!parseArgList(start, count)) return -1;
                Expr call;
                call.kind = ExprKind.call;
                call.line = lp.line;
                call.col = lp.col;
                call.left = expr;
                call.listStart = start;
                call.listCount = count;
                expr = addExpr(call);
                continue;
            }

            // D template call: to!string(x) or to!int(x)
            if (check(TokenKind.bang) && (isTypeKeyword(look(1).kind) || look(1).kind == TokenKind.ident) && look(2).kind == TokenKind.lParen)
            {
                Token bangTok = advance();
                Token tplTok = advance();
                uint start, count;
                if (!parseArgList(start, count)) return -1;
                Expr call;
                call.kind = ExprKind.call;
                call.line = bangTok.line;
                call.col = bangTok.col;
                call.left = expr;
                call.tplStart = tplTok.start;
                call.tplLen = tplTok.length;
                call.listStart = start;
                call.listCount = count;
                expr = addExpr(call);
                continue;
            }

            // Member access or UFCS call: x.length, x.toUpper(), x.doubler().ajouter(7), x.to!string()
            if (match(TokenKind.dot))
            {
                Token nameTok = cur();
                if (!expect(TokenKind.ident, "Nom de propriété ou fonction UFCS attendu après '.'.")) return -1;

                uint tplS = 0;
                uint tplL = 0;
                if (check(TokenKind.bang) && (isTypeKeyword(look(1).kind) || look(1).kind == TokenKind.ident))
                {
                    advance();
                    Token tt = advance();
                    tplS = tt.start;
                    tplL = tt.length;
                }

                if (check(TokenKind.lParen))
                {
                    uint start, count;
                    if (!parseArgList(start, count)) return -1;
                    Expr ufcs;
                    ufcs.kind = ExprKind.ufcsCall;
                    ufcs.line = nameTok.line;
                    ufcs.col = nameTok.col;
                    ufcs.left = expr;
                    ufcs.textStart = nameTok.start;
                    ufcs.textLen = nameTok.length;
                    ufcs.tplStart = tplS;
                    ufcs.tplLen = tplL;
                    ufcs.listStart = start;
                    ufcs.listCount = count;
                    expr = addExpr(ufcs);
                }
                else
                {
                    Expr mem;
                    mem.kind = ExprKind.member;
                    mem.line = nameTok.line;
                    mem.col = nameTok.col;
                    mem.left = expr;
                    mem.textStart = nameTok.start;
                    mem.textLen = nameTok.length;
                    mem.tplStart = tplS;
                    mem.tplLen = tplL;
                    expr = addExpr(mem);
                }
                continue;
            }

            // Indexing arr[i] or D slicing arr[a .. b]
            if (match(TokenKind.lBracket))
            {
                Token br = cur();
                int first = parseExpr();
                if (!result.ok) return -1;
                if (match(TokenKind.dotDot))
                {
                    int second = parseExpr();
                    if (!result.ok) return -1;
                    if (!expect(TokenKind.rBracket, "Crochet fermant ']' attendu après le slice.")) return -1;
                    Expr sl;
                    sl.kind = ExprKind.slice;
                    sl.line = br.line;
                    sl.col = br.col;
                    sl.left = expr;
                    sl.right = first;
                    sl.extra = second;
                    expr = addExpr(sl);
                }
                else
                {
                    if (!expect(TokenKind.rBracket, "Crochet fermant ']' attendu.")) return -1;
                    Expr ix;
                    ix.kind = ExprKind.index;
                    ix.line = br.line;
                    ix.col = br.col;
                    ix.left = expr;
                    ix.right = first;
                    expr = addExpr(ix);
                }
                continue;
            }

            // Postfix ++ / --
            if (check(TokenKind.plusPlus) || check(TokenKind.minusMinus))
            {
                Token op = advance();
                Expr inc;
                inc.kind = ExprKind.postfixInc;
                inc.line = op.line;
                inc.col = op.col;
                inc.op = op.kind;
                inc.left = expr;
                expr = addExpr(inc);
                continue;
            }

            break;
        }
        return expr;
    }

    private int parsePrimary() pure nothrow @nogc @safe
    {
        Token tok = cur();
        if (tok.kind == TokenKind.intLit)
        {
            advance();
            long val;
            parseIntSlice(src[tok.start .. tok.start + tok.length], val);
            Expr e;
            e.kind = ExprKind.intLit;
            e.line = tok.line;
            e.col = tok.col;
            e.intVal = val;
            return addExpr(e);
        }
        if (tok.kind == TokenKind.doubleLit)
        {
            advance();
            Expr e;
            e.kind = ExprKind.doubleLit;
            e.line = tok.line;
            e.col = tok.col;
            e.doubleVal = parseDoubleSlice(src[tok.start .. tok.start + tok.length]);
            return addExpr(e);
        }
        if (tok.kind == TokenKind.kwTrue || tok.kind == TokenKind.kwFalse)
        {
            advance();
            Expr e;
            e.kind = ExprKind.boolLit;
            e.line = tok.line;
            e.col = tok.col;
            e.boolVal = (tok.kind == TokenKind.kwTrue);
            return addExpr(e);
        }
        if (tok.kind == TokenKind.stringLit)
        {
            advance();
            Expr e;
            e.kind = ExprKind.stringLit;
            e.line = tok.line;
            e.col = tok.col;
            e.textStart = tok.start;
            e.textLen = tok.length;
            return addExpr(e);
        }
        if (tok.kind == TokenKind.ident)
        {
            advance();
            Expr e;
            e.kind = ExprKind.ident;
            e.line = tok.line;
            e.col = tok.col;
            e.textStart = tok.start;
            e.textLen = tok.length;
            return addExpr(e);
        }
        if (tok.kind == TokenKind.dollar)
        {
            advance();
            Expr e;
            e.kind = ExprKind.dollar;
            e.line = tok.line;
            e.col = tok.col;
            return addExpr(e);
        }
        if (tok.kind == TokenKind.lParen)
        {
            advance();
            int inner = parseExpr();
            if (!result.ok) return -1;
            expect(TokenKind.rParen, "Parenthèse fermante ')' attendue.");
            return inner;
        }
        if (tok.kind == TokenKind.lBracket)
        {
            advance();
            int[64] elems;
            uint count = 0;
            if (!check(TokenKind.rBracket))
            {
                while (result.ok)
                {
                    if (count >= elems.length)
                    {
                        fail(cur(), "Tableau littéral trop long (maximum 64 éléments).");
                        return -1;
                    }
                    int el = parseExpr();
                    if (!result.ok) return -1;
                    elems[count++] = el;
                    if (!match(TokenKind.comma)) break;
                    if (check(TokenKind.rBracket)) break; // trailing comma
                }
            }
            if (!expect(TokenKind.rBracket, "Crochet fermant ']' attendu à la fin du tableau.")) return -1;

            Expr arr;
            arr.kind = ExprKind.arrayLit;
            arr.line = tok.line;
            arr.col = tok.col;
            arr.listStart = cast(uint) ast.exprList.length;
            arr.listCount = count;
            foreach (i; 0 .. count)
            {
                if (ast.exprList.push(elems[i]) < 0)
                {
                    fail(tok, "Limite de liste d'éléments dépassée.");
                    return -1;
                }
            }
            return addExpr(arr);
        }

        fail(tok, "Expression attendue.");
        return -1;
    }
}
