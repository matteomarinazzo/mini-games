export const GUIDE = {
  classic: [
    ['Plateau', '64 cases. Le blanc est en bas sur l’écran du blanc, le noir est en bas sur celui du noir.'],
    ['Camps', 'Blanc contre noir. Le blanc joue en premier, puis le noir.'],
    ['Coups', 'Les coups des échecs : roque, prise en passant, promotion au choix (dame, tour, fou ou cavalier). L’IA prend la dame.'],
    ['Fin', 'Échec et mat : celui qui mate gagne. Pat : match nul. Triple répétition : match nul. Pas de règle des cinquante coups, pas de nulle par matériel insuffisant.']
  ],
  three: [
    ['Plateau', 'Un hexagone fait de trois quarts de 8×4 cases, soit 96 cases. Ta couleur est en bas.'],
    ['Camps', 'Chacun pour soi : blanc, noir, rouge. Ordre de jeu : blanc, noir, rouge.'],
    ['Coups', 'Dans ton quart, comme aux échecs. Au centre, six cases se touchent par la pointe. Une diagonale qui y arrive se coupe en deux, vers les deux cases de la même couleur : le fou choisit sa voie et ne change jamais de couleur. La tour suit les côtés et traverse les coutures. Au centre, le roi peut rejoindre les cases qui touchent le point, sauf celle d’en face. Le cavalier peut avoir plus de huit arrivées. Un pion avance vers une base adverse : vers le centre dans son quart, vers le bord dans un autre. Prise en passant et promotion comme au classique. La promotion se fait au rang 1 d’un autre camp.'],
    ['Fin', 'Premier mat : le matant prend les pièces du maté, pas son roi. La partie continue à deux : le troisième joueur joue ensuite, face au matant. Le maté est troisième et ne joue plus. Mat suivant : le matant est premier, le maté deuxième. Pat ou triple répétition avant le premier mat : match nul. En finale, pat, triple répétition, roi contre roi, roi et fou contre roi ou roi et cavalier contre roi : les deux restants sont premiers ex æquo, le premier maté est troisième.']
  ],
  'four-hands': [
    ['Plateau', 'Une croix : un centre de 8×8 et quatre bras, soit 160 cases. Ton partenaire est en face, en haut de l’écran.'],
    ['Camps', 'Jaune avec rouge, contre vert avec bleu. Ordre de jeu : jaune, vert, rouge, bleu. On ne prend pas son allié.'],
    ['Coups', 'Les pions vont vers le partenaire d’en face. Promotion sur la rangée devant la base d’en face, ou par prise sur un bord de côté. Le cavalier saute le vide d’un coin. Fou, tour et dame peuvent aller jusqu’à la dernière case avant le vide, pas au-delà. L’échec du partenaire ne t’oblige pas à le parer. Ton coup ne doit mettre en échec ni ton roi ni celui du partenaire.'],
    ['Fin', 'Le premier mat d’un roi adverse fait gagner son équipe. Pas d’annexion. Triple répétition : match nul, les deux équipes à égalité.']
  ],
  'four-hands-2': [
    ['Plateau', 'La même croix, 160 cases. Les équipes sont côte à côte, pas en face.'],
    ['Camps', 'Jaune avec rouge, contre vert avec bleu. Ordre de jeu : jaune, vert, rouge, bleu. Celui d’en face est un adversaire. On ne prend pas son allié.'],
    ['Coups', 'Les pions vont vers l’adversaire d’en face. Promotion sur la rangée devant la base d’en face, ou par prise sur un bord de côté. Le cavalier saute le vide d’un coin. Fou, tour et dame peuvent aller jusqu’à la dernière case avant le vide, pas au-delà. L’échec du partenaire ne t’oblige pas à le parer. Ton coup ne doit mettre en échec ni ton roi ni celui du partenaire.'],
    ['Fin', 'Le premier mat d’un roi adverse fait gagner son équipe. Pas d’annexion. Triple répétition : match nul, les deux équipes à égalité.']
  ],
  double: [
    ['Plateau', 'Deux échiquiers collés : 8 rangs sur 16 files, soit 128 cases.'],
    ['Camps', 'Les mêmes équipes que quatre mains, face à face : jaune avec rouge, contre vert avec bleu. Ordre de jeu : jaune, vert, rouge, bleu. On ne prend pas son allié.'],
    ['Coups', 'Le roque reste sur ton échiquier. Les pièces passent d’un échiquier à l’autre, y compris en diagonale. Le pion promeut sur le dernier rang, au bord opposé. L’échec du partenaire ne t’oblige pas à le parer. Ton coup ne doit mettre en échec ni ton roi ni celui du partenaire.'],
    ['Fin', 'Le premier mat d’un roi adverse fait gagner son équipe. Pas d’annexion. Triple répétition : match nul, les deux équipes à égalité.']
  ],
  'circular-small': [
    ['Plateau', 'Un petit anneau, quatre groupes de pièces.'],
    ['Camps', 'Jaune avec rouge, contre vert avec bleu. Les alliés sont en face. Ordre de jeu : jaune, vert, rouge, bleu. On ne prend pas son allié.'],
    ['Coups', 'Les pièces vont le long de l’anneau. Pas de roque. Promotion au choix. Le pion avance le long de l’anneau, vers le groupe voisin, et promeut juste avant de l’atteindre.'],
    ['Fin', 'Le premier mat d’un roi adverse fait gagner son équipe. Si ton coup laisse ton partenaire en échec, l’équipe adverse gagne aussitôt. Pat : match nul. Pas d’annexion. Triple répétition : match nul.']
  ]
};
