// Règles officielles : manches de 11 points avec 2 d'écart, service alterné tous les 2 points puis à chaque point à 10-10.
export class Rules {
  /** win : manches à gagner (1, 2 ou 3) ; first : premier serveur (0 ou 1). */
  constructor(win = 2, first = 0) { this.win = win; this.first = first; this.sets = [0, 0]; this.pts = [0, 0]; this.log = []; this.over = false; this.winner = -1; this.begin(); }
  get setNo() { return this.sets[0] + this.sets[1]; }
  /** Serveur du point en cours, déduit du score : jamais désynchronisé. Le premier serveur change à chaque manche. */
  get server() { const n = this.pts[0] + this.pts[1], f = (this.first + this.setNo) % 2; return (f + (this.pts[0] >= 10 && this.pts[1] >= 10 ? n : Math.floor(n / 2))) % 2; }
  begin() { this.phase = 'serve'; this.turn = this.server; this.bounced = false; this.net = false; this.shots = 0; this.res = null; }
  end(winner, why) { if (!this.res) { this.prev = this.phase; this.res = { winner, why }; this.phase = 'done'; } return this.res; }
  let() { if (!this.res) { this.prev = this.phase; this.res = { winner: -1, why: 'let' }; this.phase = 'done'; } return this.res; }
  /** Raquette du joueur s. dead : la balle serait sortie sans toucher la table (volée derrière la ligne). */
  hit(s, dead = false) {
    if (this.res) return this.res;
    if (this.phase === 'serve') { if (s !== this.server) return this.end(this.server, 'obstruction'); this.phase = 'own'; this.last = s; this.shots = 1; this.net = false; return null; }
    if (s === this.last) return this.end(1 - s, 'double');
    if (!this.bounced) return dead ? this.end(s, 'out') : this.end(1 - s, 'volley');
    this.last = s; this.bounced = false; this.shots++; this.phase = 'rally'; this.net = false; return null;
  }
  /** Rebond sur la moitié de table du joueur side. */
  table(side) {
    if (this.res) return this.res; const l = this.last;
    if (this.phase === 'serve') return this.end(1 - this.server, 'serve');
    if (this.phase === 'own') { if (side !== l) return this.end(1 - l, 'serve'); this.phase = 'over'; return null; }          // 1er rebond obligatoire côté serveur
    if (this.phase === 'over') { if (side === l) return this.end(1 - l, 'serve'); if (this.net) return this.let(); this.phase = 'rally'; this.bounced = true; return null; }
    if (side === l) return this.end(1 - l, this.bounced ? 'winner' : 'net') && (this.bounced ? (this.res.winner = l, this.res) : this.res);
    if (this.bounced) return this.end(l, 'twice'); this.bounced = true; return null;
  }
  cord() { this.net = true; return null; }
  /** Sol, tranche de la table ou hors du terrain. */
  floor() {
    if (this.res) return this.res; if (this.phase === 'serve') return this.end(1 - this.server, 'missed'); const l = this.last;
    if (this.phase === 'own' || this.phase === 'over') return this.end(1 - l, 'serve');
    return this.bounced ? this.end(l, 'winner') : this.end(1 - l, this.net ? 'net' : 'out');
  }
  /** Annule une fin d'échange locale : en ligne, l'autre joueur a peut-être touché la balle. */
  undo() { if (this.res) { this.res = null; this.phase = this.prev; } }
  /** Inscrit le point. Renvoie { let, set, match }. */
  score(res = this.res) {
    const o = { let: false, set: -1, match: -1 }; if (!res || res.winner < 0) { o.let = true; this.begin(); return o; }
    const w = res.winner; this.pts[w]++; if (this.pts[w] >= 11 && this.pts[w] - this.pts[1 - w] >= 2) { this.log.push(this.pts.slice()); this.sets[w]++; o.set = w; if (this.sets[w] >= this.win) { this.over = true; this.winner = o.match = w; this.phase = 'over-match'; return o; } this.pts = [0, 0]; }
    this.begin(); return o;
  }
  get matchPoint() { for (let w = 0; w < 2; w++) if (this.sets[w] === this.win - 1 && this.pts[w] >= 10 && this.pts[w] > this.pts[1 - w]) return w; return -1; }
  get setPoint() { for (let w = 0; w < 2; w++) if (this.pts[w] >= 10 && this.pts[w] > this.pts[1 - w]) return w; return -1; }
  save() { return { win: this.win, first: this.first, sets: this.sets.slice(), pts: this.pts.slice(), log: this.log.map((x) => x.slice()) }; }
  static load(o) { const r = new Rules([1, 2, 3].includes(o.win) ? o.win : 2, o.first ? 1 : 0); const n = (a) => [Math.max(0, a?.[0] | 0), Math.max(0, a?.[1] | 0)]; r.sets = n(o.sets); r.pts = n(o.pts); r.log = Array.isArray(o.log) ? o.log.map(n) : []; if (r.sets[0] >= r.win || r.sets[1] >= r.win) { r.over = true; r.winner = r.sets[0] > r.sets[1] ? 0 : 1; } r.begin(); return r; }
}
export const WHY = { serve: 'Faute de service', missed: 'Service manqué', net: 'Filet', out: 'Dehors', twice: 'Deux rebonds', winner: 'Coup gagnant', volley: 'Balle prise de volée', double: 'Double touche', obstruction: 'Obstruction', let: 'Filet au service : à rejouer' };
