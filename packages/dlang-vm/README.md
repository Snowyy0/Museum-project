# `@musea/dlang-vm` — D-in-D Interpreter (WebAssembly)

Implémentation en **langage D (`dlang.org`)** d'un interpréteur complet (lexer, parseur récursif descendant, AST en arène plate et machine virtuelle) compilé vers **WebAssembly (`wasm32-unknown-unknown-wasm`)** via **LDC2 (`-betterC`)**.

Réalisé pour le défi **« Programmez en langage D, c'est la vie ! » (SMAO#LAB)** dans le cadre de **MUSEA 2046**.

## Fonctionnalités du langage D mises en œuvre dans le code source
- **CTFE (Compile-Time Function Execution)** : génération de la table de classification ASCII `CHAR_TABLE` à la compilation (`containers.d`).
- **Templates & conteneurs génériques sans GC** : `StaticPool(T, size_t Capacity)` et `TextBuf(size_t Capacity)` (`containers.d`).
- **Attributs de sûreté D** : `pure`, `nothrow`, `@nogc`, `@safe`, `final switch` et contrats `in (...)`.
- **Slices & arènes plates** : découpage en temps constant `O(1)` (`arr[a .. b]`, `str[a .. b]`, `$`) sans fragmentation mémoire.
- **UFCS (Uniform Function Call Syntax)** : supporté dans le langage interprété (`5.doubler().ajouter(7)`, `phrase.toUpper()`, `mots.join(", ")`).

## Recompiler le module `.wasm`
```bash
node packages/dlang-vm/build-wasm.mjs
```
Le binaire généré `apps/web/public/dlang-vm.wasm` est autonome (zéro import externe, zéro dépendance CDN) et directement chargé par `D-Studio.exe` dans l'ordinateur rétro de l'aile `2006–2015`.
