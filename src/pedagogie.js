/* Contenu pédagogique : 6 niveaux (débutant à transmetteur), conseil d'experts, stratégies,
 * ressources (bibliographie, webographie, vidéographie).
 * Ordre des langues dans L() : français, kréyòl, anglais, espagnol ([auto] sauf le français).
 * Règle d'honnêteté : une ressource n'entre ici que si sa page a été vue dans les résultats de recherche
 * (statut « search ») ou citée par une autre ressource (« cited », sans adresse). Aucune adresse n'est inventée. */
var PEDAGO = (function () {
  function L(fr, ht, en, es) { return { fr: fr, ht: ht, en: en, es: es }; }

  var levels = [
    { id: 1, acts: ['show', 'arrow'],
      name: L("Débutant", "Débutan", "Beginner", "Principiante"),
      verb: L("choisir", "chwazi", "choose", "elegir"),
      goal: L("Je reconnais la partie et son nom.", "Mwen rekonèt pati a ak non li.", "I recognise the part and its name.", "Reconozco la parte y su nombre.") },
    { id: 2, acts: ['check'],
      name: L("Intermédiaire 1", "Entèmedyè 1", "Intermediate 1", "Intermedio 1"),
      verb: L("trier", "triye", "sort", "clasificar"),
      goal: L("Je trie les bonnes parties et j'écarte les intrus.", "Mwen triye bon pati yo epi mwen mete entrus yo sou kote.", "I sort the right parts and set the intruders aside.", "Clasifico las partes correctas y aparto las intrusas.") },
    { id: 3, acts: ['match'],
      name: L("Intermédiaire 2", "Entèmedyè 2", "Intermediate 2", "Intermedio 2"),
      verb: L("assembler", "asanble", "assemble", "ensamblar"),
      goal: L("J'assemble chaque mot avec sa définition.", "Mwen asanble chak mo ak definisyon li.", "I put each word together with its definition.", "Uno cada palabra con su definición.") },
    { id: 4, acts: ['write'],
      name: L("Sous-expert", "Sou-ekspè", "Sub-expert", "Casi experto"),
      verb: L("écrire", "ekri", "write", "escribir"),
      goal: L("J'écris le mot juste, avec un contrôle automatique.", "Mwen ekri bon mo a, ak yon kontwòl otomatik.", "I write the right word, with an automatic check.", "Escribo la palabra justa, con un control automático.") },
    { id: 5, acts: ['audit'],
      name: L("Expert", "Ekspè", "Expert", "Experto"),
      verb: L("auditer", "odite", "audit", "auditar"),
      goal: L("Je repère l'erreur cachée dans une fiche.", "Mwen jwenn erè ki kache nan yon fich.", "I spot the hidden mistake in a worksheet.", "Detecto el error escondido en una ficha.") },
    { id: 6, acts: ['teach'],
      name: L("Transmetteur", "Transmetè", "Teacher-transmitter", "Transmisor"),
      verb: L("transmettre", "transmèt", "pass on", "transmitir"),
      goal: L("Je sais enseigner ces mots et corriger un camarade avec bienveillance.", "Mwen konn anseye mo sa yo epi korije yon kamarad ak bonte.", "I can teach these words and correct a classmate kindly.", "Sé enseñar estas palabras y corregir a un compañero con amabilidad.") }
  ];

  /* Niveau 6, question 1 : les 4 étapes de l'enseignement du vocabulaire (Éduscol), dans l'ordre. */
  var teachSteps = [
    { id: 's1', text: L("Installer le décor : montrer l'objet entier et dire à quoi il sert.", "Prepare sèn nan : montre tout objè a epi di sa li sèvi.", "Set the scene: show the whole object and say what it is for.", "Preparar el escenario: mostrar el objeto entero y decir para qué sirve.") },
    { id: 's2', text: L("Rencontrer les mots : montrer chaque partie, dire son nom et son sens.", "Rankontre mo yo : montre chak pati, di non li ak sans li.", "Meet the words: point to each part and say its name and meaning.", "Conocer las palabras: señalar cada parte y decir su nombre y su significado.") },
    { id: 's3', text: L("Structurer : faire relier chaque mot à sa partie et garder une trace écrite.", "Estriktire : fè yo rakonte chak mo ak pati li epi kenbe yon tras ekri.", "Structure: have pupils link each word to its part and keep a written trace.", "Estructurar: hacer unir cada palabra con su parte y guardar una huella escrita.") },
    { id: 's4', text: L("Réutiliser : faire employer les mots seul, dans une phrase ou une description.", "Reitilize : fè yo sèvi ak mo yo poukont yo nan yon fraz oswa yon deskripsyon.", "Reuse: have pupils use the words on their own, in a sentence or a description.", "Reutilizar: hacer que usen las palabras solos, en una frase o una descripción.") }
  ];

  /* Niveau 6, question 2 : le bon retour part de ce que l'élève a dit et ne donne pas la solution tout de suite. */
  var feedbackOptions = [
    { id: 'f1', good: true, text: L("Tu as dit « {a} ». Relis ce que veut dire ce mot : « {def} ». Est-ce la partie que montre la flèche ? Essaie encore.", "Ou di « {a} ». Re-li sa mo sa a vle di : « {def} ». Èske se pati flèch la montre a ? Eseye ankò.", "You said “{a}”. Read again what that word means: “{def}”. Is it the part the arrow shows? Try again.", "Dijiste «{a}». Vuelve a leer lo que significa esa palabra: «{def}». ¿Es la parte que señala la flecha? Inténtalo otra vez.") },
    { id: 'f2', good: false, text: L("Non, c'est faux. La réponse est « {b} ».", "Non, se fo. Repons lan se « {b} ».", "No, that is wrong. The answer is “{b}”.", "No, está mal. La respuesta es «{b}».") },
    { id: 'f3', good: false, text: L("Tu n'as pas fait attention, regarde mieux.", "Ou pa t fè atansyon, gade pi byen.", "You were not paying attention, look more carefully.", "No has prestado atención, mira mejor.") }
  ];

  /* Bilan : « Qu'est-ce qui m'a aidé ? » */
  var strategies = [
    { id: 'def', label: L("J'ai relu la définition.", "Mwen re-li definisyon an.", "I re-read the definition.", "Volví a leer la definición.") },
    { id: 'picture', label: L("J'ai regardé le dessin.", "Mwen gade desen an.", "I looked at the picture.", "Miré el dibujo.") },
    { id: 'letter', label: L("La première lettre m'a aidé.", "Premye lèt la te ede m.", "The first letter helped me.", "La primera letra me ayudó.") },
    { id: 'ask', label: L("J'ai demandé à quelqu'un.", "Mwen mande yon moun.", "I asked someone.", "Pregunté a alguien.") },
    { id: 'guess', label: L("J'ai deviné.", "Mwen devine.", "I guessed.", "Adiviné.") }
  ];

  /* Conseil d'experts : chacun dit ce que la recherche affirme, où l'appli l'applique, et sa limite. */
  var experts = [
    { id: 'neuro', res: ['dehaene-cdf2012', 'podeduc-4piliers', 'reactiv'],
      name: L("Neurosciences cognitives", "Newwosyans konyitif", "Cognitive neuroscience", "Neurociencia cognitiva"),
      principle: L("Quatre piliers de l'apprentissage : l'attention, l'engagement actif, le retour sur l'erreur et la consolidation (Dehaene).", "Kat pilye aprantisaj : atansyon, angajman aktif, retounen sou erè ak konsolidasyon (Dehaene).", "Four pillars of learning: attention, active engagement, error feedback and consolidation (Dehaene).", "Cuatro pilares del aprendizaje: atención, compromiso activo, retroalimentación sobre el error y consolidación (Dehaene)."),
      app: L("Un objet à la fois (attention) ; tu réponds toi-même (engagement) ; deux aides avant la solution (retour sur l'erreur) ; révisions espacées (consolidation).", "Yon objè alafwa (atansyon) ; ou reponn tèt ou (angajman) ; de èd anvan repons lan (retounen sou erè) ; revizyon espase (konsolidasyon).", "One object at a time (attention); you answer yourself (engagement); two hints before the solution (error feedback); spaced reviews (consolidation).", "Un objeto cada vez (atención); respondes tú mismo (compromiso); dos pistas antes de la solución (error); repasos espaciados (consolidación)."),
      limit: L("Les piliers sont un cadre de synthèse. Cette appli ne mesure ni l'attention ni l'activité du cerveau.", "Pilye yo se yon kad rezime. Aplikasyon sa a pa mezire atansyon ni aktivite sèvo a.", "The pillars are a summary framework. This app measures neither attention nor brain activity.", "Los pilares son un marco de síntesis. Esta aplicación no mide la atención ni la actividad cerebral.") },
    { id: 'memory', res: ['roediger2006', 'dunlosky2013'],
      name: L("Psychologie de la mémoire", "Sikoloji memwa", "Memory psychology", "Psicología de la memoria"),
      principle: L("Se tester aide plus à retenir que relire (effet de test) ; espacer les révisions aide à retenir longtemps.", "Teste tèt ou ede plis pou sonje pase re-li (efè tès) ; espase revizyon yo ede sonje lontan.", "Testing yourself helps retention more than re-reading (testing effect); spacing reviews helps you remember longer.", "Ponerse a prueba ayuda a recordar más que releer (efecto de la prueba); espaciar los repasos ayuda a recordar mucho tiempo."),
      app: L("Chaque exercice est un test. Après une réussite (80 % ou plus), l'exercice revient après 1, 3, 7, 14 puis 30 jours ; sinon, dès demain. Le « mode rappel » cache les noms.", "Chak egzèsis se yon tès. Apre yon siksè (80 % oswa plis), egzèsis la tounen apre 1, 3, 7, 14 epi 30 jou ; sinon, demen. « Mòd rapèl » la kache non yo.", "Every exercise is a test. After a success (80% or more) it comes back after 1, 3, 7, 14 then 30 days; otherwise tomorrow. “Recall mode” hides the names.", "Cada ejercicio es una prueba. Tras un acierto (80 % o más) vuelve a los 1, 3, 7, 14 y 30 días; si no, mañana. El «modo recuerdo» oculta los nombres."),
      limit: L("Les intervalles sont un choix simple, pas calculé pour toi. Les études portent surtout sur des élèves plus âgés et des adultes.", "Entèval yo se yon chwa senp, yo pa kalkile pou ou. Etid yo pi souvan sou elèv ki pi gran ak granmoun.", "The intervals are a simple choice, not computed for you. Most studies involve older pupils and adults.", "Los intervalos son una opción sencilla, no calculada para ti. La mayoría de los estudios son con alumnos mayores y adultos.") },
    { id: 'meta', res: ['eef-guide', 'eef-toolkit'],
      name: L("Métacognition", "Metakognisyon", "Metacognition", "Metacognición"),
      principle: L("Planifier, suivre et évaluer son propre apprentissage : prévoir, vérifier, ajuster.", "Planifye, swiv epi evalye pwòp aprantisaj ou : prevwa, verifye, ajiste.", "Plan, monitor and evaluate your own learning: predict, check, adjust.", "Planificar, seguir y evaluar el propio aprendizaje: prever, comprobar, ajustar."),
      app: L("Avant : tu prévois ton score. Après : tu compares prévision et résultat, tu dis comment tu as réussi et ce qui t'a aidé.", "Anvan : ou prevwa nòt ou. Apre : ou konpare previzyon ak rezilta, ou di kijan ou reyisi epi sa ki te ede w.", "Before: you predict your score. After: you compare prediction and result, and say how you succeeded and what helped.", "Antes: prevés tu puntuación. Después: comparas previsión y resultado, y dices cómo lo lograste y qué te ayudó."),
      limit: L("Bien se prévoir s'apprend avec le temps. Ces bilans sont déclaratifs : l'appli ne vérifie pas ce que tu dis.", "Byen prevwa tèt ou aprann ak tan. Bilan sa yo se deklarasyon : aplikasyon an pa verifye sa ou di.", "Predicting well takes time to learn. These reviews are self-reported: the app does not check what you say.", "Prever bien se aprende con el tiempo. Estos balances son declarativos: la aplicación no comprueba lo que dices.") },
    { id: 'pedago', res: ['eduscol-livret2026'],
      name: L("Pédagogue (progression)", "Pedagòg (pwogresyon)", "Teacher (progression)", "Docente (progresión)"),
      principle: L("Aller du simple au complexe : reconnaître, trier, assembler, écrire, auditer, transmettre.", "Ale de senp rive nan konplèks : rekonèt, triye, asanble, ekri, odite, transmèt.", "Go from simple to complex: recognise, sort, assemble, write, audit, pass on.", "Ir de lo simple a lo complejo: reconocer, clasificar, ensamblar, escribir, auditar, transmitir."),
      app: L("Six niveaux, du débutant au transmetteur, sur le même objet. Aucun niveau n'est verrouillé : l'appli te conseille le prochain.", "Sis nivo, de débutan rive transmetè, sou menm objè a. Pa gen nivo ki fèmen : aplikasyon an konseye w pwochen an.", "Six levels, from beginner to teacher-transmitter, on the same object. No level is locked: the app suggests the next one.", "Seis niveles, de principiante a transmisor, sobre el mismo objeto. Ningún nivel está bloqueado: la aplicación te sugiere el siguiente."),
      limit: L("Les niveaux 4 à 6 utilisent des contrôles automatiques simples : l'enseignant a le dernier mot.", "Nivo 4 a 6 yo sèvi ak kontwòl otomatik senp : pwofesè a gen dènye mo a.", "Levels 4 to 6 use simple automatic checks: the teacher has the last word.", "Los niveles 4 a 6 usan controles automáticos sencillos: el docente tiene la última palabra.") },
    { id: 'lexique', res: ['eduscol-vocab', 'eduscol-guide', 'eduscol-livret2026'],
      name: L("Didactique du vocabulaire", "Didaktik vokabilè", "Vocabulary teaching", "Didáctica del vocabulario"),
      principle: L("Installer l'univers de référence, rencontrer les mots, les structurer, les réutiliser en situation autonome (Éduscol).", "Mete linivè referans lan, rankontre mo yo, estriktire yo, reitilize yo poukont ou (Eduscol).", "Set up the reference world, meet the words, structure them, reuse them independently (Eduscol).", "Establecer el universo de referencia, conocer las palabras, estructurarlas y reutilizarlas de forma autónoma (Eduscol)."),
      app: L("Pièces et objets (univers de référence), définitions, carte mentale, puis écrire le mot et enseigner (niveaux 4 à 6).", "Pyès ak objè (linivè referans), definisyon, kat mantal, apre sa ekri mo a epi anseye (nivo 4 a 6).", "Rooms and objects (reference world), definitions, mind map, then writing the word and teaching it (levels 4 to 6).", "Habitaciones y objetos (universo de referencia), definiciones, mapa mental, y luego escribir la palabra y enseñarla (niveles 4 a 6)."),
      limit: L("Les guides cités visent surtout la maternelle et le cycle 2. Le vocabulaire propre au lycée (architecture, construction) n'est pas encore dans l'appli.", "Gid yo site yo vize sitou matènèl ak sik 2. Vokabilè pwòp a lise a (achitekti, konstriksyon) poko nan aplikasyon an.", "The guides cited mostly target nursery and early primary. Upper-secondary vocabulary (architecture, building) is not in the app yet.", "Las guías citadas se dirigen sobre todo a infantil y primeros cursos. El vocabulario propio del bachillerato (arquitectura, construcción) aún no está en la aplicación.") },
    { id: 'access', res: [],
      name: L("Accessibilité et éthique", "Aksesibilite ak etik", "Accessibility and ethics", "Accesibilidad y ética"),
      principle: L("Chacun doit pouvoir apprendre : contraste, taille du texte, cibles d'au moins 44 px, aucun suivi caché.", "Chak moun dwe ka aprann : kontras, gwosè tèks, bouton omwen 44 px, pa gen swivi kache.", "Everyone must be able to learn: contrast, text size, targets of at least 44 px, no hidden tracking.", "Todos deben poder aprender: contraste, tamaño del texto, objetivos de al menos 44 px, sin seguimiento oculto."),
      app: L("Fond sombre et texte clair, police pour la dyslexie, 4 langues, données gardées sur l'appareil seulement.", "Fon fonse ak tèks klè, polis pou dislèksi, 4 lang, done yo rete sou aparèy la sèlman.", "Dark background and light text, dyslexia-friendly font, 4 languages, data kept on the device only.", "Fondo oscuro y texto claro, fuente para la dislexia, 4 idiomas, datos guardados solo en el dispositivo."),
      limit: L("Les traductions en kréyòl, anglais et espagnol sont automatiques [auto] : à faire relire par une personne.", "Tradiksyon kreyòl, anglè ak espanyòl yo otomatik [auto] : yon moun dwe re-li yo.", "The Haitian Creole, English and Spanish translations are automatic [auto]: have a person check them.", "Las traducciones al criollo, inglés y español son automáticas [auto]: que las revise una persona.") }
  ];

  /* Ressources. level : 1 débutant, 2 intermédiaire, 3 expert. theme : lexique (la maison) ou apprendre (apprendre à apprendre).
   * lic : ccbysa | cc | free (gratuit, droits réservés) | paid | check (licence ou accès à vérifier). seen : date de consultation. */
  var SEEN = '2026-12-06';
  var resources = [
    { id: 'dunlosky2013', kind: 'bib', type: 'article', lang: 'en', level: 3, theme: 'apprendre', lic: 'check', status: 'search', seen: SEEN,
      title: "Improving Students' Learning With Effective Learning Techniques: Promising Directions From Cognitive and Educational Psychology",
      by: 'John Dunlosky, Katherine A. Rawson, Elizabeth J. Marsh, Mitchell J. Nathan, Daniel T. Willingham', year: 2013, dur: '',
      url: 'https://www.psychologicalscience.org/publications/journals/pspi/learning-techniques.html',
      note: L("Compare 10 techniques d'étude : se tester et espacer les révisions ressortent comme les plus utiles.", "Konpare 10 teknik etid : teste tèt ou ak espase revizyon yo parèt kòm pi itil yo.", "Compares 10 study techniques: practice testing and spaced practice come out as the most useful.", "Compara 10 técnicas de estudio: ponerse a prueba y espaciar los repasos resultan las más útiles.") },
    { id: 'roediger2006', kind: 'bib', type: 'article', lang: 'en', level: 3, theme: 'apprendre', lic: 'check', status: 'search', seen: SEEN,
      title: 'Test-Enhanced Learning: Taking Memory Tests Improves Long-Term Retention',
      by: 'Henry L. Roediger III, Jeffrey D. Karpicke', year: 2006, dur: '',
      url: 'https://www.psychologicalscience.org/journals/psychological-science/j.1467-9280.2006.01693.x',
      note: L("L'étude de base sur l'effet de test : le résumé est lisible, le texte complet dépend de l'accès.", "Etid de baz sou efè tès la : rezime a ka li, tèks konplè a depann de aksè.", "The core study on the testing effect: the abstract is readable, the full text depends on access.", "El estudio de base sobre el efecto de la prueba: el resumen se puede leer, el texto completo depende del acceso.") },
    { id: 'dehaene2018', kind: 'bib', type: 'book', lang: 'fr', level: 2, theme: 'apprendre', lic: 'paid', status: 'cited', seen: SEEN,
      title: 'Apprendre ! Les talents du cerveau, le défi des machines',
      by: 'Stanislas Dehaene', year: 2018, dur: '', url: null,
      note: L("Les quatre piliers expliqués en détail. À emprunter en bibliothèque ; cité par une autre ressource, non ouvert.", "Kat pilye yo eksplike an detay. Anprente l nan bibliyotèk ; yon lòt resous site l, mwen pa louvri l.", "The four pillars explained in detail. Borrow it from a library; cited by another resource, not opened.", "Los cuatro pilares explicados en detalle. Pídelo en una biblioteca; citado por otro recurso, no abierto.") },
    { id: 'eef-guide', kind: 'bib', type: 'report', lang: 'en', level: 2, theme: 'apprendre', lic: 'check', status: 'search', seen: SEEN,
      title: 'Metacognition and Self-Regulated Learning: Guidance Report (second edition)',
      by: 'Education Endowment Foundation', year: 2025, dur: '',
      url: 'https://educationendowmentfoundation.org.uk/education-evidence/guidance-reports/metacognition',
      note: L("7 recommandations pour enseigner à planifier, suivre et évaluer son apprentissage, avec des outils à télécharger.", "7 rekòmandasyon pou anseye planifye, swiv epi evalye aprantisaj, ak zouti pou telechaje.", "7 recommendations for teaching pupils to plan, monitor and evaluate their learning, with downloadable tools.", "7 recomendaciones para enseñar a planificar, seguir y evaluar el aprendizaje, con herramientas descargables.") },
    { id: 'eduscol-guide', kind: 'bib', type: 'pdf', lang: 'fr', level: 2, theme: 'lexique', lic: 'free', status: 'search', seen: SEEN,
      title: "Pour enseigner le vocabulaire à l'école maternelle",
      by: "Ministère de l'Éducation nationale (DGESCO), Éduscol", year: 2020, dur: '',
      url: 'https://eduscol.education.gouv.fr/sites/default/files/document/guide-pour-enseigner-le-vocabulaire-l-ecole-maternelle-67695.pdf',
      note: L("Séquence en 4 étapes : installer l'univers, rencontrer les mots, structurer, réutiliser. Gratuit ; droits réservés.", "Sekans an 4 etap : mete linivè a, rankontre mo yo, estriktire, reitilize. Gratis ; dwa rezève.", "A 4-step sequence: set the scene, meet the words, structure, reuse. Free; rights reserved.", "Secuencia en 4 etapas: establecer el universo, conocer las palabras, estructurar, reutilizar. Gratuito; derechos reservados.") },
    { id: 'eduscol-livret2026', kind: 'bib', type: 'pdf', lang: 'fr', level: 2, theme: 'lexique', lic: 'free', status: 'search', seen: SEEN,
      title: "Français : livret d'accompagnement de programme (2026), CE1",
      by: "Ministère de l'Éducation nationale, Éduscol", year: 2026, dur: '',
      url: 'https://eduscol.education.gouv.fr/sites/default/files/document/2026livretaccompagnementfrace1pdf-123917.pdf',
      note: L("Séquence « Enrichir son vocabulaire dans toutes les disciplines » : catégoriser, réemployer, mémoriser. Gratuit ; droits réservés.", "Sekans « Anrichi vokabilè ou nan tout disiplin » : kategorize, reitilize, memorize. Gratis ; dwa rezève.", "Sequence “Enrich your vocabulary across all subjects”: categorise, reuse, memorise. Free; rights reserved.", "Secuencia «Enriquecer el vocabulario en todas las materias»: categorizar, reutilizar, memorizar. Gratuito; derechos reservados.") },

    { id: 'wikt-maison', kind: 'web', type: 'page', lang: 'fr', level: 1, theme: 'lexique', lic: 'ccbysa', status: 'search', seen: SEEN,
      title: 'maison — Wiktionnaire, le dictionnaire libre', by: 'Contributeurs du Wiktionnaire', year: 2026, dur: '',
      url: 'https://fr.wiktionary.org/wiki/maison',
      note: L("Définitions, origine du mot et exemples. Texte sous licence Creative Commons BY-SA.", "Definisyon, orijin mo a ak egzanp. Tèks anba lisans Creative Commons BY-SA.", "Definitions, word origin and examples. Text under a Creative Commons BY-SA licence.", "Definiciones, origen de la palabra y ejemplos. Texto con licencia Creative Commons BY-SA.") },
    { id: 'wikt-thesaurus', kind: 'web', type: 'page', lang: 'fr', level: 1, theme: 'lexique', lic: 'ccbysa', status: 'search', seen: SEEN,
      title: 'Thésaurus:maison/français — Wiktionnaire', by: 'Contributeurs du Wiktionnaire', year: 2025, dur: '',
      url: 'https://fr.wiktionary.org/wiki/Th%C3%A9saurus:maison/fran%C3%A7ais',
      note: L("Listes de mots de la maison : parties (fenêtre, porte, toit…), pièces, matériaux. Licence CC BY-SA.", "Lis mo kay la : pati (fenèt, pòt, do kay…), pyès, materyèl. Lisans CC BY-SA.", "Word lists about the house: parts (window, door, roof…), rooms, materials. CC BY-SA licence.", "Listas de palabras de la casa: partes (ventana, puerta, tejado…), habitaciones, materiales. Licencia CC BY-SA.") },
    { id: 'commons-houses', kind: 'web', type: 'page', lang: 'en', level: 1, theme: 'lexique', lic: 'check', status: 'search', seen: SEEN,
      title: 'Category:Houses — Wikimedia Commons', by: 'Contributeurs de Wikimedia Commons', year: 2026, dur: '',
      url: 'https://commons.wikimedia.org/wiki/Category:Houses',
      note: L("Banque d'images de maisons. La licence est propre à chaque fichier : à vérifier avant de réutiliser.", "Bank imaj kay. Lisans la pwòp a chak fichye : verifye anvan ou reitilize.", "A bank of house pictures. The licence is specific to each file: check before reusing.", "Banco de imágenes de casas. La licencia es propia de cada archivo: comprobar antes de reutilizar.") },
    { id: 'vikidia-image', kind: 'web', type: 'page', lang: 'fr', level: 1, theme: 'lexique', lic: 'check', status: 'search', seen: SEEN,
      title: 'Catégorie:Image maison — Vikidia, l’encyclopédie collaborative des jeunes', by: 'Contributeurs de Vikidia', year: 2026, dur: '',
      url: 'https://fr.vikidia.org/wiki/Cat%C3%A9gorie:Image_maison',
      note: L("Images de maisons d'ici et d'ailleurs, pour les jeunes lecteurs. Licence à vérifier sur chaque fichier.", "Imaj kay ki soti isit ak lòt kote, pou jèn lektè yo. Verifye lisans chak fichye.", "Pictures of houses from here and elsewhere, for young readers. Check the licence of each file.", "Imágenes de casas de aquí y de otros lugares, para jóvenes lectores. Licencia por comprobar en cada archivo.") },
    { id: 'eduscol-vocab', kind: 'web', type: 'page', lang: 'fr', level: 2, theme: 'lexique', lic: 'free', status: 'search', seen: SEEN,
      title: 'Enseigner le vocabulaire — Éduscol', by: "Ministère de l'Éducation nationale (DGESCO)", year: 2026, dur: '',
      url: 'https://eduscol.education.gouv.fr/6804/enseigner-le-vocabulaire',
      note: L("Fiches de recherche et de pratique sur l'enseignement du vocabulaire à l'école. Gratuit ; droits réservés.", "Fich rechèch ak pratik sou anseyman vokabilè nan lekòl la. Gratis ; dwa rezève.", "Research and practice sheets on teaching vocabulary at school. Free; rights reserved.", "Fichas de investigación y práctica sobre la enseñanza del vocabulario en la escuela. Gratuito; derechos reservados.") },
    { id: 'eef-toolkit', kind: 'web', type: 'page', lang: 'en', level: 2, theme: 'apprendre', lic: 'check', status: 'search', seen: SEEN,
      title: 'Teaching and Learning Toolkit: Metacognition and self-regulation', by: 'Education Endowment Foundation', year: 2025, dur: '',
      url: 'https://educationendowmentfoundation.org.uk/education-evidence/teaching-learning-toolkit/meta-cognition-and-self-regulation',
      note: L("Résumé des preuves : effet élevé pour un faible coût, à condition d'enseigner explicitement les stratégies.", "Rezime prèv yo : efè wo pou yon ti pri, si yo anseye estrateji yo klèman.", "Evidence summary: high impact for low cost, provided strategies are taught explicitly.", "Resumen de la evidencia: gran efecto con bajo coste, si se enseñan las estrategias de forma explícita.") },
    { id: 'reactiv', kind: 'web', type: 'page', lang: 'fr', level: 2, theme: 'apprendre', lic: 'check', status: 'search', seen: SEEN,
      title: "Les 4 piliers de l'apprentissage — Ré-Activ'", by: 'DANE, académie de Versailles', year: 2025, dur: '',
      url: 'https://reactiv.dane.ac-versailles.fr/?-Les-4-piliers-de-l-apprentissage-',
      note: L("Les quatre piliers expliqués simplement, avec la réactivation espacée des connaissances.", "Kat pilye yo eksplike senpleman, ak reaktivasyon espase konesans yo.", "The four pillars explained simply, with spaced reactivation of knowledge.", "Los cuatro pilares explicados de forma sencilla, con la reactivación espaciada de los conocimientos.") },

    { id: 'podeduc-4piliers-court', kind: 'video', type: 'video', lang: 'fr', level: 1, theme: 'apprendre', lic: 'cc', status: 'search', seen: SEEN,
      title: "Les 4 piliers de l'apprentissage", by: 'PodEduc (Éducation nationale), académie d’Aix-Marseille', year: 2025, dur: '0:25',
      url: 'https://pod.phm.education.gouv.fr/video/78666-les-4-piliers-de-lapprentissage',
      note: L("25 secondes pour retenir : attention, engagement actif, retour sur erreur, consolidation.", "25 segonn pou sonje : atansyon, angajman aktif, retounen sou erè, konsolidasyon.", "25 seconds to remember: attention, active engagement, error feedback, consolidation.", "25 segundos para recordar: atención, compromiso activo, retroalimentación del error, consolidación.") },
    { id: 'podeduc-4piliers', kind: 'video', type: 'video', lang: 'fr', level: 2, theme: 'apprendre', lic: 'check', status: 'search', seen: SEEN,
      title: "Les quatre piliers de l'apprentissage. Stanislas Dehaene, neuroscientifique", by: 'PodEduc (Éducation nationale)', year: 2024, dur: '7:27',
      url: 'https://podeduc.apps.education.fr/video/45219-les-quatre-piliers-de-lapprentissage-stanislas-dehaene-neuroscientifiquemp4',
      note: L("Une présentation courte et claire des quatre piliers.", "Yon prezantasyon kout epi klè kat pilye yo.", "A short, clear presentation of the four pillars.", "Una presentación breve y clara de los cuatro pilares.") },
    { id: 'cerveau-mode-emploi', kind: 'video', type: 'video', lang: 'en', level: 2, theme: 'apprendre', lic: 'free', status: 'search', seen: SEEN,
      title: 'What are the 4 pillars for learning well? By Stanislas Dehaene (Pillars 1/2)', by: "Cerveau, mode d'emploi (YouTube)", year: 2020, dur: '4:53',
      url: 'https://www.youtube.com/watch?v=TJSeinBVUXk',
      note: L("Les quatre piliers en moins de 5 minutes, avec un test à la fin. Gratuit ; droits réservés à la chaîne.", "Kat pilye yo nan mwens pase 5 minit, ak yon tès nan fen. Gratis ; dwa rezève pou chèn nan.", "The four pillars in under 5 minutes, with a quiz at the end. Free; rights reserved by the channel.", "Los cuatro pilares en menos de 5 minutos, con una prueba al final. Gratuito; derechos reservados del canal.") },
    { id: 'dehaene-cdf2012', kind: 'video', type: 'video', lang: 'fr', level: 3, theme: 'apprendre', lic: 'free', status: 'search', seen: SEEN,
      title: "Les grands principes de l'apprentissage (colloque « Sciences cognitives et éducation »)", by: 'Stanislas Dehaene, Collège de France', year: 2012, dur: '0:30:00',
      url: 'https://www.college-de-france.fr/fr/agenda/colloque/sciences-cognitives-et-education/les-grands-principes-de-apprentissage',
      note: L("Intervention de 30 minutes, avec le support de présentation en PDF. Libre d'accès ; droits réservés.", "Entèvansyon 30 minit, ak sipò prezantasyon an an PDF. Aksè lib ; dwa rezève.", "A 30-minute talk, with the slides as a PDF. Free to access; rights reserved.", "Intervención de 30 minutos, con las diapositivas en PDF. Acceso libre; derechos reservados.") },
    { id: 'dehaene-paris2019', kind: 'video', type: 'video', lang: 'fr', level: 3, theme: 'apprendre', lic: 'free', status: 'search', seen: SEEN,
      title: "« Les grands principes de l'apprentissage » par Stanislas Dehaene", by: 'Académie de Paris (CARDIE, CSEN)', year: 2019, dur: '1:08:30',
      url: 'https://pia.ac-paris.fr/portail/jcms/22129277_MediaPlus/-les-grands-principes-de-l-apprentissage-par-stanislas-dehaene?details=true',
      note: L("Conférence d'une heure pour les enseignants. Gratuit ; copyright de l'académie de Paris.", "Konferans yon è pou pwofesè yo. Gratis ; dwa otè akademi Pari.", "A one-hour lecture for teachers. Free; copyright of the Paris academy.", "Conferencia de una hora para docentes. Gratuito; copyright de la academia de París.") }
  ];

  return { levels: levels, teachSteps: teachSteps, feedbackOptions: feedbackOptions, strategies: strategies, experts: experts, resources: resources };
})();
if (typeof module !== 'undefined') module.exports = PEDAGO;
