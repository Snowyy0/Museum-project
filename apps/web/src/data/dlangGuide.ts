export interface DGuideLesson {
    id: string;
    step: number;
    badge: string;
    title: string;
    summary: string;
    points: readonly string[];
    exampleCode: string;
    tip: string;
}

export const DGUIDE_LESSONS: readonly DGuideLesson[] = [
    {
        id: 'basics',
        step: 1,
        badge: 'Bases & sortie',
        title: 'Structure d’un programme D',
        summary: 'Tout programme D commence par importer std.stdio et exécute la fonction void main().',
        points: [
            'import std.stdio; donne accès aux fonctions d’affichage.',
            'writeln(...) affiche une ou plusieurs valeurs suivies d’un retour à la ligne.',
            'Chaque instruction se termine par un point-virgule ;.'
        ],
        exampleCode: `import std.stdio;\n\nvoid main()\n{\n    writeln("Bienvenue sur D-Guide !");\n    writeln("Année : ", 2006);\n}\n`,
        tip: 'Tu peux tester chaque exemple de ce guide en direct sur le vrai moteur D/WASM.'
    },
    {
        id: 'variables-strings',
        step: 2,
        badge: 'Variables & chaînes',
        title: 'Inférence auto et opérateur ~',
        summary: 'En D, auto laisse le compilateur déduire le type, et l’opérateur ~ concatène les chaînes (jamais +).',
        points: [
            'Déclare des variables avec auto, int, double, bool ou string.',
            'Assemble deux chaînes avec ~ : "Langage " ~ "D".',
            'Accède à la longueur via .length et aux majuscules via .toUpper().'
        ],
        exampleCode: `import std.stdio;\n\nvoid main()\n{\n    auto nom = "langage";\n    string titre = (nom ~ " D").toUpper();\n    writeln(titre);\n    writeln("Longueur : ", titre.length);\n}\n`,
        tip: 'Retiens bien ~ : en D, + est réservé aux nombres pour éviter toute ambiguïté.'
    },
    {
        id: 'loops',
        step: 3,
        badge: 'Boucles & conditions',
        title: 'Boucle foreach (i; a .. b)',
        summary: 'D simplifie les boucles grâce à l’intervalle a .. b où la borne de fin b est exclue.',
        points: [
            'foreach (i; 1 .. 6) parcourt 1, 2, 3, 4 puis 5.',
            'Combine if, else if, else et le modulo % pour tester la divisibilité.',
            'foreach (x; tableau) parcourt directement chaque élément d’un tableau.'
        ],
        exampleCode: `import std.stdio;\n\nvoid main()\n{\n    foreach (i; 1 .. 6)\n    {\n        if (i % 2 == 0) writeln(i, " est pair");\n        else writeln(i, " est impair");\n    }\n}\n`,
        tip: 'Pour aller jusqu’à 15 inclus dans FizzBuzz, écris foreach (i; 1 .. 16).'
    },
    {
        id: 'functions-slices',
        step: 4,
        badge: 'Fonctions & slices',
        title: 'Fonctions typées, [a .. b] et $',
        summary: 'Les fonctions précisent leur type de retour et les tableaux se découpent en temps constant grâce aux slices.',
        points: [
            'Déclare une fonction ainsi : int carre(int x) { return x * x; }.',
            'Un slice arr[1 .. 4] extrait les indices 1, 2 et 3 sans recopier.',
            'Le symbole $ à l’intérieur des crochets représente la longueur du tableau.'
        ],
        exampleCode: `import std.stdio;\n\nint carre(int x) { return x * x; }\n\nvoid main()\n{\n    int[] nums = [10, 20, 30, 40, 50];\n    writeln("Slice [1..4] : ", nums[1 .. 4]);\n    writeln("2 derniers   : ", nums[$ - 2 .. $]);\n    writeln("carre(4)     : ", carre(4));\n}\n`,
        tip: 'Les slices marchent exactement pareil sur les tableaux et sur les chaînes de caractères !'
    },
    {
        id: 'ufcs',
        step: 5,
        badge: 'Signature de D',
        title: 'UFCS : chaîner tes fonctions',
        summary: 'Avec l’Uniform Function Call Syntax (UFCS), tout appel f(x, y) peut s’écrire x.f(y) de gauche à droite.',
        points: [
            'doubler(5) devient 5.doubler() — lisible comme un pipeline.',
            'On peut enchaîner plusieurs fonctions : 5.doubler().ajouter(7).',
            'Tu es maintenant prêt : ferme le guide pour arriver sur le bureau et ouvrir D-Studio !'
        ],
        exampleCode: `import std.stdio;\n\nint doubler(int x) { return x * 2; }\nint ajouter(int x, int n) { return x + n; }\n\nvoid main()\n{\n    auto res = 5.doubler().ajouter(7);\n    writeln("5 -> doubler -> +7 = ", res);\n}\n`,
        tip: 'Une fois sur le bureau, clique sur l’icône D-Studio.exe pour lancer les 6 défis !'
    }
];
