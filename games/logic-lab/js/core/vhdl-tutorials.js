const guide = (id, title, text, example, focus = ['[data-tutorial="vhdl-guide"]', '[data-tutorial="vhdl-editor"]']) => ({
    id, title, text, example, action: 'read', focus
});

const edit = (id, title, text, check, example, hint = 'Utilise l’exemple comme repère, puis écris la construction dans la zone modifiable.') => ({
    id, title, text, check, example, hint, action: 'edit', focus: ['[data-tutorial="vhdl-editor"]']
});

function verificationSteps(title, concept, syntax, breakdown, task, check) {
    return [
        guide('concept', title, `${concept}\n\nSyntaxe : ${syntax}\n${breakdown}`, syntax),
        edit('edit', 'À toi de manipuler', task, check, syntax,
            'Le squelette indique le signal à affecter. Repère les mots de l’exemple et termine l’instruction par un point-virgule.'),
        { id: 'verify', title: 'Vérifier le circuit', text: 'Clique sur « Vérifier le code ». Le moteur essaie toutes les combinaisons. Si un résultat diffère, lis la ligne indiquée et compare-la à la table.', action: 'verify', focus: ['[data-tutorial="vhdl-verify"]', '[data-tutorial="vhdl-truth"]'] },
        { id: 'finish', title: 'Notion validée', text: 'Tu as utilisé cette notion et vérifié toutes les combinaisons des entrées. Tu peux terminer ce didacticiel.', action: 'finish', focus: ['[data-tutorial="vhdl-editor"]', '[data-tutorial="vhdl-truth"]'] }
    ];
}

