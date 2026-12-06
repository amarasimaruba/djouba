# Rapport de livraison : dictionnaire visuel « la maison » (v0.4.1)

## Nouveautés de la v0.4.1

- Son : panneau « Son » dans les réglages (état de la lecture vocale, choix de la voix par langue, test), attente du chargement des voix, messages clairs quand le navigateur n'a pas de voix. Conseil : ouvrir le fichier hors ligne dans le navigateur qui a du son.

## Nouveautés de la v0.4.0
- **Six niveaux, du débutant au transmetteur**, sur chaque objet : 1 choisir (Montre-moi, Nomme la flèche), 2 trier (cases à cocher), 3 assembler (un menu de définitions par mot), 4 écrire (contrôle indulgent : accents, majuscules, article), 5 auditer (une définition fausse sur trois), 6 transmettre (ordonner les 4 étapes d'enseignement du vocabulaire, puis choisir le bon retour à un élève). Chaque activité garde les deux aides avant la solution. Aucun niveau n'est verrouillé ; l'appli conseille le prochain.
- **Métacognition** : prévision facultative du score avant l'activité, comparée au résultat ; bilan « comment ai-je réussi » et « qu'est-ce qui m'a aidé » ; synthèse de la justesse des prévisions.
- **Neurosciences et mémoire** : mode rappel (noms cachés, effet de test), révision espacée en boîtes de Leitner (1, 3, 7, 14, 30 jours après une réussite d'au moins 80 %, sinon le lendemain), liste « À revoir aujourd'hui ».
- **Mieux apprendre** : conseil de 6 experts (neurosciences cognitives, mémoire, métacognition, pédagogue, didactique du vocabulaire, accessibilité et éthique), chacun avec ce que dit la recherche, son usage dans l'appli et sa limite.
- **Ressources** : 18 fiches (6 bibliographie, 7 webographie, 5 vidéographie) avec filtres déroulants (type, licence, niveau, langue, thème), licence, durée et statut de vérification. Une seule référence payante, sans adresse (citée, non ouverte).
- Export CSV enrichi (niveau, prévision, bilan, aide, date, prochaine révision).
- Tests : 14 + 15 + 16 + 21 + 3 en jsdom, 20 en Chromium (axe avec contraste, ordinateur et mobile 390 px).

### Limites de cette version
- Les ressources ont été vues dans des résultats de recherche le 2026-12-06, pas ouvertes une à une ; les licences marquées « à vérifier » le sont vraiment. Seul le Wiktionnaire est annoncé sous CC BY-SA (mention lue sur la page). Aucune vidéo libre de droit sur le vocabulaire de la maison n'a été trouvée ; la liste est plus courte que les 8 à 15 entrées visées par rubrique.
- Le vocabulaire propre au lycée (architecture, construction) n'est pas ajouté : les niveaux 4 à 6 travaillent sur le même lexique de la maison. Les guides Éduscol cités visent la maternelle et le cycle 2.
- Les intervalles de révision sont un choix simple, non individualisé. L'entrelacement (mélange d'objets dans une même séance) n'est pas fait. Les bilans sont déclaratifs.
- La carte mentale n'a pas de branches bibliographie ou webographie : elles sont dans la vue « Ressources ».
- Les textes kréyòl, anglais et espagnol des nouveautés sont des traductions automatiques [auto].

## Nouveautés de la v0.3.0
- Thème sombre partout : fond sombre, texte clair (vue guidée, galerie, carte mentale, exercices, panneaux, planches de dessin). Le contraste renforcé passe en noir pur et blanc.
- Contours des dessins, flèches et étiquettes éclaircis ; bordures des objets et traits de la carte éclaircis pour rester visibles sur le fond sombre.
- Le build refuse désormais un trait trop sombre sur la planche et une bordure d'objet peu visible sur le fond sombre.
- Vérifié : 44 tests jsdom et 16 tests Chromium (axe avec contraste, ordinateur et mobile 390 px) réussis.

## Nouveautés de la v0.2.0
- **La cuisine** : vue d'ensemble (le réfrigérateur, la cuisinière, la hotte, le placard, le plan de travail, l'évier, le robinet), **la cuisinière** (7 parties) et **le réfrigérateur** ouvert (6 parties).
- **La salle de bain** : vue d'ensemble (8 parties), **le lavabo** (6 parties) et **les toilettes** vues de côté (6 parties).
- Les objets sont rangés par **pièce** : menu groupé, galerie en sections, carte mentale à trois niveaux, tableau de progression et export CSV avec une colonne « pièce ».
- Les intrus du QCM viennent toujours d'une autre pièce, sans nom en commun avec la pièce de l'objet.
- La carte mentale a une nouvelle disposition radiale. Sur téléphone, plus aucune bulle ne se chevauche, quelle que soit la pièce ou l'objet ouvert, dans les 4 langues.
- Les mots très longs (« le tableau de commande ») sont resserrés pour tenir dans la marge du dessin.

