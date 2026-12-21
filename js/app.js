(function () {
  "use strict";
  var CFG = window.TIRAGE_CONFIG || {};
  var params = new URLSearchParams(location.search);

  /* ---------- Outils ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  // Espace insécable avant ? ! : ;
  function fr(s) { return esc(s).replace(/ ([?!:;»])/g, "&#160;$1").replace(/« /g, "«&#160;"); }

  // Date et heure actuelles à Paris. ?simuler=2027-01-10 ou ?simuler=2027-01-10T06 pour tester.
  function maintenant() {
    var sim = params.get("simuler");
    if (sim && /^\d{4}-\d{2}-\d{2}(T\d{1,2})?$/.test(sim)) {
      var p = sim.split("T");
      return { date: p[0], heure: p[1] ? parseInt(p[1], 10) : 12 };
    }
    var f = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" });
    var o = {};
    f.formatToParts(new Date()).forEach(function (x) { o[x.type] = x.value; });
    return { date: o.year + "-" + o.month + "-" + o.day, heure: parseInt(o.hour, 10) };
  }
  function versDate(iso) { var p = iso.split("-"); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12)); }
  function formatDate(iso, opts) {
    opts = opts || {};
    var o = { timeZone: "UTC", day: "numeric", month: "long" };
    if (opts.jour !== false) o.weekday = opts.court ? "short" : "long";
    if (opts.annee !== false) o.year = "numeric";
    var s = new Intl.DateTimeFormat("fr-FR", o).format(versDate(iso));
    s = s.replace(/(^|\s)1 (?=[a-zéû])/, "$11er ");
    return opts.minuscule ? s : s.charAt(0).toUpperCase() + s.slice(1);
  }
  function ecartJours(a, b) { return Math.round((versDate(b) - versDate(a)) / 86400000); }
  function dansCombien(n) { return n === 0 ? "aujourd'hui" : n === 1 ? "demain" : "dans " + n + " jours"; }
  function ajouterJours(iso, n) { var d = versDate(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

  var ROMAIN = ["I", "II", "III", "IIII", "V", "VI"];
  var NB = { 1: "une carte", 2: "deux cartes", 3: "trois cartes", 4: "quatre cartes", 5: "cinq cartes" };

  /* ---------- Position des astres ---------- */
  // Positions géocentriques approchées (méthode de P. Schlyter, ~1 à 2' pour les planètes, ~1° pour la Lune).
  function rad(x){return x*Math.PI/180}
  function norm(x){x%=360;return x<0?x+360:x}
  function astro(iso){
    var p=iso.split("-"); var jd=Date.UTC(+p[0],+p[1]-1,+p[2],12)/86400000+2440587.5; var d=jd-2451543.5;
    function orb(N,i,w,a,e,M){
      M=rad(norm(M)); var E=M+e*Math.sin(M)*(1+e*Math.cos(M));
      for(var k=0;k<6;k++)E=E-(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
      var xv=a*(Math.cos(E)-e), yv=a*Math.sqrt(1-e*e)*Math.sin(E);
      var v=Math.atan2(yv,xv), r=Math.hypot(xv,yv); N=rad(N);i=rad(i);w=rad(w);
      return {x:r*(Math.cos(N)*Math.cos(v+w)-Math.sin(N)*Math.sin(v+w)*Math.cos(i)), y:r*(Math.sin(N)*Math.cos(v+w)+Math.cos(N)*Math.sin(v+w)*Math.cos(i))};
    }
    var s=orb(0,0,282.9404+4.70935e-5*d,1,0.016709-1.151e-9*d,356.0470+0.9856002585*d);
    var soleil=norm(Math.atan2(s.y,s.x)*180/Math.PI);
    var m=orb(125.1228-0.0529538083*d,5.1454,318.0634+0.1643573223*d,60.2666,0.0549,115.3654+13.0649929509*d);
    var lune=norm(Math.atan2(m.y,m.x)*180/Math.PI);
    // Principales perturbations de la Lune
    var Ms=norm(356.0470+0.9856002585*d), Mm=norm(115.3654+13.0649929509*d), Nm=norm(125.1228-0.0529538083*d), wm=norm(318.0634+0.1643573223*d);
    var Ls=norm(Ms+282.9404+4.70935e-5*d), Lm=norm(Mm+wm+Nm), D=Lm-Ls, F=Lm-Nm;
    lune=norm(lune-1.274*Math.sin(rad(Mm-2*D))+0.658*Math.sin(rad(2*D))-0.186*Math.sin(rad(Ms))-0.059*Math.sin(rad(2*Mm-2*D))-0.057*Math.sin(rad(Mm-2*D+Ms))+0.053*Math.sin(rad(Mm+2*D))+0.046*Math.sin(rad(2*D-Ms))+0.041*Math.sin(rad(Mm-Ms))-0.035*Math.sin(rad(D))-0.031*Math.sin(rad(Mm+Ms)));
    var el=[["mercure",48.3313+3.24587e-5*d,7.0047+5e-8*d,29.1241+1.01444e-5*d,0.387098,0.205635+5.59e-10*d,168.6562+4.0923344368*d],
      ["venus",76.6799+2.4659e-5*d,3.3946+2.75e-8*d,54.891+1.38374e-5*d,0.72333,0.006773-1.302e-9*d,48.0052+1.6021302244*d],
      ["mars",49.5574+2.11081e-5*d,1.8497-1.78e-8*d,286.5016+2.92961e-5*d,1.523688,0.093405+2.516e-9*d,18.6021+0.5240207766*d],
      ["jupiter",100.4542+2.76854e-5*d,1.303-1.557e-7*d,273.8777+1.64505e-5*d,5.20256,0.048498+4.469e-9*d,19.895+0.0830853001*d],
      ["saturne",113.6634+2.3898e-5*d,2.4886-1.081e-7*d,339.3939+2.97661e-5*d,9.55475,0.055546-9.499e-9*d,316.967+0.0334442282*d]];
    var out={soleil:soleil,lune:lune};
    el.forEach(function(q){var h=orb(q[1],q[2],q[3],q[4],q[5],q[6]); out[q[0]]=norm(Math.atan2(h.y+s.y,h.x+s.x)*180/Math.PI);});
    var elong=norm(lune-soleil); out.phase=(1-Math.cos(rad(elong)))/2; out.croissante=elong<180;
    return out;
  }

  /* ---------- Dos de carte : le ciel du jour ---------- */
  // La Lune (à sa vraie phase), le Soleil et les planètes visibles à l'œil nu, placés selon leur longitude
  // écliptique du jour (0° Bélier à gauche, sens inverse des aiguilles d'une montre) et reliés en constellation
  // dans l'ordre du zodiaque, d'un trait irrégulier comme à la plume.
  var CIELS = {};
  function cielSVG(iso) {
    if (CIELS[iso]) return CIELS[iso];
    var a = astro(iso);
    var graine = 0; for (var i = 0; i < iso.length; i++) graine = (graine * 31 + iso.charCodeAt(i)) >>> 0;
    function alea() { graine = (graine + 0x6D2B79F5) >>> 0; var t = graine; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    var cx = 150, cy = 257, ky = 1.55;
    function pos(lon, r) { var t = lon * Math.PI / 180; return [cx - r * Math.cos(t), cy + r * ky * Math.sin(t)]; }
    function f(n) { return n.toFixed(1); }
    var corps = [
      { nom: "lune", r: 120 }, { nom: "soleil", r: 96 }, { nom: "mercure", r: 46 }, { nom: "venus", r: 64 },
      { nom: "mars", r: 80 }, { nom: "jupiter", r: 106 }, { nom: "saturne", r: 112 }
    ].map(function (c) { c.lon = a[c.nom]; c.p = pos(c.lon, c.r); return c; }).sort(function (x, y) { return x.lon - y.lon; });
    // On ouvre la constellation au plus grand vide du zodiaque.
    var gros = 0, ouv = 0;
    corps.forEach(function (c, k) { var suiv = corps[(k + 1) % corps.length], g = (suiv.lon - c.lon + 360) % 360; if (g > gros) { gros = g; ouv = (k + 1) % corps.length; } });
    var ordre = corps.slice(ouv).concat(corps.slice(0, ouv));
    var s = '<svg class="ciel" viewBox="0 0 300 515" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">';
    // Poussière d'étoiles
    for (i = 0; i < 46; i++) s += '<circle cx="' + f(14 + alea() * 272) + '" cy="' + f(14 + alea() * 487) + '" r="' + (0.4 + alea() * 0.8).toFixed(2) + '" fill="#FFF0FF" opacity="' + (0.15 + alea() * 0.4).toFixed(2) + '"/>';
    // Écliptique et douze repères
    var e = "";
    for (i = 0; i <= 72; i++) { var pe = pos(i * 5, 132 + (alea() - .5) * 2.4); e += (i ? " L" : "M") + f(pe[0]) + " " + f(pe[1]); }
    s += '<path d="' + e + '" fill="none" stroke="#FFF0FF" stroke-opacity=".15" stroke-width=".8" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>';
    for (i = 0; i < 12; i++) { var p1 = pos(i * 30, 127), p2 = pos(i * 30, 137); s += '<line x1="' + f(p1[0]) + '" y1="' + f(p1[1]) + '" x2="' + f(p2[0]) + '" y2="' + f(p2[1]) + '" stroke="#FFF0FF" stroke-opacity=".22" stroke-width=".8" vector-effect="non-scaling-stroke"/>'; }
    // Le trait, deux passages de plume légèrement décalés
    [0.85, 0.35].forEach(function (op, passe) {
      var d = "M" + f(ordre[0].p[0] + (alea() - .5) * 2) + " " + f(ordre[0].p[1] + (alea() - .5) * 2);
      for (var k = 1; k < ordre.length; k++) {
        var A = ordre[k - 1].p, B = ordre[k].p, dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1;
        var morceaux = Math.max(2, Math.round(L / 28));
        for (var m = 1; m <= morceaux; m++) {
          var t0 = (m - .5) / morceaux, t1 = m / morceaux, j = (passe ? 3.2 : 2.2);
          var qx = A[0] + dx * t0 - dy / L * (alea() - .5) * j * 2, qy = A[1] + dy * t0 + dx / L * (alea() - .5) * j * 2;
          var ex = m === morceaux ? B[0] + (alea() - .5) * 1.5 : A[0] + dx * t1 + (alea() - .5) * j, ey = m === morceaux ? B[1] + (alea() - .5) * 1.5 : A[1] + dy * t1 + (alea() - .5) * j;
          d += " Q" + f(qx) + " " + f(qy) + " " + f(ex) + " " + f(ey);
        }
      }
      s += '<path d="' + d + '" fill="none" stroke="#FFF0FF" stroke-opacity="' + op + '" stroke-width="' + (passe ? .6 : 1.2) + '" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>';
    });
    // Les astres
    corps.forEach(function (c) {
      var x = c.p[0], y = c.p[1];
      if (c.nom === "lune") {
        var R = 11, k = a.phase, rx = Math.abs(1 - 2 * k) * R, cr = a.croissante;
        s += '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + (R + 3) + '" fill="#070D14"/><circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + R + '" fill="none" stroke="#FFF0FF" stroke-opacity=".45" stroke-width=".8" vector-effect="non-scaling-stroke"/>';
        if (k > 0.02) s += '<path d="M' + f(x) + " " + f(y - R) + " A" + R + " " + R + " 0 0 " + (cr ? 1 : 0) + " " + f(x) + " " + f(y + R) + " A" + f(rx) + " " + R + " 0 0 " + (cr ? (k < .5 ? 0 : 1) : (k < .5 ? 1 : 0)) + " " + f(x) + " " + f(y - R) + 'Z" fill="#FFF0FF"/>';
        return;
      }
      var Lb = c.nom === "soleil" ? 10 : c.nom === "jupiter" || c.nom === "venus" ? 6.5 : 5, w = Lb * 0.22;
      var coul = c.nom === "soleil" ? "#8D95EF" : "#FFF0FF";
      s += '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(Lb + 3) + '" fill="#070D14" opacity=".8"/>';
      s += '<path d="M' + f(x) + " " + f(y - Lb) + " L" + f(x + w) + " " + f(y - w) + " L" + f(x + Lb) + " " + f(y) + " L" + f(x + w) + " " + f(y + w) + " L" + f(x) + " " + f(y + Lb) + " L" + f(x - w) + " " + f(y + w) + " L" + f(x - Lb) + " " + f(y) + " L" + f(x - w) + " " + f(y - w) + 'Z" fill="' + coul + '"/>';
    });
    // Cadre intérieur
    s += '<rect x="10" y="10" width="280" height="495" rx="3" fill="none" stroke="#FFF0FF" stroke-opacity=".3" stroke-width=".8" vector-effect="non-scaling-stroke"/></svg>';
    return (CIELS[iso] = s);
  }

  /* ---------- Cartes ---------- */
  var dateCiel = null; // jour dont le dos de carte montre le ciel
  // Lame en dégradé granuleux : dos de carte, emplacement du tirage ou arcane sans illustration.
  function lame(cls, contenu, label) {
    return '<div class="lame ' + (cls || "") + '"' + (label ? ' role="img" aria-label="' + esc(label) + '"' : ' aria-hidden="true"') + ">" + cielSVG(dateCiel || maintenant().date) + (contenu || "") + "</div>";
  }
  function pastille(n) { return n ? '<span class="pastille-num">' + esc(n) + "</span>" : ""; }
  function carte(c) {
    var alt = c.nom + (c.type === "majeur" && c.num ? ", arcane " + c.num : "");
    if (c.image) return '<img src="' + esc(c.image) + '" alt="' + esc(alt) + '">';
    return lame("arcane v2" + (c.num ? "" : " sans-num"), pastille(c.num) + '<span class="nom">' + esc(c.nom) + "</span>", alt);
  }
  function miniCarte(c) {
    if (c.image) return '<img class="mini" src="' + esc(c.image.replace(/\.jpg$/, "-petit.jpg")) + '" alt="' + esc(c.nom) + '" loading="lazy">';
    return lame("mini v2", pastille(c.num), c.nom);
  }

  /* ---------- Données ---------- */
  function chargerJours() {
    return fetch("data/jours.json?v=" + (document.currentScript ? "" : "") + Date.now().toString().slice(0, 7), { cache: "no-cache" }).then(function (r) { return r.json(); });
  }
  function trouver(jours, date) { for (var i = 0; i < jours.length; i++) if (jours[i].date === date) return jours[i]; return null; }
  function fortApres(jours, date) { for (var i = 0; i < jours.length; i++) if (jours[i].type === "fort" && jours[i].date > date) return jours[i]; return null; }
  function fortAvant(jours, date) { var r = null; jours.forEach(function (j) { if (j.type === "fort" && j.date < date) r = j; }); return r; }

  /* ---------- Menu mobile ---------- */
  function menu() {
    var b = document.querySelector(".menu-btn"), n = document.querySelector(".nav");
    if (!b || !n) return;
    b.addEventListener("click", function () {
      var o = n.classList.toggle("ouvert");
      b.setAttribute("aria-expanded", o ? "true" : "false");
    });
  }

  function bandeau(date, droite, droiteCourte) {
    return '<div class="bandeau apparait a0"><span><span class="long">' + formatDate(date) + '</span><span class="court">' + formatDate(date, { court: true }) + '</span></span><span><span class="long">' + droite + '</span><span class="court">' + (droiteCourte || droite) + "</span></span></div>";
  }

  /* ---------- Blocs communs ---------- */
  // Date et événement en folio, sous la carte de couverture
  function folio(date, droite, centre) {
    return '<div class="folio apparait a1"><span><span class="long">' + formatDate(date) + '</span><span class="court">' + formatDate(date, { court: true }) + '</span></span>' +
      '<span class="folio-centre">' + centre + '</span><span class="folio-droite">' + droite + '</span></div>';
  }
  // Encart d'inscription en bas de la page du jour : l'email se saisit sans changer de page
  function encartInscription() {
    return '<section class="encart-inscription apparait a6"><form class="encart" data-inscription novalidate>' +
      '<span class="surtitre">À recevoir</span>' +
      '<h2>Demain, 7h, la carte t’attend</h2>' +
      '<p>Chaque matin dans ta boîte : la carte, le tirage et la question du jour.</p>' +
      '<div class="ligne-email"><label class="masque" for="email-encart">Adresse email</label><input type="email" id="email-encart" name="EMAIL" autocomplete="email" placeholder="prenom@exemple.fr" required>' +
      '<button class="bouton" type="submit">Recevoir le tirage de demain</button></div>' +
      '<div class="piege" aria-hidden="true"><input type="text" name="email_address_check" tabindex="-1" autocomplete="off"></div>' +
      '<label class="accord"><input type="checkbox" name="accord"><span>J’accepte de recevoir un email chaque matin. Désinscription en un clic.</span></label>' +
      '<p class="erreur" role="alert"></p></form></section>';
  }

  function blocTirage(e, surtitre, titre, cls) {
    var croix = e.zones && e.zones.some(Boolean);
    var lis = e.positions.map(function (p, i) {
      var z = croix && e.zones[i] ? ' style="grid-area:' + e.zones[i] + '"' : "";
      return '<li class="pos"' + z + '><button class="carte-pos" type="button" aria-label="Retourner la carte ' + ROMAIN[i] + '" data-sens="' + esc(p) + '">' +
        '<span class="face face-dos">' + lame("", pastille(ROMAIN[i])) + '</span>' +
        '<span class="face face-avant"><span class="num">' + ROMAIN[i] + '</span><span class="sens">' + fr(p) + '</span></span></button></li>';
    }).join("");
    var notes = "";
    if (e.reference) notes += "<p>Tirage de référence : " + fr(e.reference.replace(/\s*:$/, ".")) + "</p>";
    return '<section class="section-filet tirage apparait ' + (cls || "a5") + '">' +
      '<div class="col-gauche"><span class="surtitre">' + surtitre + "</span>" + (titre ? "<h2>" + fr(titre) + "</h2>" : "") + notes + "</div>" +
      '<ol class="positions' + (croix ? " croix" : "") + '" style="--n:' + e.positions.length + '">' + lis + '</ol><p class="aide-tirage">Tire tes cartes avec ton jeu, puis touche chaque carte pour lire sa position.</p></section>';
  }
  function blocEcrire(prompt, cls, label) {
    return '<section class="section-filet ecrire apparait ' + (cls || "a6") + '">' +
      '<div class="col-gauche"><span class="surtitre">' + (label || "À écrire") + '</span></div>' +
      '<p class="question">' + fr(prompt) + "</p></section>";
  }
  function libelleTirage(e) {
    if (e.reference) return "Retirage";
    var n = e.positions.length;
    var t = "À tirer · " + (NB[n] || n + " cartes");
    if (/croix/.test(e.nb || "")) t += " en croix";
    return t;
  }

  /* ---------- Jour avec événement astro ---------- */
  function genre(e) { return /lune|lunaire/i.test(e.moment) ? "Événement lunaire" : "Événement astro"; }
  function rendreFort(e, aujourdhui) {
    var c = e.carte;
    var surtitre = c ? (c.type === "majeur" ? "Arcane " + (c.num || "0") : "Carte témoin · arcane mineur") : genre(e);
    var titre = c ? c.nom : e.moment;
    var texte = (e.texte || []).map(function (p, i) {
      return '<p class="message' + (i === 0 ? " lettrine" : " suite") + '">' + fr(p) + "</p>";
    }).join("");
    var mots = e.theme ? '<p class="mots apparait a3">' + fr(e.theme.charAt(0).toUpperCase() + e.theme.slice(1)) + ".</p>" : "";
    var droite = esc(e.moment) + (e.plage && /[–-]/.test(e.plage) ? " · jusqu'au " + esc(e.plage.split(/[–-]/)[1].trim().replace(/ 20\d\d$/, "")) : "");
    var hero = c
      ? '<div class="majeste">' +
          '<h1 class="titre-geant revele" style="--n:' + titre.length + '">' + fr(titre) + '</h1>' +
          '<div class="temoin"><button class="flip" type="button" aria-label="Retourner la carte du jour"><span class="face face-dos">' + lame("dos", "", "") + '</span><span class="face face-avant">' + carte(c) + '<span class="reflet" aria-hidden="true"></span></span></button></div>' +
        '</div>' +
        folio(e.date, droite, '<p class="invitation" aria-hidden="true">Touche la carte pour la retourner.</p><span class="trait revele" aria-hidden="true"></span>') +
        '<div class="chapeau revele r3"><span class="masque">' + surtitre + '</span>' + mots.replace(' apparait a3', '') + texte + '</div>'
      : '<div class="jour-seul"><span class="surtitre apparait a1">' + surtitre + '</span><h1 class="titre-carte moyen apparait a2">' + fr(titre) + "</h1>" + mots + '<div class="apparait a4">' + texte + "</div></div>";
    var html = '<section class="jour' + (c ? " couverture carte-cachee" : "") + '">' + (c ? "" : bandeau(e.date, droite, esc(e.moment.split(" en ")[0].replace(/^Retirage : /, "Retirage")))) + hero + "</section>" +
      blocTirage(e, libelleTirage(e), e.titre || (e.reference ? e.moment.replace(/^Retirage : /, "") : ""), "a5");
    (e.extras || []).forEach(function (x) {
      html += blocTirage(x, "Aussi aujourd'hui · " + fr(x.moment), x.titre || "", "a5");
    });
    html += blocEcrire(e.prompt, "a6");
    (e.extras || []).forEach(function (x) { if (x.prompt) html += blocEcrire(x.prompt, "a6", "À écrire · retirage"); });
    return html + encartInscription() + retour(aujourdhui);
  }

  /* ---------- Jour sans événement astro : pas de carte, mais tirage et journaling ---------- */
  function rendreQuotidien(e, jours, aujourdhui) {
    var n = e.positions.length;
    var tirage = blocTirage(e, "À tirer · " + (NB[n] || n + " cartes"), "", "a2");
    if (e.periode) tirage = tirage.replace('</span></div><ol', '</span><p class="contexte">' + fr(e.periode) + "</p></div><ol");
    return '<section class="jour">' + bandeau(e.date, "Au quotidien") +
      '<h1 class="grand-titre apparait a1">Le ciel est calme aujourd\'hui</h1></section>' +
      tirage + blocEcrire(e.prompt, "a3") + encartInscription() + retour(aujourdhui);
  }

  function retour(aujourdhui) {
    return aujourdhui ? "" : '<p class="retour apparait a6"><a href="precedents.html">Les tirages passés</a> · <a href="./">Aujourd\'hui</a></p>';
  }

  /* ---------- Hors calendrier ---------- */
  function rendreHors(jours, now) {
    var p = null;
    for (var i = 0; i < jours.length; i++) if (jours[i].date > now.date) { p = jours[i]; break; }
    return '<section class="jour">' + bandeau(now.date, "Hors calendrier") +
      '<div class="vide-grille"><div class="flotte">' + lame("dos v2", "", "Dos de carte") + "</div>" +
      '<div class="vide-texte apparait a2"><h1>Pas de tirage aujourd\'hui</h1><p>' +
      (p ? "Le calendrier commence le " + formatDate(p.date, { minuscule: true }) + ". Prépare ton jeu et ton carnet." : "Le calendrier de la nouvelle année arrive bientôt.") +
      '</p><div><a class="bouton grand" href="inscription.html">Recevoir le tirage de demain</a></div></div></div></section>';
  }

  function pageAccueil(jours, now) {
    var main = document.querySelector("main");
    var demande = params.get("date");
    var date = demande && /^\d{4}-\d{2}-\d{2}$/.test(demande) && demande <= now.date ? demande : now.date;
    var e = trouver(jours, date), aujourdhui = date === now.date;
    dateCiel = date;
    main.classList.toggle("sans-carte", !(e && e.type === "fort" && e.carte));
    if (!e) main.innerHTML = rendreHors(jours, now);
    else if (e.type === "fort") main.innerHTML = rendreFort(e, aujourdhui);
    else main.innerHTML = rendreQuotidien(e, jours, aujourdhui);
    if (e) document.title = (aujourdhui ? "Aujourd'hui" : formatDate(date, { jour: false })) + " · " + (e.type === "fort" ? (e.carte ? e.carte.nom : e.moment) : "Tirage du jour");
    main.classList.remove("chargement");
    // Sur un jour passé, « Aujourd'hui » n'est plus la page active : c'est une archive des événements astro.
    if (!aujourdhui) {
      var lienEv = document.querySelector('.pied a[href="precedents.html"]');
      if (lienEv && e && e.type === "fort") lienEv.setAttribute("aria-current", "page");
    }
    preparerCarte(main, date, aujourdhui);
    preparerTirage(main);
  }
  // La carte du jour se pose face cachée : la personne la retourne elle-même (clic, tap, Entrée ou Espace).
  // Une fois retournée, elle le reste pour la journée. Les jours passés s'affichent carte retournée.
  function preparerCarte(main, date, aujourdhui) {
    var jour = main.querySelector(".jour.carte-cachee");
    if (!jour) return;
    var temoin = jour.querySelector(".temoin"), bouton = temoin.querySelector(".flip");
    var cle = "tirage-retourne", deja = false;
    try { deja = localStorage.getItem(cle) === date; } catch (e) {}
    if (!aujourdhui || deja) { reveler(true); return; }
    bouton.addEventListener("click", function () { reveler(false); }, { once: true });

    function reveler(direct) {
      jour.classList.remove("carte-cachee");
      jour.classList.add(direct ? "carte-revelee" : "carte-retournee");
      var img = bouton.querySelector(".face-avant img");
      bouton.setAttribute("aria-label", img ? img.alt : "Carte du jour");
      bouton.setAttribute("tabindex", "-1");
      bouton.setAttribute("aria-disabled", "true");
      if (!direct) {
        try { localStorage.setItem(cle, date); } catch (e) {}
        var h1 = jour.querySelector("h1");
        if (h1) { h1.setAttribute("tabindex", "-1"); setTimeout(function () { h1.focus({ preventScroll: true }); }, 1400); }
      }
      reflet();
    }
    // Reflet de lumière qui suit la souris ou le doigt sur la carte révélée, avec une légère inclinaison.
    function reflet() {
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      temoin.addEventListener("pointermove", function (ev) {
        var r = temoin.getBoundingClientRect();
        var x = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), y = Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height));
        temoin.style.setProperty("--rx", (x * 100).toFixed(1) + "%");
        temoin.style.setProperty("--ry", (y * 100).toFixed(1) + "%");
        temoin.style.setProperty("--tx", ((x - 0.5) * 8).toFixed(2) + "deg");
        temoin.style.setProperty("--ty", ((0.5 - y) * 8).toFixed(2) + "deg");
        temoin.classList.add("lumiere");
      });
      temoin.addEventListener("pointerleave", function () {
        temoin.classList.remove("lumiere");
        temoin.style.setProperty("--tx", "0deg"); temoin.style.setProperty("--ty", "0deg");
      });
    }
  }

  // Cartes du tirage : chacune se retourne au clic ou au tap et montre le sens de sa position.
  function preparerTirage(main) {
    main.addEventListener("click", function (ev) {
      var b = ev.target.closest(".carte-pos");
      if (!b || b.classList.contains("retournee")) return;
      b.classList.add("retournee");
      b.setAttribute("aria-label", "Carte " + b.querySelector(".num").textContent + " : " + b.getAttribute("data-sens"));
      b.setAttribute("aria-disabled", "true");
    });
  }

  /* ---------- Événements astro ---------- */
  function pagePrecedents(jours, now) {
    var el = document.getElementById("archives");
    var passes = jours.filter(function (j) { return j.type === "fort" && j.date <= now.date; }).reverse();
    var prochain = fortApres(jours, now.date);
    if (prochain && passes.length) {
      el.insertAdjacentHTML("beforebegin", '<section class="section-filet prochain"><span class="surtitre">Prochain rendez-vous</span><div><span class="grande">' + formatDate(prochain.date, { annee: false }) + '</span><span class="petite">' + fr(prochain.moment) + " · " + dansCombien(ecartJours(now.date, prochain.date)) + '</span></div></section><section class="section-filet prochain"><span class="surtitre">Les tirages passés</span><span></span></section>');
    }
    if (!passes.length) {
      var p = fortApres(jours, now.date);
      el.outerHTML = '<div class="encart-seul"><span class="surtitre">Premier rendez-vous</span><span class="grande">' + (p ? formatDate(p.date) : "Bientôt") + '</span><span class="petite">' + (p ? fr(p.moment) : "") + "</span></div>";
      return;
    }
    var PAR_PAGE = 4, pages = Math.ceil(passes.length / PAR_PAGE);
    var nav = document.createElement("nav");
    nav.className = "pagination";
    nav.setAttribute("aria-label", "Pagination des événements passés");
    el.insertAdjacentElement("afterend", nav);
    function afficher(page, focus) {
      var debut = (page - 1) * PAR_PAGE;
      el.innerHTML = passes.slice(debut, debut + PAR_PAGE).map(function (j, i) {
        dateCiel = j.date;
        var vignette = j.carte ? miniCarte(j.carte) : lame("mini v3", "", "");
        return '<li class="apparait" style="animation-delay:' + (0.05 + i * 0.06).toFixed(2) + 's"><a class="archive" href="./?date=' + j.date + '">' + vignette +
          '<span class="infos-arch"><span class="surtitre">' + formatDate(j.date, { jour: false }) + " · " + esc(j.moment) + '</span><span class="nom-carte">' + fr(j.carte ? j.carte.nom : j.titre || j.moment) + '</span><span class="sous">' + fr(j.titre || "Retirage") + "</span></span></a></li>";
      }).join("");
      if (pages <= 1) { nav.hidden = true; return; }
      nav.innerHTML =
        (page > 1 ? '<button type="button" data-p="' + (page - 1) + '">← Plus récents</button>' : '<span class="vide"></span>') +
        '<span class="pages">' + page + " / " + pages + "</span>" +
        (page < pages ? '<button type="button" data-p="' + (page + 1) + '">Plus anciens →</button>' : '<span class="vide"></span>');
      if (focus) el.closest("main").querySelector(".prochain + .prochain, #archives").scrollIntoView({ behavior: "smooth", block: "start" });
    }
    nav.addEventListener("click", function (ev) {
      var b = ev.target.closest("button[data-p]");
      if (b && !b.disabled) afficher(parseInt(b.getAttribute("data-p"), 10), true);
    });
    afficher(1, false);
  }

  /* ---------- Inscription ---------- */
  function inscriptions() {
    document.addEventListener("submit", function (e) {
      var form = e.target;
      if (!form.matches("#form-inscription, [data-inscription]")) return;
      e.preventDefault();
      var encart = form.hasAttribute("data-inscription");
      var err = form.querySelector(".erreur");
      err.textContent = "";
      var email = form.EMAIL.value.trim();
      if (form.email_address_check.value) return;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = "Vérifie ton adresse email."; form.EMAIL.focus(); return; }
      if (!form.accord.checked) { err.textContent = "Coche la case pour accepter de recevoir les tirages."; return; }
      if (!CFG.brevoFormAction) { err.textContent = "Les inscriptions ouvrent très bientôt. Reviens dans quelques jours."; return; }
      var bouton = form.querySelector("button[type=submit]"), libelle = bouton.textContent;
      bouton.disabled = true; bouton.textContent = "Envoi…";
      var data = new FormData();
      data.append("EMAIL", email);
      data.append("email_address_check", "");
      data.append("locale", "fr");
      fetch(CFG.brevoFormAction, { method: "POST", mode: "no-cors", body: data })
        .then(function () {
          if (!encart) { location.href = "confirmation.html"; return; }
          form.innerHTML = '<span class="surtitre">À recevoir</span><h2>C’est noté</h2><p role="status">Confirme ton adresse dans l’email que tu vas recevoir. Ensuite, la carte t’attendra chaque matin à ' + (CFG.heureEnvoi || 7) + 'h.</p>';
        })
        .catch(function () {
          bouton.disabled = false; bouton.textContent = libelle;
          err.textContent = "L’inscription n’est pas passée. Réessaie dans un instant.";
        });
    });
  }

  /* ---------- Confirmation ---------- */
  function pageConfirmation(jours, now) {
    var el = document.getElementById("prochain-envoi");
    if (!el) return;
    var h = CFG.heureEnvoi || 7;
    var date = now.heure < h ? now.date : ajouterJours(now.date, 1);
    var e = trouver(jours, date);
    if (!e) { el.innerHTML = "Ton premier email arrivera dès l'ouverture du calendrier."; return; }
    el.innerHTML = 'Ton premier email arrivera <strong>' + (date === now.date ? "ce matin" : "demain matin") + " à " + h + "h00</strong> · <span>" + (e.type === "fort" ? fr(e.moment) : "Tirage du jour") + "</span>";
  }

  /* ---------- Démarrage ---------- */
  menu();
  // Dos de carte écrits dans les pages (confirmation) : ciel du jour
  Array.prototype.forEach.call(document.querySelectorAll(".lame"), function (l) { if (!l.querySelector(".ciel")) l.insertAdjacentHTML("afterbegin", cielSVG(maintenant().date)); });
  var c = document.querySelector("[data-contact]");
  if (c && CFG.contact) { c.href = "mailto:" + CFG.contact; c.hidden = false; }
  var page = document.body.getAttribute("data-page");
  inscriptions();
  if (["accueil", "precedents", "confirmation"].indexOf(page) >= 0) {
    var now = maintenant();
    chargerJours().then(function (jours) {
      if (page === "accueil") pageAccueil(jours, now);
      if (page === "precedents") pagePrecedents(jours, now);
      if (page === "confirmation") pageConfirmation(jours, now);
    }).catch(function () {
      var m = document.querySelector("main");
      if (m) m.insertAdjacentHTML("afterbegin", '<p class="erreur">Le tirage n\'a pas pu se charger. Recharge la page.</p>');
    });
  }
})();
