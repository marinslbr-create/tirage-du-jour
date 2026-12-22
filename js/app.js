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
  /* ---------- Dos de cartes constellation (DA-06) ---------- */
  // Une constellation par dos, dans un repère 100 × 160. La première étoile est la plus grande.
  var DOS = {
    temoin: [[50,24],[51,50],[67,54],[74,92],[44,120],[22,90],[30,60]],
    1: [[30,30],[42,52],[62,48],[72,76],[56,104],[34,120]],
    2: [[52,26],[50,58],[72,62],[78,100],[60,126],[26,114],[22,80]],
    3: [[24,34],[40,50],[60,40],[76,58],[66,94],[42,106],[50,132]],
    4: [[70,28],[54,44],[36,40],[28,70],[44,96],[68,108],[60,134]],
    5: [[34,26],[58,36],[50,62],[70,84],[48,104],[30,96],[40,130]]
  };
  function dos(cle, num, cls) {
    var pts = DOS[cle] || DOS[1];
    var s = '<span class="dos ' + (cls || "") + '" aria-hidden="true"><span class="cadre"></span><span class="ellipse"></span>' +
      '<svg viewBox="0 0 100 160" preserveAspectRatio="none" focusable="false"><polyline points="' + pts.map(function (p) { return p.join(","); }).join(" ") +
      '" fill="none" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" opacity="' + (cle === "temoin" ? ".8" : ".75") + '"/></svg>';
    pts.forEach(function (p, i) {
      s += '<span class="etoile' + (i === 0 ? " premiere" : "") + '" style="left:' + p[0] + "%;top:" + (p[1] / 1.6).toFixed(2) + '%"></span>';
    });
    return s + (num ? '<span class="medaillon">' + esc(num) + "</span>" : "") + "</span>";
  }

  /* ---------- Carte retournable (DA-05) ---------- */
  // Un seul composant : le dos est visible, la face est dans le DOM (aria-hidden tant que la carte est de dos).
  function carteRetournable(cls, label, dosHTML, rectoHTML) {
    return '<button class="carte ' + cls + '" type="button" aria-pressed="false" aria-label="' + esc(label) + '"><span class="flip">' +
      dosHTML.replace('class="dos ', 'class="face dos ') +
      '<span class="face recto" aria-hidden="true">' + rectoHTML + "</span></span></button>";
  }
  function retournerCartes(main) {
    var reduit = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    main.addEventListener("click", function (ev) {
      var b = ev.target.closest(".carte");
      if (!b) return;
      var on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.querySelector(".recto").setAttribute("aria-hidden", on ? "false" : "true");
      if (b.classList.contains("carte-hero")) heroRetourne(b, on, reduit);
    });
  }
  // Hero : la microcopy s'efface, puis le titre géant apparaît à la fin du retournement (DA-07).
  function heroRetourne(b, on, reduit) {
    var hero = b.closest(".hero"), titre = hero.querySelector(".titre-geant"), indice = hero.querySelector(".indice");
    var flip = b.querySelector(".flip");
    indice.classList.toggle("cache", on);
    if (!on) { titre.hidden = true; titre.classList.remove("entre"); return; }
    var fait = false;
    function montrer() {
      if (fait || b.getAttribute("aria-pressed") !== "true") return;
      fait = true;
      titre.hidden = false;
      titre.classList.remove("entre"); void titre.offsetWidth; titre.classList.add("entre");
    }
    if (reduit) { setTimeout(montrer, 200); return; }
    flip.addEventListener("transitionend", function f(ev) { if (ev.propertyName === "transform") { flip.removeEventListener("transitionend", f); montrer(); } });
    setTimeout(montrer, 650);
  }

  /* ---------- Cartes et vignettes ---------- */
  function imageCarte(c) {
    var alt = c.nom + (c.type === "majeur" && c.num ? ", arcane " + c.num : "");
    return '<img src="' + esc(c.image) + '" alt="' + esc(alt) + '" width="700" height="1200" loading="eager">';
  }
  // Vignette du calendrier : fond uni pendant le chargement, dos constellation seulement si l'image échoue (DA-17).
  function vignette(j) {
    var c = j.carte;
    if (c && c.image) return '<span class="vignette"><img src="' + esc(c.image.replace(/\.jpg$/, "-petit.jpg")) + '" alt="' + esc(c.nom) + '" width="350" height="600" loading="lazy" data-repli></span>';
    return '<span class="vignette">' + dos(1, "") + "</span>";
  }
  function replisImages(racine) {
    Array.prototype.forEach.call(racine.querySelectorAll("img[data-repli]"), function (img) {
      img.addEventListener("error", function () { img.outerHTML = dos(1, ""); }, { once: true });
    });
  }

  // Règle du blackletter (DA-02) : 4 mots au plus, sur une ligne.
  function titrePage(t) {
    var noir = t.trim().split(/\s+/).length <= 4 && t.length <= 16;
    return '<h1 class="' + (noir ? "titre-noir" : "titre-clair") + '">' + fr(t) + "</h1>";
  }

  /* ---------- Données ---------- */
  function chargerJours() {
    return fetch("data/jours.json?v=" + (document.currentScript ? "" : "") + Date.now().toString().slice(0, 7), { cache: "no-cache" }).then(function (r) { return r.json(); });
  }
  function trouver(jours, date) { for (var i = 0; i < jours.length; i++) if (jours[i].date === date) return jours[i]; return null; }
  function fortApres(jours, date) { for (var i = 0; i < jours.length; i++) if (jours[i].type === "fort" && jours[i].date > date) return jours[i]; return null; }
  function fortAvant(jours, date) { var r = null; jours.forEach(function (j) { if (j.type === "fort" && j.date < date) r = j; }); return r; }

  /* ---------- Blocs de la page du jour ---------- */
  function ligneDate(date, droite) {
    return '<div class="ligne-date"><span><span class="long">' + formatDate(date) + '</span><span class="court">' + formatDate(date, { court: true }) + "</span></span><span>" + droite + "</span></div>";
  }
  function section(gauche, droite, cls) {
    return '<section class="section ' + (cls || "") + '"><div class="gauche">' + gauche + '</div><div class="droite">' + droite + "</div></section>";
  }
  function blocTexte(surtitre, accroche, texte, premiere) {
    var paras = (texte || []).map(function (p) { return "<p>" + fr(p) + "</p>"; }).join("");
    return section('<span class="surtitre">' + surtitre + "</span>" + (accroche ? '<h2 class="h2">' + fr(accroche) + "</h2>" : ""),
      '<div class="texte-jour">' + paras + "</div>", premiere ? "premiere" : "");
  }
  function libelleTirage(e) {
    if (e.reference) return "Retirage";
    var n = e.positions.length;
    var t = "À tirer · " + (NB[n] || n + " cartes");
    if (/croix/.test(e.nb || "")) t += " en croix";
    return t;
  }
  function blocTirage(e, surtitre, titre, premiere) {
    var n = e.positions.length;
    var croix = e.zones && e.zones.some(Boolean);
    var large = croix || n >= 4;
    var lis = e.positions.map(function (p, i) {
      var z = croix && e.zones[i] ? ' style="grid-area:' + e.zones[i] + '"' : "";
      return '<li class="pos"' + z + ">" + carteRetournable("carte-pos", "Carte " + ROMAIN[i], dos(i + 1, ROMAIN[i]),
        '<span class="num">' + ROMAIN[i] + '</span><span class="sens">' + fr(p) + "</span>") + "</li>";
    }).join("");
    var aide = n === 1 ? "Tire ta carte avec ton jeu, puis retourne-la pour lire sa position." : "Tire tes cartes avec ton jeu, puis retourne chaque carte pour lire sa position.";
    var gauche = '<span class="surtitre">' + surtitre + "</span>" + (titre ? '<h2 class="h2">' + fr(titre) + "</h2>" : "") +
      (e.periode ? '<p class="legende">' + fr(e.periode) + "</p>" : "") +
      (e.reference ? '<p class="legende">Tirage de référence : ' + fr(e.reference.replace(/\s*:$/, ".")) + "</p>" : "") +
      '<p class="legende">' + aide + "</p>";
    var droite = '<ol class="positions' + (croix ? " croix" : "") + '" style="--n:' + n + '">' + lis + '</ol><p class="legende legende-mobile">' + aide + "</p>";
    return section(gauche, droite, "tirage" + (large ? " large" : "") + (premiere ? " premiere" : ""));
  }
  function blocEcrire(question, label) {
    return section('<span class="surtitre">' + (label || "À écrire") + '</span><p class="legende">Prends ton carnet et écris ta réponse.</p>',
      '<div class="question-bloc"><span class="trait" aria-hidden="true"></span><p class="question">' + fr(question) + "</p></div>", "ecrire");
  }
  function retour(aujourdhui) {
    return aujourdhui ? "" : '<p class="retour"><a href="precedents.html">Les tirages passés</a> · <a href="./">Aujourd\'hui</a></p>';
  }
  function suite(e) {
    var html = "";
    (e.extras || []).forEach(function (x) { html += blocTirage(x, "Aussi aujourd'hui · " + fr(x.moment), x.titre || ""); });
    html += blocEcrire(e.question);
    (e.extras || []).forEach(function (x) { if (x.question) html += blocEcrire(x.question, "À écrire · retirage"); });
    return html;
  }

  /* ---------- Jour avec un moment du ciel ---------- */
  function genre(e) { return /lune|lunaire/i.test(e.moment) ? "Moment lunaire" : "Moment du ciel"; }
  function rendreFort(e, aujourdhui) {
    var c = e.carte;
    var droite = esc(e.moment) + (e.plage && /[–-]/.test(e.plage) ? " · jusqu'au " + esc(e.plage.split(/[–-]/)[1].trim().replace(/ 20\d\d$/, "")) : "");
    var accroche = e.theme ? e.theme.charAt(0).toUpperCase() + e.theme.slice(1) + "." : "";
    var tirage = blocTirage(e, libelleTirage(e), e.titre || (e.reference ? e.moment.replace(/^Retirage : /, "") : ""));
    if (!c) {
      return '<div class="conteneur"><div class="jour-titre">' + titrePage(e.moment) + "</div>" + ligneDate(e.date, droite) +
        blocTexte(genre(e), accroche, e.texte, true) + tirage + suite(e) + retour(aujourdhui) + "</div>";
    }
    var surtitre = c.type === "majeur" ? "Arcane " + (c.num || "0") : "Carte témoin · arcane mineur";
    var hero = '<section class="hero"><div class="scene">' +
      '<h1 class="titre-geant" hidden style="--n:' + Math.max(c.nom.length, 9) + '">' + fr(c.nom) + "</h1>" +
      carteRetournable("carte-hero", "Retourner la carte du jour", dos("temoin", ""), imageCarte(c)) +
      '</div><p class="indice" aria-hidden="true">Retourne la carte</p></section>';
    return hero + '<div class="conteneur">' + ligneDate(e.date, droite) + blocTexte(surtitre, accroche, e.texte, true) + tirage + suite(e) + retour(aujourdhui) + "</div>";
  }

  /* ---------- Jour ordinaire : pas de carte, mais un tirage et une question ---------- */
  function rendreQuotidien(e, aujourdhui) {
    var n = e.positions.length;
    return '<div class="conteneur"><div class="jour-titre">' + titrePage("Le ciel est calme aujourd'hui") + "</div>" + ligneDate(e.date, "Au quotidien") +
      blocTirage(e, "À tirer · " + (NB[n] || n + " cartes"), "", true) + suite(e) + retour(aujourdhui) + "</div>";
  }

  /* ---------- Hors calendrier ---------- */
  function rendreHors(jours, now) {
    var p = null;
    for (var i = 0; i < jours.length; i++) if (jours[i].date > now.date) { p = jours[i]; break; }
    return '<div class="conteneur"><div class="jour-titre">' + titrePage("Pas de tirage aujourd'hui") + "</div>" + ligneDate(now.date, "Hors calendrier") +
      section('<span class="surtitre">Le calendrier</span>', '<div class="texte-jour"><p>' +
        (p ? "Le calendrier commence le " + formatDate(p.date, { minuscule: true }) + ". Prépare ton jeu et ton carnet." : "Le calendrier de la nouvelle année arrive bientôt.") +
        '</p></div><p style="margin-top:32px"><a class="bouton" href="recevoir.html">Recevoir le tirage de demain</a></p>', "premiere") + "</div>";
  }

  function pageAccueil(jours, now) {
    var main = document.querySelector("main");
    var demande = params.get("date");
    var date = demande && /^\d{4}-\d{2}-\d{2}$/.test(demande) && demande <= now.date ? demande : now.date;
    var e = trouver(jours, date), aujourdhui = date === now.date;
    if (!e) main.innerHTML = rendreHors(jours, now);
    else if (e.type === "fort") main.innerHTML = rendreFort(e, aujourdhui);
    else main.innerHTML = rendreQuotidien(e, aujourdhui);
    if (e) document.title = (aujourdhui ? "Aujourd'hui" : formatDate(date, { jour: false })) + " · " + (e.type === "fort" ? (e.carte ? e.carte.nom : e.moment) : "Tirage du jour");
    // Image de partage : la carte du jour (DA-17)
    if (e && e.carte && e.carte.image) {
      var og = document.querySelector('meta[property="og:image"]');
      if (og) og.setAttribute("content", new URL(e.carte.image, location.href).href);
    }
    if (!aujourdhui && e && e.type === "fort") {
      var lienCal = document.querySelector('.pied a[href="precedents.html"]');
      if (lienCal) lienCal.setAttribute("aria-current", "page");
    }
    retournerCartes(main);
  }

  /* ---------- Le calendrier du ciel ---------- */
  function pagePrecedents(jours, now) {
    var cible = document.getElementById("calendrier");
    var passes = jours.filter(function (j) { return j.type === "fort" && j.date <= now.date; }).reverse();
    var prochain = fortApres(jours, now.date);
    var html = section('<span class="surtitre">' + (passes.length ? "Prochain rendez-vous" : "Premier rendez-vous") + "</span>",
      prochain ? '<div class="prochain"><span class="grande">' + formatDate(prochain.date, { annee: !passes.length }) + '</span><span class="petite">' + fr(prochain.moment) + " · " + dansCombien(ecartJours(now.date, prochain.date)) + "</span></div>"
        : '<div class="prochain"><span class="grande">Bientôt</span></div>');
    if (passes.length) html += section('<span class="surtitre">Les tirages passés</span>', '<ul class="archives" id="archives"></ul><nav class="pagination" aria-label="Pagination des tirages passés"></nav>');
    cible.innerHTML = html;
    if (!passes.length) return;
    var el = document.getElementById("archives"), nav = cible.querySelector(".pagination");
    var PAR_PAGE = 6, pages = Math.ceil(passes.length / PAR_PAGE);
    function afficher(page, focus) {
      var debut = (page - 1) * PAR_PAGE;
      el.innerHTML = passes.slice(debut, debut + PAR_PAGE).map(function (j) {
        var nom = j.carte ? j.carte.nom : j.titre || j.moment;
        return '<li><a class="archive" href="./?date=' + j.date + '">' + vignette(j) +
          '<span class="infos-arch"><span class="surtitre">' + formatDate(j.date, { jour: false }) + " · " + esc(j.moment) + '</span><span class="nom-carte' + (j.carte ? "" : " clair") + '">' + fr(nom) + '</span><span class="sous">' + fr(j.titre || "Retirage") + "</span></span></a></li>";
      }).join("");
      replisImages(el);
      if (pages <= 1) { nav.hidden = true; return; }
      nav.innerHTML =
        (page > 1 ? '<button type="button" data-p="' + (page - 1) + '">← Plus récents</button>' : '<span class="vide"></span>') +
        '<span class="pages">' + page + " / " + pages + "</span>" +
        (page < pages ? '<button type="button" data-p="' + (page + 1) + '">Plus anciens →</button>' : '<span class="vide"></span>');
      if (focus) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    nav.addEventListener("click", function (ev) {
      var b = ev.target.closest("button[data-p]");
      if (b) afficher(parseInt(b.getAttribute("data-p"), 10), true);
    });
    afficher(1, false);
  }

  /* ---------- Inscription (page Recevoir le tirage) ---------- */
  function inscriptions() {
    var form = document.getElementById("form-inscription");
    if (!form) return;
    var msg = form.querySelector(".message-form");
    function dire(texte, ok) { msg.textContent = texte; msg.className = "message-form " + (ok ? "ok" : "erreur"); }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      dire("", true);
      var email = form.EMAIL.value.trim();
      if (form.email_address_check.value) return;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { dire("Vérifie ton adresse email."); form.EMAIL.focus(); return; }
      if (!form.accord.checked) { dire("Coche la case pour accepter de recevoir les tirages."); form.accord.focus(); return; }
      if (!CFG.brevoFormAction) { dire("Les inscriptions ouvrent très bientôt. Reviens dans quelques jours."); return; }
      var bouton = form.querySelector("button[type=submit]");
      bouton.disabled = true;
      var data = new FormData();
      data.append("EMAIL", email);
      data.append("email_address_check", "");
      data.append("locale", "fr");
      fetch(CFG.brevoFormAction, { method: "POST", mode: "no-cors", body: data })
        .then(function () {
          dire("C’est noté. Confirme ton adresse dans l’email que tu vas recevoir : ensuite, la carte t’attendra chaque matin à " + (CFG.heureEnvoi || 7) + "h.", true);
        })
        .catch(function () {
          bouton.disabled = false;
          dire("L’inscription n’est pas passée. Réessaie dans un instant.");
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
  Array.prototype.forEach.call(document.querySelectorAll("[data-dos]"), function (el) { el.innerHTML = dos(el.getAttribute("data-dos"), ""); });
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
      if (m) m.insertAdjacentHTML("afterbegin", '<div class="conteneur"><p class="legende">Le tirage n\'a pas pu se charger. Recharge la page.</p></div>');
    });
  }
})();
