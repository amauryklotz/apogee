// Plan de cave en 3D : un caisson de cave à vin, des clayettes en bois, des bouteilles couchées.
// Three.js n'est chargé (import dynamique) qu'à la première ouverture de la vue 3D.
// Rendu à la demande : on ne dessine que quand quelque chose change, jamais en boucle.
import { estTeteBeche, nomEtagere, facadeDe } from './rangements.js';
import { esc, PASTILLES, COULEURS_STATUT } from './util.js';

/* ---------- Préférences (localStorage) ---------- */
const CLE_VUE = 'apogee-plan-vue';
const CLE_VIDES = 'apogee-plan3d-vides';
export const lireVue = () => (localStorage.getItem(CLE_VUE) === '3d' ? '3d' : 'face');
export const ecrireVue = (vue) => localStorage.setItem(CLE_VUE, vue === '3d' ? '3d' : 'face');
const lireVides = () => localStorage.getItem(CLE_VIDES) !== 'non';
const ecrireVides = (v) => localStorage.setItem(CLE_VIDES, v ? 'oui' : 'non');

export function webglDisponible() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_lose_context');
    if (ext) ext.loseContext();
    return true;
  } catch (e) { return false; }
}

/* ---------- Géométrie du caisson (en centimètres, proportions d'une Liebherr WK 201-21) ---------- */
const LARGEUR_UTILE = 60;     // largeur intérieure visée
const LONG = 30;              // longueur d'une bordelaise
const R_MAX = 3.75;           // rayon d'une bordelaise (7,5 cm de diamètre)
const PROFONDEUR = 32;        // profondeur intérieure : à peu près la longueur d'une bouteille
const EPAISSEUR_CLAYETTE = 1.6;
const JEU = 1.5;              // espace libre entre le dessus d'une zone de bouteilles et la clayette du dessus
const MUR = 3.5;              // épaisseur des parois
const H_COUCHE = Math.sqrt(3) / 2;

// Calcule la place de chaque case et les clayettes. Fonction pure, sans Three.js.
// Place p : couche = floor(p / parCouche), i = p % parCouche ; i pair = cul vers l'avant (+z), i impair = col vers l'avant.
// Empilement en nid d'abeille : couche k à y = rayon + k x pas x sqrt(3)/2, couches impaires décalées d'un demi-pas en x.
export function calculerDisposition(rangement, colonnesDe) {
  const tb = estTeteBeche(rangement);
  const info = rangement.etageres.map((e) => {
    if (tb) { const par = e.parCouche || e.places; return { tb: true, par, couches: e.couches || 1 }; }
    const cols = colonnesDe(e.places); return { tb: false, par: cols, cols, couches: Math.ceil(e.places / cols) };
  });
  const maxPar = Math.max(1, ...info.map((f) => f.par));
  const decalage = info.some((f) => f.couches > 1);
  const pas = Math.min(LARGEUR_UTILE / (maxPar + 0.5), 7.6);
  const rayon = Math.min(R_MAX, pas * 0.4925);
  const largeur = (maxPar + 0.5) * pas;
  info.forEach((f) => { f.hauteur = (f.couches - 1) * pas * H_COUCHE + 2 * rayon; });

  // De bas en haut : la base d'abord (sur le plancher), puis les clayettes de la dernière à la première.
  const nb = rangement.etageres.length; const ordre = [];
  rangement.etageres.forEach((e, i) => { if (e.base) ordre.push(i); });
  for (let i = nb - 1; i >= 0; i--) if (!rangement.etageres[i].base) ordre.push(i);

  const cases = []; const clayettes = []; const zones = [];
  let y0 = 0;
  ordre.forEach((idx, k) => {
    const e = rangement.etageres[idx]; const f = info[idx];
    const zone = { e: idx, bas: y0, haut: y0 + f.hauteur + JEU }; zones.push(zone);
    for (let p = 0; p < e.places; p++) {
      let couche; let i; let cul = true; let x;
      if (f.tb) {
        couche = Math.floor(p / f.par); i = p % f.par; cul = i % 2 === 0;
        x = (i - (f.par - 1) / 2) * pas;
      } else { // grille : rangée 0 en haut (comme la vue de face), toutes les bouteilles cul vers l'avant
        const rang = Math.floor(p / f.cols); i = p % f.cols; couche = f.couches - 1 - rang;
        const dansRang = Math.min(f.cols, e.places - rang * f.cols);
        x = (i - (dansRang - 1) / 2) * pas;
      }
      if (decalage) x += (couche % 2 === 1 ? 0.25 : -0.25) * pas;
      cases.push({ e: idx, p, couche, i, x, y: y0 + rayon + couche * pas * H_COUCHE, z: 0, cul, zone });
    }
    y0 += f.hauteur + JEU;
    if (k < ordre.length - 1) { clayettes.push({ y: y0 }); y0 += EPAISSEUR_CLAYETTE; }
  });
  return { cases, clayettes, zones, largeur, hauteur: y0, profondeur: PROFONDEUR, pas, rayon };
}