export const VHDL_TUTORIALS = {
    intro: [
        guide('overview', 'Qu’est-ce que le VHDL ?', 'Le VHDL décrit les connexions logiques d’un circuit. Le fichier contient une entité qui décrit son interface, puis une architecture qui décrit son comportement. Observe le fichier déjà préparé dans l’éditeur.', 'entity logic_block is\n    port (\n        A : in std_logic;\n        Y : out std_logic\n    );\nend entity;'),
        guide('entity', 'Nommer le composant', 'Une entité commence par entity, suivi du nom logic_block. Le mot is ouvre sa déclaration. Repère cette ligne dans le fichier.', 'entity logic_block is'),
        guide('ports', 'Lire les ports', 'Les ports décrivent les signaux qui entrent dans le circuit et ceux qui en sortent. A est l’entrée avec in, Y est la sortie avec out. std_logic représente un bit logique. Les déclarations sont séparées par un point-virgule.', 'port (\n    A : in std_logic;\n    Y : out std_logic\n);'),
        guide('entity-end', 'Terminer l’entité', 'Repère end entity; après la liste des ports. Cette instruction ferme la déclaration du composant.', 'end entity;'),
        guide('architecture', 'Décrire le comportement', 'architecture ouvre la description du circuit. rtl nomme cette architecture et of logic_block la rattache à l’entité. begin ouvre la logique et end architecture; ferme le bloc.', 'architecture rtl of logic_block is\nbegin\n    -- affectations ici\nend architecture;'),
        edit('assignment', 'Relier A à Y', 'Une affectation concurrente décrit une connexion permanente. Le signal à gauche de <= reçoit la valeur de l’expression à droite. Le point-virgule termine l’instruction.', 'assignment', 'Y <= A;', 'Dans la zone entre begin et end architecture, affecte l’entrée A à la sortie Y.'),
        { id: 'verify', title: 'Tester le circuit', text: 'Clique sur « Vérifier le code » : le simulateur essaie A=0 puis A=1 et compare Y à la table.', action: 'verify', focus: ['[data-tutorial="vhdl-verify"]', '[data-tutorial="vhdl-truth"]'] },
        { id: 'finish', title: 'Premier circuit terminé', text: 'Tu as déclaré une interface, écrit une architecture et affecté une entrée à une sortie. La table de vérité confirme les deux cas.', action: 'finish', focus: ['[data-tutorial="vhdl-editor"]', '[data-tutorial="vhdl-truth"]'] }
    ],
    and: verificationSteps('La porte AND en VHDL', 'and combine deux valeurs. Le résultat vaut 1 seulement si la valeur de gauche et celle de droite valent toutes les deux 1.', 'Y <= A and B;', 'A et B sont les deux opérandes ; and est l’opérateur ; Y reçoit le résultat.', 'Dans l’affectation de Y déjà présente, remplace l’expression par une combinaison de A et B. Garde le point-virgule.', 'operator-and'),
    or: verificationSteps('La porte OR en VHDL', 'or combine deux valeurs. Le résultat vaut 1 dès qu’au moins une des deux valeurs vaut 1.', 'Y <= A or B;', 'A et B sont les opérandes ; or est l’opérateur ; Y reçoit le résultat.', 'Dans l’affectation de Y, remplace l’expression par une combinaison où une seule entrée active suffit.', 'operator-or'),
    combine: verificationSteps('Parenthèses et expressions', 'Les parenthèses regroupent une partie du calcul. Ici, le groupe entre parenthèses est évalué avant le reste de l’expression.', 'Y <= A and (A or B);', 'Le groupe (A or B) est calculé d’abord, puis son résultat est combiné avec A.', 'Écris une expression qui combine and et or. Mets un des calculs entre parenthèses pour montrer clairement le regroupement.', 'parenthesized-mix'),
    not: verificationSteps('L’opérateur NOT', 'not inverse une valeur logique : 0 devient 1 et 1 devient 0. Il s’écrit juste avant la valeur ou le groupe à inverser.', 'Y <= not A;', 'not est un opérateur unaire : il agit sur une seule valeur, ici A.', 'Dans l’affectation de Y, inverse la valeur de A.', 'operator-not'),
    'three-inputs': [
        guide('ports-concept', 'Lire une troisième entrée', 'Un port d’entrée donne au circuit un signal à lire. C est déjà déclaré comme entrée dans la liste des ports.', 'C : in std_logic;', ['[data-tutorial="vhdl-editor"]']),
        guide('ports-edit', 'Repérer les ports', 'Dans port (...), repère les entrées A, B et C et la sortie Y. Les points-virgules séparent les déclarations.', 'port (\n    A : in std_logic;\n    B : in std_logic;\n    C : in std_logic;\n    Y : out std_logic\n);', ['[data-tutorial="vhdl-editor"]']),
        guide('three-input-logic', 'Combiner trois signaux', 'Une expression peut combiner plus de deux signaux. Pour une chaîne de AND, ajoute l’opérateur entre chaque paire de valeurs ; le résultat vaut 1 si chacune vaut 1.', 'A and B and C'),
        edit('three-input-edit', 'Écrire l’expression à trois entrées', 'L’affectation de Y est déjà amorcée. Ajoute l’entrée C à l’expression pour que les trois valeurs participent au résultat.', 'uses-three-inputs', 'A and B and C'),
        { id: 'verify', title: 'Tester les huit cas', text: 'Trois entrées donnent 2 × 2 × 2, soit huit combinaisons. Vérifie que le résultat correspond à chaque ligne.', action: 'verify', focus: ['[data-tutorial="vhdl-verify"]', '[data-tutorial="vhdl-truth"]'] },
        { id: 'finish', title: 'Troisième entrée comprise', text: 'Tu as utilisé la troisième entrée dans une expression. Tu peux terminer le didacticiel.', action: 'finish', focus: ['[data-tutorial="vhdl-editor"]', '[data-tutorial="vhdl-truth"]'] }
    ],
    nand: verificationSteps('L’opérateur NAND', 'nand combine deux valeurs comme AND, puis inverse le résultat. Il vaut donc 0 seulement quand les deux valeurs valent 1.', 'Y <= A nand B;', 'nand est un opérateur binaire : il reçoit deux opérandes et produit un résultat inversé.', 'Remplace l’expression de Y par l’opération qui renvoie 0 uniquement quand A et B valent toutes les deux 1.', 'operator-nand'),
    nor: verificationSteps('L’opérateur NOR', 'nor combine deux valeurs comme OR, puis inverse le résultat. Il vaut 1 seulement lorsque les deux valeurs valent 0.', 'Y <= A nor B;', 'nor est un opérateur binaire. Le point-virgule termine toujours l’affectation.', 'Remplace l’expression de Y par l’opération qui reste à 1 lorsque A et B sont toutes les deux inactives.', 'operator-nor'),
    xor: verificationSteps('L’opérateur XOR', 'xor compare deux valeurs : le résultat vaut 1 quand elles sont différentes et 0 quand elles sont identiques.', 'Y <= A xor B;', 'A et B sont comparées par xor ; le résultat est affecté à Y.', 'Écris l’opération qui signale si les deux entrées ont des valeurs différentes.', 'operator-xor'),
    xnor: verificationSteps('L’opérateur XNOR', 'xnor compare deux valeurs : le résultat vaut 1 quand elles sont identiques.', 'Y <= A xnor B;', 'xnor prend deux opérandes et fournit un seul bit à Y.', 'Écris l’opération qui signale si les deux entrées ont la même valeur.', 'operator-xnor'),
    signals: [
        guide('signal-purpose', 'Pourquoi un signal intermédiaire ?', 'Un signal intermédiaire nomme un résultat calculé pour le réutiliser ailleurs. Il se déclare dans l’architecture, entre is et begin, avec le mot-clé signal.', 'signal AB : std_logic;', ['[data-tutorial="vhdl-editor"]']),
        edit('signal-declaration', 'Déclarer AB', 'La zone entre is et begin sert aux déclarations. Ajoute AB comme signal de type std_logic. signal introduit le nom ; les deux-points séparent le nom du type ; le point-virgule termine la déclaration.', 'signal-declaration', 'signal AB : std_logic;', 'La zone de déclaration est modifiable. Écris la déclaration avant begin ; les affectations restent après begin.'),
        guide('signal-use', 'Affecter et réutiliser AB', 'Après begin, écris une affectation concurrente pour AB. Tu peux ensuite employer AB comme une entrée dans une autre affectation. Le fil logique passe ainsi par un nom intermédiaire.', 'AB <= A and B;\nY <= AB or C;', ['[data-tutorial="vhdl-editor"]']),
        edit('signal-assignments', 'Écrire les deux affectations', 'Dans la zone après begin, calcule d’abord AB avec A et B. Ensuite, utilise AB et C pour produire Y. Les deux instructions se terminent chacune par un point-virgule.', 'signal-assignments', 'AB <= A and B;\nY <= AB or C;', 'Écris une affectation pour AB, puis une pour Y. La déclaration de AB se trouve au-dessus de begin.'),
        { id: 'verify', title: 'Vérifier le signal intermédiaire', text: 'Le simulateur calcule AB avant de l’utiliser dans Y. Vérifie les huit combinaisons et regarde les deux colonnes de sorties.', action: 'verify', focus: ['[data-tutorial="vhdl-verify"]', '[data-tutorial="vhdl-truth"]'] },
        { id: 'finish', title: 'Signal intermédiaire compris', text: 'Tu as déclaré un signal, lui as affecté un résultat, puis l’as réutilisé dans une autre expression.', action: 'finish', focus: ['[data-tutorial="vhdl-editor"]', '[data-tutorial="vhdl-truth"]'] }
    ],
    'multi-output': [
        guide('output-ports', 'Plusieurs sorties', 'Une sortie est un port de direction out. Une entité peut déclarer plusieurs ports : sépare-les par des points-virgules dans port (...).', 'SUM : out std_logic;\nCARRY : out std_logic', ['[data-tutorial="vhdl-editor"]']),
        guide('add-output-port', 'Repérer les ports', 'La liste contient déjà les entrées A et B et les sorties SUM et CARRY. Repère les directions in et out.', 'port (\n    A : in std_logic;\n    B : in std_logic;\n    SUM : out std_logic;\n    CARRY : out std_logic\n);', ['[data-tutorial="vhdl-editor"]']),
        guide('output-assignment', 'Affecter chaque sortie', 'Chaque sortie a sa propre affectation concurrente. Le nom à gauche de <= est le port que tu pilotes ; l’expression à droite détermine sa valeur.', 'SUM <= A xor B;\nCARRY <= A and B;', ['[data-tutorial="vhdl-editor"]']),
        edit('write-output-assignments', 'Écrire SUM et CARRY', 'Écris une affectation de somme binaire dans SUM et une affectation de retenue dans CARRY. Termine chaque ligne avec son propre point-virgule.', 'multiple-outputs', 'SUM <= A xor B;\nCARRY <= A and B;', 'Les ports sont en place. Écris maintenant une ligne d’affectation par sortie.'),
        { id: 'verify', title: 'Vérifier les deux sorties', text: 'Vérifie les quatre combinaisons. Les deux sorties sont évaluées en parallèle et leurs résultats sont affichés séparément.', action: 'verify', focus: ['[data-tutorial="vhdl-verify"]', '[data-tutorial="vhdl-truth"]'] },
        { id: 'finish', title: 'Plusieurs sorties comprises', text: 'Tu as déclaré deux sorties et décrit chacune avec une affectation concurrente.', action: 'finish', focus: ['[data-tutorial="vhdl-editor"]', '[data-tutorial="vhdl-truth"]'] }
    ],
    'when-else': verificationSteps('L’affectation conditionnelle', 'when ... else choisit une expression selon une condition. La valeur après when est utilisée si la condition est vraie ; celle après else sert sinon.', 'Y <= A when SEL = \'1\' else B;', 'SEL = \'1\' teste le signal de sélection ; when et else introduisent les deux choix.', 'Dans l’affectation de Y, choisis A quand SEL vaut 1, et B dans l’autre cas.', 'when-else'),
    'with-select': verificationSteps('L’affectation with select', 'with ... select choisit une expression selon la valeur d’un signal. Chaque when associe une valeur de sélection à une branche ; others couvre les autres valeurs.', 'with SEL select Y <= A when \'0\', B when others;', 'SEL est le signal observé, Y reçoit le résultat, et others fournit une branche de repli.', 'Dans la zone après begin, écris une sélection : utilise A quand SEL vaut 0, et B pour les autres valeurs.', 'with-select')
};

export function getVhdlTutorial(level) {
    return level?.tutorial ? VHDL_TUTORIALS[level.tutorial] || [] : [];
}
