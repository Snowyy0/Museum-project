export function KeysHelp ({ scene }: { scene: 'explore' | 'roulette' })
{
    return (
        <dl className="keys">
            {scene === 'explore' && <>
                <dt><kbd>←</kbd><kbd>↑</kbd><kbd>→</kbd><kbd>↓</kbd> <kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> <kbd>W</kbd><kbd>A</kbd></dt><dd>Marcher</dd>
                <dt><kbd>Maj</kbd></dt><dd>Courir en marchant</dd>
                <dt><kbd>E</kbd> <kbd>Entrée</kbd> <kbd>Espace</kbd></dt><dd>Interagir avec ce qui est proche</dd>
                <dt><kbd>1</kbd>–<kbd>4</kbd></dt><dd>Hall : entrer directement par une porte</dd>
                <dt>Clic</dt><dd>Marcher vers un point ou utiliser un objet</dd>
            </>}
            {scene === 'roulette' && <>
                <dt><kbd>Espace</kbd> <kbd>Entrée</kbd> <kbd>E</kbd></dt><dd>Lancer la bille (après avoir misé sur le tapis)</dd>
                <dt><kbd>N</kbd></dt><dd>Vrai ou Bluff : nouvelle donne</dd>
                <dt><kbd>V</kbd> / <kbd>B</kbd></dt><dd>Répondre « vrai » ou « bluff »</dd>
            </>}
            <dt><kbd>R</kbd></dt><dd>Coup de dés : une plaque au hasard</dd>
            <dt><kbd>H</kbd></dt><dd>Retour au hall</dd>
            <dt><kbd>L</kbd></dt><dd>Vue en liste</dd>
            <dt><kbd>G</kbd></dt><dd>Afficher ou masquer le guide</dd>
            <dt><kbd>M</kbd></dt><dd>Activer ou couper le son</dd>
            <dt><kbd>Échap</kbd> <kbd>P</kbd></dt><dd>Pause et réglages</dd>
            <dt><kbd>K</kbd> <kbd>?</kbd></dt><dd>Afficher ces commandes</dd>
            <dt><kbd>Tab</kbd></dt><dd>Quitter la scène vers les boutons de la page</dd>
        </dl>
    );
}