/* ---------- État de la vue montée ---------- */
let courant = null;               // { liberer }
let derniereCamera = null;       // { rangementId, position, cible } : conservée entre deux redessins du même plan
let compteurLiberations = 0;

export function libererPlan3d() {
  if (!courant) return;
  const c = courant; courant = null;
  c.liberer();
}
window.addEventListener('hashchange', () => { if (location.hash !== '#/cave/plan') libererPlan3d(); });

const html3d = `
  <div class="plan3d">
    <div class="plan3d-barre">
      <button type="button" class="plan3d-interrupteur" role="switch" data-3d="vides" aria-checked="true"><span class="plan3d-pastille"></span>Places vides</button>
      <button type="button" class="plan3d-recentrer" data-3d="recentrer">Recentrer</button>
    </div>
    <div class="plan3d-scene">
      <canvas class="plan3d-canvas" aria-label="Vue 3D du rangement" role="img"></canvas>
      <div class="plan3d-encart" hidden></div>
    </div>
    <p class="secondaire plan3d-note">Pour placer ou déplacer une bouteille, repassez en vue de face.</p>
  </div>`;

// Monte la scène dans « conteneur ». Renvoie { ok: true } ou { ok: false, message }.
export async function monterPlan3d(conteneur, { rangement, positions, parVin, couleur, surligne }) {
  libererPlan3d();
  if (!webglDisponible()) return { ok: false, message: "La vue 3D n'est pas disponible sur cet appareil (WebGL absent). Retour à la vue de face." };

  let THREE; let OrbitControls;
  try {
    THREE = await import('three');
    ({ OrbitControls } = await import('../vendor/OrbitControls.js'));
  } catch (erreur) {
    console.warn('Chargement de Three.js impossible', erreur);
    return { ok: false, message: 'La vue 3D n\'a pas pu être chargée. Retour à la vue de face.' };
  }
  if (!conteneur.isConnected) return { ok: true }; // l'écran a changé pendant le chargement

  conteneur.innerHTML = html3d;
  const racine = conteneur.querySelector('.plan3d');
  const zoneScene = conteneur.querySelector('.plan3d-scene');
  const canvas = conteneur.querySelector('canvas');
  const encart = conteneur.querySelector('.plan3d-encart');
  const interrupteur = conteneur.querySelector('[data-3d=vides]');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (erreur) {
    console.warn('WebGL indisponible', erreur);
    return { ok: false, message: "La vue 3D n'est pas disponible sur cet appareil (WebGL absent). Retour à la vue de face." };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);

  /* ----- Disposition ----- */
  const facade = facadeDe(rangement);
  const colonnesDe = (P) => Math.ceil(P / Math.ceil(P / facade));
  const dispo = calculerDisposition(rangement, colonnesDe);
  const parCase = new Map(positions.map((p) => [`${p.etagere}:${p.place}`, p]));
  const occupees = []; const vides = [];
  for (const c of dispo.cases) {
    const pos = parCase.get(`${c.e}:${c.p}`);
    if (pos) occupees.push({ ...c, pos }); else vides.push(c);
  }
  const l = dispo.largeur; const h = dispo.hauteur; const d = dispo.profondeur;

  /* ----- Scène ----- */
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(15, 1, 20, 6000);
  const aliberer = []; // tout ce qu'il faudra libérer
  const suivre = (x) => { aliberer.push(x); return x; };

  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x3a2a2e, 0.55));
  const soleil = new THREE.DirectionalLight(0xffffff, 0.8); soleil.position.set(-80, h + 100, 300); scene.add(soleil);
  const interieur = new THREE.PointLight(0xffe2b0, 1500, 0, 1.6); interieur.position.set(0, h * 0.55, d * 0.5); scene.add(interieur);
  const haut = new THREE.PointLight(0xffe2b0, 870, 0, 1.6); haut.position.set(0, h - 5, d * 0.35); scene.add(haut);

  const matiere = (couleurHex, opts = {}) => suivre(new THREE.MeshStandardMaterial({ color: couleurHex, roughness: 0.7, metalness: 0.05, ...opts }));
  const boite = (w, hh, p, mat, x, y, z) => {
    const g = suivre(new THREE.BoxGeometry(w, hh, p)); const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); scene.add(m); return m;
  };

  // Caisson : parois anthracite, fond clair chaud (pour que les bouteilles ressortent), porte retirée.
  const anthracite = matiere(0x2b2628, { roughness: 0.55 });
  const fond = matiere(0x6f6062, { roughness: 0.95 });
  const parois = matiere(0x574a4d, { roughness: 0.95 });
  const zFond = -d / 2;
  const lp = d + 4; const zp = 2;                                              // les parois dépassent un peu devant
  boite(l + 2 * MUR, 5, lp, anthracite, 0, -2.5, zp);                          // plancher
  boite(l + 2 * MUR, MUR, lp, anthracite, 0, h + MUR / 2, zp);                 // plafond
  const hMur = h + 5 + MUR; const yMur = (h + MUR - 5) / 2;
  boite(MUR, hMur, lp, anthracite, -(l + MUR) / 2, yMur, zp);                  // paroi gauche
  boite(MUR, hMur, lp, anthracite, (l + MUR) / 2, yMur, zp);                   // paroi droite
  boite(l, h, 1, fond, 0, h / 2, zFond - 0.5);                                 // fond
  boite(0.3, h, d, parois, -l / 2 + 0.15, h / 2, 0);                           // doublure gauche
  boite(0.3, h, d, parois, l / 2 - 0.15, h / 2, 0);                            // doublure droite
  boite(l + 2 * MUR, 4, 6, matiere(0x1c1719), 0, -7, d / 2 - 4);               // pied

  // Clayettes en bois clair (légères rainures par une petite texture).
  const toile = document.createElement('canvas'); toile.width = 128; toile.height = 128;
  const g2 = toile.getContext('2d');
  g2.fillStyle = '#dcbf92'; g2.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 128; i += 8) { g2.fillStyle = i % 16 === 0 ? 'rgba(140,106,47,0.22)' : 'rgba(255,240,210,0.18)'; g2.fillRect(i, 0, 3, 128); }
  const textureBois = suivre(new THREE.CanvasTexture(toile));
  textureBois.colorSpace = THREE.SRGBColorSpace; textureBois.wrapS = textureBois.wrapT = THREE.RepeatWrapping; textureBois.repeat.set(Math.max(1, Math.round(l / 12)), 1);
  const bois = matiere(0xffffff, { map: textureBois, roughness: 0.6 });
  const tranche = matiere(0xe8cfa6, { roughness: 0.6 });
  dispo.clayettes.forEach((c) => {
    const m = boite(l - 0.4, EPAISSEUR_CLAYETTE, d - 0.4, bois, 0, c.y + EPAISSEUR_CLAYETTE / 2, 0);
    // tranche avant plus claire
    boite(l - 0.4, EPAISSEUR_CLAYETTE, 0.3, tranche, 0, m.position.y, d / 2 - 0.35);
  });

  /* ----- Bouteille bordelaise simplifiée : corps, épaule, goulot ----- */
  // Profil (rayon, hauteur) en cm : piqûre au cul, corps, épaule haute, goulot, bague. Le rayon est ramené à celui du pas du caisson.
  const k = dispo.rayon / R_MAX;
  const profil = [[0, 1.4], [1.2, 1.15], [2.0, 0.45], [2.6, 0], [3.3, 0.05], [3.65, 0.5], [3.75, 1.6], [3.75, 16.8], [3.55, 18], [3.0, 19.6], [2.1, 21.4], [1.5, 23], [1.3, 24.2], [1.3, 25.6], [1.5, 26], [1.5, LONG], [0, LONG]]
    .map(([r, y]) => new THREE.Vector2(r * k, y));
  const geoBouteille = suivre(new THREE.LatheGeometry(profil, 20));
  { // couleurs de sommets (multipliées par la couleur du vin) : piqûre du cul plus sombre, capsule dorée sombre
    const pos = geoBouteille.attributes.position; const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i); const rad = Math.hypot(pos.getX(i), pos.getZ(i)) / k;
      let c = [1, 1, 1];
      if (y < 1.5 && rad < 2.3) c = [0.42, 0.4, 0.4];       // piqûre
      else if (y > 25.7) c = [0.66, 0.52, 0.26];            // capsule
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
    }
    geoBouteille.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  geoBouteille.translate(0, -LONG / 2, 0);
  geoBouteille.rotateX(-Math.PI / 2); // axe exactement le long de z : cul vers +z (l'avant), goulot vers -z

  const aff = new THREE.Object3D();
  const poser = (mesh, i, c, echelle) => {
    aff.position.set(c.x, c.y, c.z);
    aff.rotation.set(0, c.cul ? 0 : Math.PI, 0);
    aff.scale.set(echelle[0], echelle[1], echelle[2]);
    aff.updateMatrix(); mesh.setMatrixAt(i, aff.matrix);
  };
  const couleurPlace = (c) => {
    const x = parVin.get(c.pos.vinId); const vin = x ? x.vin : {};
    if (couleur === 'statut' && x) return COULEURS_STATUT[x.statut.phase].fond;
    return PASTILLES[vin.couleur] || PASTILLES.Autre;
  };

  let meshOccupees = null; let meshVides = null; let meshHalo = null;
  const matVerre = suivre(new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.1, vertexColors: true }));
  if (occupees.length) {
    meshOccupees = new THREE.InstancedMesh(geoBouteille, matVerre, occupees.length);
    occupees.forEach((c, i) => { poser(meshOccupees, i, c, [1, 1, 1]); meshOccupees.setColorAt(i, new THREE.Color(couleurPlace(c))); });
    meshOccupees.instanceMatrix.needsUpdate = true; meshOccupees.instanceColor.needsUpdate = true;
    meshOccupees.computeBoundingSphere();
    scene.add(meshOccupees);
    // Halo doré autour des bouteilles sélectionnées ou mises en évidence.
    const matHalo = suivre(new THREE.MeshBasicMaterial({ color: 0xc9a66b, side: THREE.BackSide }));
    meshHalo = new THREE.InstancedMesh(geoBouteille, matHalo, occupees.length);
    meshHalo.count = 0; meshHalo.frustumCulled = false; scene.add(meshHalo);
  }
  if (vides.length) {
    const matFantome = suivre(new THREE.MeshBasicMaterial({ color: 0xfbf8f3, transparent: true, opacity: 0.085, depthWrite: false, vertexColors: false }));
    meshVides = new THREE.InstancedMesh(geoBouteille, matFantome, vides.length);
    vides.forEach((c, i) => poser(meshVides, i, c, [1, 1, 1]));
    meshVides.instanceMatrix.needsUpdate = true; meshVides.frustumCulled = false; meshVides.renderOrder = 2;
    scene.add(meshVides);
  }

  const halos = (indices) => {
    if (!meshHalo) return;
    indices.forEach((idx, k) => poser(meshHalo, k, occupees[idx], [1.13, 1.13, 1.04]));
    meshHalo.count = indices.length; meshHalo.instanceMatrix.needsUpdate = true;
  };

  /* ----- Caméra et contrôles ----- */
  const centre = new THREE.Vector3(0, h / 2, 0);
  const tan = Math.tan((camera.fov * Math.PI) / 360);
  let tailleScene = { w: 390, h: 520 };
  const distanceAjustee = () => {
    const aspect = tailleScene.w / tailleScene.h;
    const dV = (h / 2 + 10) / tan; const dH = ((l / 2 + MUR + 6) / tan) / aspect;
    return Math.max(dV, dH) * 1.04 + d / 2;
  };
  // Trois-quarts face : azimut 22° vers la droite, élévation 13°.
  const placerCameraInitiale = (theta = 0.384, phi = Math.PI / 2 - 0.227) => {
    const dist = distanceAjustee();
    camera.position.set(
      centre.x + dist * Math.sin(phi) * Math.sin(theta), centre.y + dist * Math.cos(phi), centre.z + dist * Math.sin(phi) * Math.cos(theta)
    );
    controls.target.copy(centre); camera.lookAt(centre); controls.update();
  };

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = false; // pas d'inertie : elle exigerait une boucle de rendu continue
  controls.enablePan = true; controls.screenSpacePanning = true;
  controls.rotateSpeed = 0.8; controls.zoomSpeed = 0.9;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  controls.minPolarAngle = 0.55; controls.maxPolarAngle = 1.95;
  controls.minAzimuthAngle = -1.15; controls.maxAzimuthAngle = 1.15;
  controls.minDistance = 100; controls.maxDistance = 3000;

  let rendus = 0; let attente = false;
  const dessiner = () => { attente = false; if (!courant) return; renderer.render(scene, camera); rendus++; };
  const demander = () => { if (!attente) { attente = true; requestAnimationFrame(dessiner); } };
  controls.addEventListener('change', () => {
    // La cible reste dans le caisson : on la ramène en déplaçant la caméra du même vecteur.
    const t = controls.target; const bornes = new THREE.Vector3(l / 2, h / 2, d / 2);
    const bornee = new THREE.Vector3(
      Math.max(-bornes.x, Math.min(bornes.x, t.x)), Math.max(0, Math.min(h, t.y)), Math.max(-bornes.z, Math.min(bornes.z, t.z)));
    if (!bornee.equals(t)) { camera.position.add(bornee.clone().sub(t)); t.copy(bornee); }
    demander();
  });
  const reglerDistances = () => { const dd = distanceAjustee(); controls.minDistance = dd * 0.3; controls.maxDistance = dd * 1.7; };

  const redimensionner = () => {
    const w = Math.max(200, Math.round(zoneScene.clientWidth)); const hh = Math.max(300, Math.round(zoneScene.clientHeight));
    tailleScene = { w, h: hh };
    renderer.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix(); reglerDistances(); demander();
  };

  /* ----- Sélection (toucher) et encart ----- */
  const raycaster = new THREE.Raycaster(); const ptr = new THREE.Vector2();
  const toucherEn = (clientX, clientY) => {
    if (!meshOccupees) return -1;
    const r = canvas.getBoundingClientRect();
    ptr.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ptr, camera);
    // Une paroi ou une clayette devant la bouteille la masque : on compare avec le reste de la scène.
    const touche = raycaster.intersectObject(meshOccupees, false);
    if (!touche.length) return -1;
    const mur = raycaster.intersectObjects(scene.children.filter((o) => o.isMesh && !o.isInstancedMesh), false);
    if (mur.length && mur[0].distance < touche[0].distance) return -1;
    return touche[0].instanceId;
  };

  let selection = -1;
  const fermerEncart = () => { selection = -1; encart.hidden = true; halos(surlignes); demander(); };
  const selectionner = (idx) => {
    const c = occupees[idx]; if (!c) return false;
    const x = parVin.get(c.pos.vinId); const vin = x ? x.vin : {};
    selection = idx;
    const titre = vin.domaine || vin.cuvee || 'Vin';
    const sousTitre = [vin.domaine && vin.cuvee ? vin.cuvee : '', vin.millesime || 'Non millésimé'].filter(Boolean).join(' · ');
    encart.innerHTML = `<div class="plan3d-encart-texte"><strong>${esc(titre)}</strong><span>${esc(sousTitre)}</span>
        <span class="plan3d-encart-lieu">${esc(nomEtagere(rangement, c.e))} · place ${c.p + 1}</span></div>
      <div class="plan3d-encart-actions"><a class="bouton bouton-principal" href="#/vin/${vin.id}" data-3d="fiche">Voir la fiche</a>
      <button type="button" class="plan3d-fermer" data-3d="fermer" aria-label="Fermer">×</button></div>`;
    // L'encart passe en haut quand la bouteille est dans la moitié basse, pour ne pas la masquer.
    const ecran = new THREE.Vector3(c.x, c.y, c.z).project(camera);
    encart.classList.toggle('plan3d-encart-haut', ecran.y < 0);
    encart.hidden = false; halos([idx]); demander();
    return true;
  };

  const surlignes = surligne ? occupees.map((c, i) => (c.pos.vinId === surligne ? i : -1)).filter((i) => i >= 0) : [];
  halos(surlignes);

  // Un toucher « bref et immobile » sélectionne ; un glissement ou un pincement fait tourner / zoomer.
  let depart = null; let nbDoigts = 0; let multi = false;
  canvas.addEventListener('pointerdown', (ev) => {
    nbDoigts++; if (nbDoigts > 1) multi = true;
    if (nbDoigts === 1) { multi = false; depart = { x: ev.clientX, y: ev.clientY, t: performance.now() }; }
  });
  const fin = (ev) => {
    nbDoigts = Math.max(0, nbDoigts - 1);
    if (nbDoigts === 0 && depart && !multi && ev.type === 'pointerup') {
      const dx = ev.clientX - depart.x; const dy = ev.clientY - depart.y;
      if (dx * dx + dy * dy < 100 && performance.now() - depart.t < 700) {
        const idx = toucherEn(ev.clientX, ev.clientY);
        if (idx >= 0) selectionner(idx); else if (selection >= 0) fermerEncart();
      }
    }
    if (nbDoigts === 0) depart = null;
  };
  canvas.addEventListener('pointerup', fin); canvas.addEventListener('pointercancel', fin);

  /* ----- Barre : places vides, recentrer ----- */
  let videsVisibles = lireVides();
  const majVides = () => {
    interrupteur.setAttribute('aria-checked', String(videsVisibles));
    if (meshVides) meshVides.visible = videsVisibles;
    demander();
  };
  racine.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-3d]'); if (!b) return;
    const action = b.dataset['3d'];
    if (action === 'vides') { videsVisibles = !videsVisibles; ecrireVides(videsVisibles); majVides(); }
    else if (action === 'recentrer') { placerCameraInitiale(); fermerEncart(); }
    else if (action === 'fermer') fermerEncart();
  });

  /* ----- Perte du contexte WebGL (iOS peut le reprendre en arrière-plan) ----- */
  canvas.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); });
  canvas.addEventListener('webglcontextrestored', () => demander());

  /* ----- Libération ----- */
  const observateur = new ResizeObserver(() => redimensionner());
  const liberer = () => {
    derniereCamera = { rangementId: rangement.id, position: camera.position.toArray(), cible: controls.target.toArray() };
    observateur.disconnect();
    controls.dispose();
    aliberer.forEach((x) => x.dispose && x.dispose());
    [meshOccupees, meshVides, meshHalo].forEach((m) => m && m.dispose());
    renderer.dispose();
    const ext = renderer.getContext().getExtension('WEBGL_lose_context');
    if (ext) ext.loseContext();
    canvas.remove();
    compteurLiberations++;
    window.__apogee3d = null; window.__apogee3dLiberations = compteurLiberations;
  };
  courant = { liberer };

  /* ----- Mise en route ----- */
  redimensionner();
  placerCameraInitiale();
  if (derniereCamera && derniereCamera.rangementId === rangement.id) {
    camera.position.fromArray(derniereCamera.position); controls.target.fromArray(derniereCamera.cible); controls.update();
  }
  majVides();
  observateur.observe(zoneScene);
  demander();

  // Crochet de test : nombre d'instances, sélection par index, position à l'écran.
  window.__apogee3d = {
    instances: occupees.length + vides.length, occupees: occupees.length, vides: vides.length,
    get rendus() { return rendus; }, get videsVisibles() { return videsVisibles; }, get selection() { return selection; },
    get camera() { return { position: camera.position.toArray(), cible: controls.target.toArray() }; },
    get geometries() { return renderer.info.memory.geometries; },
    couleurInstance: (i) => { const c = new THREE.Color(); meshOccupees.getColorAt(i, c); return `#${c.getHexString().toUpperCase()}`; },
    orientations: () => occupees.map((c) => ({ e: c.e, p: c.p, cul: c.cul })),
    selectionner,
    centreEcran: (i) => {
      const c = occupees[i]; if (!c) return null;
      const v = new THREE.Vector3(c.x, c.y, c.z + (c.cul ? 1 : -1) * 0.2).project(camera);
      const r = canvas.getBoundingClientRect();
      const x = r.left + ((v.x + 1) / 2) * r.width; const y = r.top + ((1 - v.y) / 2) * r.height;
      return toucherEn(x, y) === i ? { x, y } : null; // null : la bouteille est masquée à cet endroit
    },
    cadrerEtagere: (e) => { // pour les tests : zoom sur une étagère
      const cs = dispo.cases.filter((c) => c.e === e); if (!cs.length) return;
      const ys = cs.map((c) => c.y); const cible = new THREE.Vector3(0, (Math.min(...ys) + Math.max(...ys)) / 2 - 3, 0);
      controls.target.copy(cible); camera.position.set(cible.x + 150, cible.y + 85, cible.z + 400); controls.update(); demander();
    },
    vue: (theta, phi) => { placerCameraInitiale(theta, phi); demander(); }, // pour les tests : caméra à un angle donné
    geometrie: () => { // pour les tests : position, axe et repères de chaque instance (occupées puis vides)
      const m = new THREE.Matrix4();
      const lire = (mesh, i, kind, c) => { mesh.getMatrixAt(i, m); const e = m.elements;
        return { kind, e: c.e, p: c.p, couche: c.couche, i: c.i, bas: c.zone.bas, haut: c.zone.haut, pos: [e[12], e[13], e[14]], axe: [e[8], e[9], e[10]] }; };
      return {
        pas: dispo.pas, rayon: dispo.rayon, largeur: l, hauteur: h, profondeur: d, longueur: LONG, clayettes: dispo.clayettes.map((c) => c.y), epaisseurClayette: EPAISSEUR_CLAYETTE,
        places: [...occupees.map((c, k) => lire(meshOccupees, k, 'occupee', c)), ...vides.map((c, k) => lire(meshVides, k, 'vide', c))]
      };
    },
    pivoter: (dx, dy) => { // pour les tests : fait tourner la caméra comme un glissement
      const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      s.theta += dx; s.phi += dy; camera.position.copy(new THREE.Vector3().setFromSpherical(s).add(controls.target));
      controls.update(); demander();
    }
  };
  return { ok: true };
}
