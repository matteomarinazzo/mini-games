// Éléments partagés par le menu et le jeu : étoiles, règles, fenêtres.
export const STAR = '<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.800l3.100 6.500 7.100.900-5.200 4.900 1.400 7L12 17.600 5.600 21.100l1.400-7L1.800 9.200l7.100-.900z"/></svg>';
export const stars = n => `<span class="stars" role="img" aria-label="${n} étoile${n > 1 ? 's' : ''} sur 3">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}">${STAR}</i>`).join('')}</span>`;

const RULES = `<button class="modal-close" data-close aria-label="Fermer">✕</button>
<h2>📖 Règles de Code Builder</h2>
<section><h3>🎯 Objectif</h3><ul>
<li>Chaque niveau cache un <strong>code de 3 ou 4 chiffres</strong>.</li>
<li>Manipule les objets, observe, puis tape le code et appuie sur <strong>Valider</strong>.</li>
<li>Parfois le code se lit directement, parfois il faut le <strong>déduire</strong>.</li></ul></section>
<section><h3>⭐ Étoiles</h3><ul>
<li><strong>1 seul essai</strong> : 3 étoiles.</li><li><strong>2 à 4 essais</strong> : 2 étoiles.</li><li><strong>5 essais ou plus</strong> : 1 étoile.</li>
<li>Les essais sont illimités et ton meilleur résultat est toujours conservé.</li></ul></section>
<section><h3>🖐️ Commandes</h3><ul>
<li><strong>Glisser</strong> (doigt ou souris) pour déplacer, tourner, frotter.</li>
<li><strong>Toucher</strong> pour basculer, retourner ou actionner.</li>
<li>Touche une case du code pour la remplir <strong>dans l'ordre que tu veux</strong>.</li>
<li>Au clavier : <strong>0 à 9</strong>, <strong>flèches</strong>, <strong>Retour arrière</strong>, <strong>Entrée</strong> pour valider, <strong>Échap</strong> pour la pause.</li></ul></section>
<section><h3>💡 Aide</h3><ul>
<li>Rien ne signale une bonne position : <strong>à toi d'observer</strong>.</li>
<li>Deux indices par niveau, <strong>sans effet sur les étoiles</strong>.</li>
<li>Le bouton de remise en place range les objets sans effacer tes essais.</li></ul></section>
<section><h3>💾 Progression</h3><ul>
<li>Réussir un niveau débloque le suivant. Les niveaux terminés restent rejouables.</li>
<li>Tout est sauvegardé sur cet appareil, même la position des objets.</li></ul></section>`;

let opener = null;
export const isOpen = () => !!document.querySelector('.overlay.open');
export function open(id) {
    const o = document.querySelector('.overlay#' + id);
    if (id === 'rulesOverlay' && !o.firstElementChild.childElementCount) o.firstElementChild.innerHTML = RULES;
    opener = document.activeElement;
    o.classList.add('open');
    (o.querySelector('[data-focus]') || o.querySelector('button'))?.focus({ preventScroll: true });
    o.firstElementChild.scrollTop = 0;
}
export function close(id) {
    document.querySelector('.overlay#' + id).classList.remove('open');
    opener?.focus?.({ preventScroll: true }); opener = null;
}
// Fermeture : croix, ou clic à côté de la fenêtre
export function bindOverlays(onClose = () => { }) {
    for (const o of document.querySelectorAll('.overlay[data-soft]')) o.addEventListener('click', e => {
        if (e.target === o || e.target.closest('[data-close]')) { close(o.id); onClose(o.id); }
    });
}
