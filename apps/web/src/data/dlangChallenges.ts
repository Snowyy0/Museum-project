import type { DLangRunResult } from '../dlang/wasmBridge';

export interface DLangChallenge {
    id: string;
    number: number;
    title: string;
    concept: string;
    description: string;
    expectedPreview: string;
    starterCode: string;
    hint: string;
    solution: string;
    expectedLines: readonly string[];
    requiredSnippets?: readonly { token: string; reason: string }[];
}

export interface DLangSandboxPreset {
    id: string;
    label: string;
    code: string;
}

export interface VerificationResult {
    passed: boolean;
    message: string;
}

export const DLANG_CHALLENGES: readonly DLangChallenge[] = [
    {
        id: 'hello-world',
        number: 1,
        title: 'Hello World',
        concept: 'import std.stdio & writeln',
        description: 'Affiche exactement « Bonjour D ! » sur la console en utilisant la fonction standard writeln dans main().',
        expectedPreview: 'Bonjour D !',
        starterCode: `import std.stdio;\n\nvoid main()\n{\n    // Affiche "Bonjour D !" avec writeln\n    \n}\n`,
        hint: 'En D, std.stdio fournit writeln("Bonjour D !"); pour écrire une ligne sur la sortie standard.',
        solution: `import std.stdio;\n\nvoid main()\n{\n    writeln("Bonjour D !");\n}\n`,
        expectedLines: ['Bonjour D !'],
        requiredSnippets: [
            { token: 'writeln', reason: 'Utilise la fonction standard `writeln` du langage D.' }
        ]
    },
    {
        id: 'fizzbuzz',
        number: 2,
        title: 'FizzBuzz (1 à 15)',
        concept: 'foreach (i; 1 .. 16) & conditions',
        description: 'Parcours les entiers de 1 à 15 inclus avec foreach (i; 1 .. 16). Affiche « FizzBuzz » si divisible par 15, « Fizz » par 3, « Buzz » par 5, sinon le nombre i.',
        expectedPreview: '1, 2, Fizz, 4, Buzz, … FizzBuzz (15 lignes)',
        starterCode: `import std.stdio;\n\nvoid main()\n{\n    foreach (i; 1 .. 16)\n    {\n        // Complète les conditions FizzBuzz\n        writeln(i);\n    }\n}\n`,
        hint: 'Teste d’abord `i % 15 == 0`, puis `else if (i % 3 == 0)`, puis `else if (i % 5 == 0)`, et enfin `else writeln(i);`.',
        solution: `import std.stdio;\n\nvoid main()\n{\n    foreach (i; 1 .. 16)\n    {\n        if (i % 15 == 0) writeln("FizzBuzz");\n        else if (i % 3 == 0) writeln("Fizz");\n        else if (i % 5 == 0) writeln("Buzz");\n        else writeln(i);\n    }\n}\n`,
        expectedLines: [
            '1', '2', 'Fizz', '4', 'Buzz',
            'Fizz', '7', '8', 'Fizz', 'Buzz',
            '11', 'Fizz', '13', '14', 'FizzBuzz'
        ],
        requiredSnippets: [
            { token: 'foreach', reason: 'Utilise la boucle `foreach` idiomatique de D.' }
        ]
    },
    {
        id: 'fibonacci',
        number: 3,
        title: 'Suite de Fibonacci',
        concept: 'Fonctions typées & récursion',
        description: 'Complète la fonction `int fib(int n)` (avec fib(0) = 0 et fib(1) = 1) puis affiche les 10 premiers termes (pour i de 0 à 9), un par ligne.',
        expectedPreview: '0, 1, 1, 2, 3, 5, 8, 13, 21, 34',
        starterCode: `import std.stdio;\n\nint fib(int n)\n{\n    // Cas de base puis récursion\n    return 0;\n}\n\nvoid main()\n{\n    foreach (i; 0 .. 10)\n    {\n        writeln(fib(i));\n    }\n}\n`,
        hint: 'Ajoute `if (n <= 1) return n;` suivi de `return fib(n - 1) + fib(n - 2);`.',
        solution: `import std.stdio;\n\nint fib(int n)\n{\n    if (n <= 1) return n;\n    return fib(n - 1) + fib(n - 2);\n}\n\nvoid main()\n{\n    foreach (i; 0 .. 10)\n    {\n        writeln(fib(i));\n    }\n}\n`,
        expectedLines: ['0', '1', '1', '2', '3', '5', '8', '13', '21', '34'],
        requiredSnippets: [
            { token: 'fib(', reason: 'Définis et appelle la fonction `fib(int n)`.' }
        ]
    },
    {
        id: 'array-slices',
        number: 4,
        title: 'Slices de tableaux',
        concept: 'int[], [a .. b], $ et .length',
        description: 'À partir du tableau `nombres`, extrais le slice des indices 1 à 4 (`[20, 30, 40]`), affiche sa longueur (`.length`), affiche le slice, puis affiche les 2 derniers éléments grâce à `$` (`[50, 60]`).',
        expectedPreview: '3\n[20, 30, 40]\n[50, 60]',
        starterCode: `import std.stdio;\n\nvoid main()\n{\n    int[] nombres = [10, 20, 30, 40, 50, 60];\n    auto milieu = nombres[0 .. 1]; // Corrige les bornes\n    auto fin = nombres[0 .. $];    // Garde les 2 derniers\n\n    writeln(milieu.length);\n    writeln(milieu);\n    writeln(fin);\n}\n`,
        hint: 'En D, `[a .. b]` exclut `b` et `$` vaut la longueur : essaie `nombres[1 .. 4]` et `nombres[$ - 2 .. $]` (ou `nombres[4 .. $]`).',
        solution: `import std.stdio;\n\nvoid main()\n{\n    int[] nombres = [10, 20, 30, 40, 50, 60];\n    auto milieu = nombres[1 .. 4];\n    auto fin = nombres[$ - 2 .. $];\n\n    writeln(milieu.length);\n    writeln(milieu);\n    writeln(fin);\n}\n`,
        expectedLines: ['3', '[20, 30, 40]', '[50, 60]'],
        requiredSnippets: [
            { token: '..', reason: 'Utilise la syntaxe de slice `[a .. b]` de D.' },
            { token: '$', reason: 'Utilise le symbole `$` (fin de tableau) dans le second slice.' }
        ]
    },
    {
        id: 'ufcs-pipeline',
        number: 5,
        title: 'Pipeline UFCS',
        concept: 'Uniform Function Call Syntax',
        description: 'En D, `f(a, b)` peut s’écrire `a.f(b)`. Écris `doubler(int x)` et `ajouter(int x, int n)` puis calcule et affiche `17` en chaînant `5.doubler().ajouter(7)`.',
        expectedPreview: '17',
        starterCode: `import std.stdio;\n\nint doubler(int x)\n{\n    return x * 2;\n}\n\nint ajouter(int x, int n)\n{\n    // Retourne x + n\n    return x;\n}\n\nvoid main()\n{\n    // Chaîne 5 -> doubler -> ajouter(7) avec UFCS\n    auto resultat = 5;\n    writeln(resultat);\n}\n`,
        hint: 'Retourne `x + n` dans `ajouter`, puis écris `auto resultat = 5.doubler().ajouter(7);` (ou même `5.doubler().ajouter(7).writeln();`).',
        solution: `import std.stdio;\n\nint doubler(int x)\n{\n    return x * 2;\n}\n\nint ajouter(int x, int n)\n{\n    return x + n;\n}\n\nvoid main()\n{\n    auto resultat = 5.doubler().ajouter(7);\n    writeln(resultat);\n}\n`,
        expectedLines: ['17'],
        requiredSnippets: [
            { token: '.doubler(', reason: 'Appelle `doubler` en syntaxe UFCS (`.doubler()`).' },
            { token: '.ajouter(', reason: 'Chaîne `ajouter` en syntaxe UFCS (`.ajouter(7)`).' }
        ]
    },
    {
        id: 'string-manipulation',
        number: 6,
        title: 'Manipulation de chaînes',
        concept: 'Opérateur ~, .toUpper() & slices',
        description: 'Concatène `"langage"`, `" "` et `"D"` avec l’opérateur `~`, passe le résultat en majuscules (`.toUpper()`), affiche la phrase complète, puis le premier mot découpé (`[0 .. 7]`), puis sa `.length`.',
        expectedPreview: 'LANGAGE D\nLANGAGE\n9',
        starterCode: `import std.stdio;\n\nvoid main()\n{\n    string a = "langage";\n    string b = "D";\n    // Concatène avec ~ puis passe en majuscules\n    string phrase = a;\n\n    writeln(phrase);\n    writeln(phrase[0 .. 7]);\n    writeln(phrase.length);\n}\n`,
        hint: 'En D, la concaténation utilise `~` (pas `+`) : `string phrase = (a ~ " " ~ b).toUpper();`.',
        solution: `import std.stdio;\n\nvoid main()\n{\n    string a = "langage";\n    string b = "D";\n    string phrase = (a ~ " " ~ b).toUpper();\n\n    writeln(phrase);\n    writeln(phrase[0 .. 7]);\n    writeln(phrase.length);\n}\n`,
        expectedLines: ['LANGAGE D', 'LANGAGE', '9'],
        requiredSnippets: [
            { token: '~', reason: 'Utilise l’opérateur de concaténation `~` propre au langage D.' }
        ]
    }
];

