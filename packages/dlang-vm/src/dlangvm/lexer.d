module dlangvm.lexer;

import dlangvm.containers;

enum TokenKind : ubyte
{
    eof,
    ident,
    intLit,
    doubleLit,
    stringLit,

    // Keywords
    kwImport,
    kwVoid,
    kwAuto,
    kwInt,
    kwDouble,
    kwString,
    kwBool,
    kwTrue,
    kwFalse,
    kwIf,
    kwElse,
    kwWhile,
    kwFor,
    kwForeach,
    kwReturn,
    kwBreak,
    kwContinue,

    // Punctuation & operators
    lParen,
    rParen,
    lBrace,
    rBrace,
    lBracket,
    rBracket,
    comma,
    semicolon,
    dot,
    dotDot,    // .. (D range & slicing)
    dollar,    // $  (D array/string length inside [])
    bang,      // !  (unary not & D template instantiation to!string)
    plus,
    minus,
    star,
    slash,
    percent,
    tilde,     // ~  (D concatenation)
    assign,
    plusAssign,
    minusAssign,
    starAssign,
    slashAssign,
    tildeAssign,
    plusPlus,
    minusMinus,
    eq,
    neq,
    lt,
    lte,
    gt,
    gte,
    andAnd,
    orOr,
    invalid
}

struct Token
{
    TokenKind kind = TokenKind.eof;
    uint start = 0;
    uint length = 0;
    uint line = 1;
    uint col = 1;
}

private struct KeywordEntry
{
    string word;
    TokenKind kind;
}

/** Compile-time keyword table. */
enum KeywordEntry[] KEYWORDS = [
    KeywordEntry("import", TokenKind.kwImport),
    KeywordEntry("void", TokenKind.kwVoid),
    KeywordEntry("auto", TokenKind.kwAuto),
    KeywordEntry("int", TokenKind.kwInt),
    KeywordEntry("long", TokenKind.kwInt),
    KeywordEntry("size_t", TokenKind.kwInt),
    KeywordEntry("double", TokenKind.kwDouble),
    KeywordEntry("float", TokenKind.kwDouble),
    KeywordEntry("string", TokenKind.kwString),
    KeywordEntry("bool", TokenKind.kwBool),
    KeywordEntry("true", TokenKind.kwTrue),
    KeywordEntry("false", TokenKind.kwFalse),
    KeywordEntry("if", TokenKind.kwIf),
    KeywordEntry("else", TokenKind.kwElse),
    KeywordEntry("while", TokenKind.kwWhile),
    KeywordEntry("for", TokenKind.kwFor),
    KeywordEntry("foreach", TokenKind.kwForeach),
    KeywordEntry("return", TokenKind.kwReturn),
    KeywordEntry("break", TokenKind.kwBreak),
    KeywordEntry("continue", TokenKind.kwContinue)
];

private TokenKind classifyIdent(const(char)[] text) pure nothrow @nogc @safe
{
    foreach (entry; KEYWORDS)
    {
        if (strEq(text, entry.word)) return entry.kind;
    }
    return TokenKind.ident;
}

enum size_t MAX_TOKENS = 4096;

struct LexResult
{
    bool ok = true;
    uint errorLine = 1;
    uint errorCol = 1;
    TextBuf!192 errorMsg;
}

struct Lexer
{
    const(char)[] src;
    size_t pos = 0;
    uint line = 1;
    uint col = 1;

    private char peek(size_t offset = 0) const pure nothrow @nogc @safe
    {
        if (pos + offset >= src.length) return '\0';
        return src[pos + offset];
    }

    private char advance() pure nothrow @nogc @safe
    {
        if (pos >= src.length) return '\0';
        char c = src[pos++];
        if (c == '\n')
        {
            line++;
            col = 1;
        }
        else
        {
            col++;
        }
        return c;
    }

    private void skipWhitespaceAndComments(ref LexResult res) pure nothrow @nogc @safe
    {
        while (pos < src.length)
        {
            char c = peek();
            if (isSpace(c))
            {
                advance();
                continue;
            }
            if (c == '/' && peek(1) == '/')
            {
                while (pos < src.length && peek() != '\n') advance();
                continue;
            }
            if (c == '/' && peek(1) == '*')
            {
                immutable uint startLine = line;
                immutable uint startCol = col;
                advance();
                advance();
                bool closed = false;
                while (pos < src.length)
                {
                    if (peek() == '*' && peek(1) == '/')
                    {
                        advance();
                        advance();
                        closed = true;
                        break;
                    }
                    advance();
                }
                if (!closed)
                {
                    res.ok = false;
                    res.errorLine = startLine;
                    res.errorCol = startCol;
                    res.errorMsg.putStr("Commentaire bloc /* ... */ non fermé.");
                    return;
                }
                continue;
            }
            break;
        }
    }

