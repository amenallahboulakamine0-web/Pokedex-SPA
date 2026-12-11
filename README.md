# Pokédex Arena

[Ouvrir mes boosters](https://amenallahboulakamine0-web.github.io/Pokedex-SPA/#boosters) · [Parcourir le Pokédex](https://amenallahboulakamine0-web.github.io/Pokedex-SPA/#home) · [Tester mon équipe](https://amenallahboulakamine0-web.github.io/Pokedex-SPA/#tester) · [Jouer un combat](https://amenallahboulakamine0-web.github.io/Pokedex-SPA/#battle)

Cherchez une espèce par son nom français, anglais ou son numéro. Le booster de départ offre trois Pokémon distincts, un par type Plante, Feu et Eau. Ajoutez un partenaire depuis sa carte, composez une équipe de six au maximum et jouez un combat au tour par tour. **Terminez un combat contre l’IA, même en cas de défaite, pour obtenir votre deuxième booster.** Les objectifs de collection indiqués dans Boosters rapportent aussi un booster chacun.

Le catalogue local contient les 493 premières espèces et les membres de leurs familles d’évolution, soit 508 fiches. La sélection, le testeur, les sprites et les combats fonctionnent sans appel à une API distante. L’équipe reste dans le navigateur. Les sauvegardes des deux versions précédentes sont reconnues.

## Collection et sauvegarde

Le Pokédex entier reste consultable. **Mes Pokémon** affiche uniquement les espèces obtenues et leur nombre d’exemplaires. Les doublons comptent dans la collection. Une espèce occupe au plus une place dans l’équipe.

La première visite importe les membres de l’ancienne équipe dans IndexedDB et conserve leur ordre. Le solde, les exemplaires obtenus et le contenu du booster sont écrits ensemble avant la révélation. Chaque carte conserve son indicateur de découverte au moment du tirage. Recharger la page reprend la révélation au même endroit. Deux onglets qui déchirent le même emballage retrouvent le même tirage. Chaque combat terminé a un reçu unique, enregistré avec sa récompense.

## Exemple à essayer avec Racaillou et Dracaufeu

1. Si vous les possédez, ajoutez Racaillou, puis Dracaufeu. Dans **Mon équipe**, placez Racaillou en tête.
2. Dans **Testeur**, choisissez **Sol**. Racaillou est vulnérable et Dracaufeu est immunisé. L’onglet **Attaques** examine les capacités réellement équipées contre un type pur.
3. Dans **Arène**, choisissez **Normal**. Sabelette ouvre le combat. Changez immédiatement pour Dracaufeu. Le journal signale son immunité à Séisme et ses PV restent intacts.
4. Retournez dans l’équipe pour essayer un ordre ou un partenaire différent.

## Organisation du code

| Pour modifier | Fichier |
| --- | --- |
| Le contenu des boosters, les probabilités et les objectifs | [js/pack-rules.js](js/pack-rules.js) |
| Les exemplaires, la révélation et les six places de l’équipe | [js/collection.js](js/collection.js) |
| Les écrans d’ouverture et les cartes | [js/pack-view.js](js/pack-view.js) |
| Les choix des IA Facile, Normal et Difficile | [js/ai.js](js/ai.js) |
| Les dégâts, les PV et les capacités disponibles | [js/combat-rules.js](js/combat-rules.js) |
| L’ordre du tour, les changements et les K.O. | [js/battle.js](js/battle.js) |
| L’analyse défensive et la couverture offensive | [js/analysis.js](js/analysis.js) |
| La lecture de la table des types, les espèces et leurs sprites | [js/data.js](js/data.js) |
| Le format de sauvegarde et la compatibilité avec les anciennes équipes | [js/state.js](js/state.js) |
| Les commandes du joueur et la navigation | [js/app.js](js/app.js) |
| Le terrain, les commandes et le texte du journal | [js/battle-view.js](js/battle-view.js) |
| Les mouvements des sprites et le moment de l’impact | [js/battle-animation.js](js/battle-animation.js) |

Le testeur défensif et les combats lisent les deux types de la cible avec `effectiveness`. Pour une capacité précise, le testeur offensif, l’IA et le calcul des dégâts utilisent `moveEffectiveness`, qui applique cette même table et traite Lutte comme une attaque sans type.

L’IA choisit une action avant la résolution du tour. Les trois niveaux utilisent le même effectif, les mêmes statistiques et les mêmes règles. Chaque tour conserve ses événements dans l’ordre. Une attaque enregistre la cible, la capacité, le résultat (touche, échec ou immunité) et les PV juste après l’impact. Le journal et l’animation lisent ces mêmes données. Avec les animations réduites, les résultats s’affichent directement.

## Lancer le projet

À la racine du dépôt, lancez le serveur statique, puis ouvrez `http://localhost:8000`.

```sh
python -m http.server 8000
```

Les tests de régression utilisent Node.js 20 ou ultérieur et son module de test intégré. Aucune dépendance à installer.

```sh
npm test
```

## Données et crédits

Les données de types, capacités et espèces proviennent de [PokéAPI](https://github.com/PokeAPI/pokeapi). Les illustrations des cartes et le Pikachu du booster proviennent du dossier `other/official-artwork` du même catalogue de sprites. Si une illustration distante est indisponible, la carte conserve son sprite local. Les sprites de face et de dos proviennent du [dépôt de sprites PokéAPI](https://github.com/PokeAPI/sprites). Les personnages Pokémon appartiennent à leurs ayants droit. La police Barlow Condensed est fournie sous [SIL Open Font License](assets/fonts/OFL.txt).

Le script [build_catalog.py](scripts/build_catalog.py) indique les révisions sources et régénère les fichiers dans `js/catalog/`. Chaque sélection de capacités est disponible dans une même version des jeux, par montée de niveau jusqu’au niveau 50 ou par machine. L’arène utilise leurs types, puissances, précisions et catégories avec ses propres règles simplifiées. Consultez **Règles de l’arène** pour les PP, le recul de Lutte et les changements.