export const DLANG_SANDBOX_PRESETS: readonly DLangSandboxPreset[] = [
    {
        id: 'ufcs-demo',
        label: 'Pipeline UFCS & slices',
        code: `import std.stdio;\n\nint carre(int x) { return x * x; }\n\nvoid main()\n{\n    int[] valeurs = [1, 2, 3, 4, 5];\n    writeln("Tableau : ", valeurs);\n    writeln("Somme   : ", valeurs.sum());\n    writeln("Inversé : ", valeurs.reverse());\n    writeln("UFCS    : 6.carre() = ", 6.carre());\n}\n`
    },
    {
        id: 'strings-demo',
        label: 'Chaînes, ~ et join()',
        code: `import std.stdio;\n\nvoid main()\n{\n    string[] mots = ["Rapide", "Sûr", "Expressif"];\n    string slogan = "Langage D : " ~ mots.join(" · ");\n    writeln(slogan);\n    writeln("Majuscules : ", slogan.toUpper());\n    writeln("Miroir     : ", "DLANG".reverse());\n}\n`
    },
    {
        id: 'primes-demo',
        label: 'Nombres premiers (< 40)',
        code: `import std.stdio;\n\nbool estPremier(int n)\n{\n    if (n < 2) return false;\n    for (int d = 2; d * d <= n; d++)\n    {\n        if (n % d == 0) return false;\n    }\n    return true;\n}\n\nvoid main()\n{\n    int[] premiers = [];\n    foreach (n; 2 .. 40)\n    {\n        if (n.estPremier()) premiers ~= n;\n    }\n    writeln("Premiers < 40 : ", premiers);\n    writeln("Total : ", premiers.length);\n}\n`
    }
];