    LexResult tokenize(ref StaticPool!(Token, MAX_TOKENS) tokens) pure nothrow @nogc @safe
    {
        LexResult res;
        res.errorMsg.reset();
        tokens.reset();

        while (true)
        {
            skipWhitespaceAndComments(res);
            if (!res.ok) return res;

            if (pos >= src.length)
            {
                tokens.push(Token(TokenKind.eof, cast(uint) pos, 0, line, col));
                return res;
            }

            immutable uint tokStart = cast(uint) pos;
            immutable uint tokLine = line;
            immutable uint tokCol = col;
            char c = advance();

            Token tok;
            tok.start = tokStart;
            tok.line = tokLine;
            tok.col = tokCol;

            if (isAlpha(c))
            {
                while (pos < src.length && isIdentChar(peek())) advance();
                tok.length = cast(uint)(pos - tokStart);
                tok.kind = classifyIdent(src[tokStart .. pos]);
            }
            else if (isDigit(c))
            {
                bool isFloat = false;
                while (pos < src.length && (isDigit(peek()) || peek() == '_')) advance();
                if (peek() == '.' && isDigit(peek(1)))
                {
                    isFloat = true;
                    advance();
                    while (pos < src.length && (isDigit(peek()) || peek() == '_')) advance();
                }
                tok.length = cast(uint)(pos - tokStart);
                tok.kind = isFloat ? TokenKind.doubleLit : TokenKind.intLit;
            }
            else if (c == '"')
            {
                bool closed = false;
                while (pos < src.length)
                {
                    char sc = advance();
                    if (sc == '\\')
                    {
                        if (pos < src.length) advance();
                        continue;
                    }
                    if (sc == '"')
                    {
                        closed = true;
                        break;
                    }
                    if (sc == '\n') break;
                }
                if (!closed)
                {
                    res.ok = false;
                    res.errorLine = tokLine;
                    res.errorCol = tokCol;
                    res.errorMsg.putStr("Chaîne de caractères non fermée (guillemet \" manquant).");
                    return res;
                }
                tok.length = cast(uint)(pos - tokStart);
                tok.kind = TokenKind.stringLit;
            }
            else
            {
                switch (c)
                {
                    case '(': tok.kind = TokenKind.lParen; break;
                    case ')': tok.kind = TokenKind.rParen; break;
                    case '{': tok.kind = TokenKind.lBrace; break;
                    case '}': tok.kind = TokenKind.rBrace; break;
                    case '[': tok.kind = TokenKind.lBracket; break;
                    case ']': tok.kind = TokenKind.rBracket; break;
                    case ',': tok.kind = TokenKind.comma; break;
                    case ';': tok.kind = TokenKind.semicolon; break;
                    case '$': tok.kind = TokenKind.dollar; break;
                    case '%': tok.kind = TokenKind.percent; break;
                    case '.':
                        if (peek() == '.') { advance(); tok.kind = TokenKind.dotDot; }
                        else tok.kind = TokenKind.dot;
                        break;
                    case '+':
                        if (peek() == '+') { advance(); tok.kind = TokenKind.plusPlus; }
                        else if (peek() == '=') { advance(); tok.kind = TokenKind.plusAssign; }
                        else tok.kind = TokenKind.plus;
                        break;
                    case '-':
                        if (peek() == '-') { advance(); tok.kind = TokenKind.minusMinus; }
                        else if (peek() == '=') { advance(); tok.kind = TokenKind.minusAssign; }
                        else tok.kind = TokenKind.minus;
                        break;
                    case '*':
                        if (peek() == '=') { advance(); tok.kind = TokenKind.starAssign; }
                        else tok.kind = TokenKind.star;
                        break;
                    case '/':
                        if (peek() == '=') { advance(); tok.kind = TokenKind.slashAssign; }
                        else tok.kind = TokenKind.slash;
                        break;
                    case '~':
                        if (peek() == '=') { advance(); tok.kind = TokenKind.tildeAssign; }
                        else tok.kind = TokenKind.tilde;
                        break;
                    case '=':
                        if (peek() == '=') { advance(); tok.kind = TokenKind.eq; }
                        else tok.kind = TokenKind.assign;
                        break;
                    case '!':
                        if (peek() == '=') { advance(); tok.kind = TokenKind.neq; }
                        else tok.kind = TokenKind.bang;
                        break;
                    case '<':
                        if (peek() == '=') { advance(); tok.kind = TokenKind.lte; }
                        else tok.kind = TokenKind.lt;
                        break;
                    case '>':
                        if (peek() == '=') { advance(); tok.kind = TokenKind.gte; }
                        else tok.kind = TokenKind.gt;
                        break;
                    case '&':
                        if (peek() == '&') { advance(); tok.kind = TokenKind.andAnd; }
                        else
                        {
                            res.ok = false;
                            res.errorLine = tokLine;
                            res.errorCol = tokCol;
                            res.errorMsg.putStr("Opérateur '&' inattendu : utilisez '&&' pour le ET logique.");
                            return res;
                        }
                        break;
                    case '|':
                        if (peek() == '|') { advance(); tok.kind = TokenKind.orOr; }
                        else
                        {
                            res.ok = false;
                            res.errorLine = tokLine;
                            res.errorCol = tokCol;
                            res.errorMsg.putStr("Opérateur '|' inattendu : utilisez '||' pour le OU logique.");
                            return res;
                        }
                        break;
                    default:
                        res.ok = false;
                        res.errorLine = tokLine;
                        res.errorCol = tokCol;
                        res.errorMsg.putStr("Caractère inattendu : '");
                        res.errorMsg.putChar(c);
                        res.errorMsg.putStr("'.");
                        return res;
                }
                tok.length = cast(uint)(pos - tokStart);
            }

            if (tokens.push(tok) < 0)
            {
                res.ok = false;
                res.errorLine = tokLine;
                res.errorCol = tokCol;
                res.errorMsg.putStr("Programme trop long (limite de tokens atteinte).");
                return res;
            }
        }
    }
}