## Ce qui a été livré
- `dist/dictionnaire-visuel-maison.html` : fichier unique et autonome (≈ 129 Ko), sans ressource externe, sans appel réseau. Une règle CSP bloque toute connexion.
- 12 objets et 76 parties répartis en 3 pièces, chacune nommée, fléchée et définie dans 4 langues, avec 4 activités par objet.
- Les sources (`src/`), le build et les tests (`tests/`). Les captures d'écran sont dans `rapport/captures/`.

## Tests réellement lancés (tous réussis)
| Suite | Contenu | Résultat |
|---|---|---|
| Contrôles du build (`src/checks.js`) | 4 langues complètes, articles, flèches visant une partie visible (test de la partie dessinée au-dessus), identifiants uniques, contraste, « Croire que… », définitions qui ne donnent pas la réponse, bonnes réponses acceptées par leur validateur et mauvaises refusées, QCM sans doublons, aucun appel réseau, aucun HTML injecté | OK |
| `tests/core.test.js` | 14 tests : moteur d'essais (aide 1, aide 2, solution), validateurs, géométrie, ZIP (CRC de référence `CBF43926`), CSV (formules neutralisées), restauration sécurisée | 14/14 |
| `tests/content.test.js` | 15 tests : intrus du QCM jamais de la même pièce, recalcul indépendant du contraste WCAG, voisinage des points visés, espacement des étiquettes, 7 tests de mutation (dont pièce inconnue et couleur en double) qui prouvent que le linter détecte les erreurs | 15/15 |
| `tests/ui.test.js` (jsdom + axe-core) | 12 parcours : découvrir, galerie par pièce, menu groupé, carte mentale pièces → objets → parties, les 3 exercices avec leurs 2 aides, fin d'activité, changement de langue, vues guidée, libre et carte mentale, réglages ; axe sans violation sur 7 états (contraste exclu, vérifié dans Chromium) | 12/12 |
| `tests/browser.test.js` (Chromium, Playwright) | Ordinateur 1100 px et mobile 390 px : 12 objets × 4 langues sans étiquette chevauchée, coupée ou posée sur le dessin ; pas de débordement horizontal ; axe avec contraste ; cibles ≥ 44 px ; clic réel ; carte mentale sans chevauchement, glisser-déposer, panneau qui ne cache aucune bulle ; texte très grand + dyslexie + contraste ; persistance IndexedDB ; export ZIP → restauration ; CSV ; zéro requête réseau | 16/16 |

## Limites et points à vérifier
- **Traductions [auto] [À VÉRIFIER] :** kréyòl, anglais et espagnol ont été traduits automatiquement. Le kréyòl suit l'orthographe **haïtienne** (« do kay la », « matla a », « zòrye a »…). Si vos élèves parlent le créole de Martinique ou de Guadeloupe, le vocabulaire doit être adapté. Certains termes sont incertains et doivent être relus par un locuteur : *papòt la* (seuil), *ti je pòt la* (judas), *ti bwa a* (petit-bois), *volè yo* (volets), *switch la* (interrupteur).
- **Contenu [À VALIDER PAR UN HUMAIN] :** les définitions sont écrites pour le primaire, mais aucun enseignant ne les a encore relues.
- **Voix :** la lecture à voix haute utilise les voix installées sur l'appareil. Il n'y a souvent aucune voix kréyòl ; l'appli le signale alors.
- **Police « dyslexie » :** aucune police n'est intégrée (le fichier reste léger). L'appli utilise OpenDyslexic si elle est installée, sinon une police proche, avec des espacements augmentés.
- **Sur téléphone,** les étiquettes du dessin sont petites (≈ 11 à 13 px). Les mêmes mots sont repris en grands boutons sous le dessin.
- **Espagnol :** la cuisinière est traduite par *la estufa* (usage d'Amérique latine), pour la distinguer de *la cocina* (la pièce). En Espagne, on dirait plutôt *la cocina* pour les deux.
- **Pas de KaTeX :** l'appli ne contient aucune formule.
- **Non testé :** Safari, Firefox, vrais téléphones et tablettes, lecteurs d'écran réels (NVDA, VoiceOver), et surtout des élèves réels.