function normalizeLines (stdout: string): string[]
{
    const trimmed = stdout.replace(/\r\n/g, '\n').trimEnd();
    if (trimmed.length === 0) return [];
    return trimmed.split('\n').map((line) => line.trimEnd());
}

/** Verify whether a visitor's D program satisfies a challenge's output & idiomatic checks. */
export function verifyChallenge (
    challenge: DLangChallenge,
    source: string,
    result: DLangRunResult
): VerificationResult
{
    if (!result.ok)
    {
        return {
            passed: false,
            message: `Erreur ligne ${result.errorLine} : ${result.error ?? 'échec d’exécution.'}`
        };
    }

    const actual = normalizeLines(result.stdout);
    const expected = challenge.expectedLines;

    if (actual.length !== expected.length)
    {
        return {
            passed: false,
            message: `Sortie incomplète : ${actual.length} ligne(s) affichée(s), ${expected.length} attendue(s).`
        };
    }

    for (let i = 0; i < expected.length; i++)
    {
        if (actual[i] !== expected[i])
        {
            return {
                passed: false,
                message: `Ligne ${i + 1} attendue : « ${expected[i]} », obtenue : « ${actual[i]} ».`
            };
        }
    }

    if (challenge.requiredSnippets)
    {
        for (const req of challenge.requiredSnippets)
        {
            if (!source.includes(req.token))
            {
                return {
                    passed: false,
                    message: `La sortie est bonne, mais pense à respecter la consigne : ${req.reason}`
                };
            }
        }
    }

    return {
        passed: true,
        message: `Défi ${challenge.number} validé par le moteur D/WASM (${result.steps} étapes) !`
    };
}
