# Pokédex Arena

[Ouvrir le Pokédex](https://amenallahboulakamine0-web.github.io/Pokedex-SPA/) · [Tester mon équipe](https://amenallahboulakamine0-web.github.io/Pokedex-SPA/#tester) · [Jouer un combat](https://amenallahboulakamine0-web.github.io/Pokedex-SPA/#battle)

Cherchez une espèce par son nom français, anglais ou son numéro. Sélectionnez jusqu’à six Pokémon, examinez leurs faiblesses et leurs capacités, puis jouez un combat au tour par tour. Un trio de départ est proposé aux nouveaux joueurs.

Le catalogue local contient les 493 premières espèces et les membres de leurs familles d’évolution, soit 508 fiches. La sélection, le testeur, les sprites et les combats fonctionnent sans appel à une API distante. L’équipe reste dans le navigateur. Les sauvegardes des deux versions précédentes sont reconnues.

## Exemple à essayer

1. Ajoutez Racaillou, puis Dracaufeu. Dans **Mon équipe**, placez Racaillou en tête.
2. Dans **Testeur**, choisissez **Sol**. Racaillou est vulnérable et Dracaufeu est immunisé. L’onglet **Attaques** examine les capacités réellement équipées contre un type pur.
3. Dans **Arène**, choisissez **Normal**. Sabelette ouvre le combat. Changez immédiatement pour Dracaufeu. Le journal signale son immunité à Séisme et ses PV restent intacts.
4. Retournez dans l’équipe pour essayer un ordre ou un partenaire différent.

## Organisation du code

| Pour modifier | Fichier |
| --- | --- |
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

Les données de types, capacités et espèces proviennent de [PokéAPI](https://github.com/PokeAPI/pokeapi). Les sprites de face et de dos proviennent du [dépôt de sprites PokéAPI](https://github.com/PokeAPI/sprites). Les personnages Pokémon appartiennent à leurs ayants droit. La police Barlow Condensed est fournie sous [SIL Open Font License](assets/fonts/OFL.txt).

Le script [build_catalog.py](scripts/build_catalog.py) indique les révisions sources et régénère les fichiers dans `js/catalog/`. Chaque sélection de capacités est disponible dans une même version des jeux, par montée de niveau jusqu’au niveau 50 ou par machine. L’arène utilise leurs types, puissances, précisions et catégories avec ses propres règles simplifiées. Consultez **Règles de l’arène** pour les PP, le recul de Lutte et les changements.
