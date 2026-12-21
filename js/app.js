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

  /* ---------- Cartes ---------- */
  // Lame en dégradé granuleux : dos de carte, emplacement du tirage ou arcane sans illustration.
  function lame(cls, contenu, label) {
    return '<div class="lame ' + (cls || "") + '"' + (label ? ' role="img" aria-label="' + esc(label) + '"' : ' aria-hidden="true"') + ">" + (contenu || "") + "</div>";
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
  function blocTirage(e, surtitre, titre, cls) {
    var croix = e.zones && e.zones.some(Boolean);
    var lis = e.positions.map(function (p, i) {
      var z = croix && e.zones[i] ? ' style="grid-area:' + e.zones[i] + '"' : "";
      return '<li class="pos"' + z + ">" + lame(["", "v2", "v3", "v2", ""][i % 5], pastille(ROMAIN[i])) + '<span class="legende">' + fr(p) + "</span></li>";
    }).join("");
    var notes = "";
    if (e.reference) notes += "<p>Tirage de référence : " + fr(e.reference.replace(/\s*:$/, ".")) + "</p>";
    return '<section class="section-filet apparait ' + (cls || "a5") + '">' +
      '<div class="col-gauche"><span class="surtitre">' + surtitre + "</span>" + (titre ? "<h2>" + fr(titre) + "</h2>" : "") + notes + "</div>" +
      '<ol class="positions' + (croix ? " croix" : "") + '" style="--n:' + e.positions.length + '">' + lis + "</ol></section>";
  }
  function blocEcrire(prompt, cls, label) {
    return '<section class="section-filet apparait ' + (cls || "a6") + '">' +
      '<div class="col-gauche"><span class="surtitre">' + (label || "À écrire") + '</span><p style="margin-top:12px;font-size:15px">Prends ton carnet et écris, idéalement sans t\'arrêter ni te relire.</p></div>' +
      '<p class="question">' + fr(prompt) + "</p></section>";
  }
  function libelleTirage(e) {
    if (e.reference) return "Retirage";
    var n = e.positions.length;
    var t = "Le tirage · " + (NB[n] || n + " cartes");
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
      ? '<div class="jour-grille">' +
          '<div class="temoin anim-carte"><div class="flip"><div class="face face-dos">' + lame("dos", "", "") + '</div><div class="face face-avant">' + carte(c) + "</div></div></div>" +
          '<div class="jour-texte"><span class="surtitre apparait a1">' + surtitre + '</span><h1 class="titre-carte apparait a2">' + fr(titre) + "</h1>" + mots + '<div class="apparait a4">' + texte + "</div></div>" +
        "</div>"
      : '<div class="jour-seul"><span class="surtitre apparait a1">' + surtitre + '</span><h1 class="titre-carte moyen apparait a2">' + fr(titre) + "</h1>" + mots + '<div class="apparait a4">' + texte + "</div></div>";
    var html = '<section class="jour">' + bandeau(e.date, droite, esc(e.moment.split(" en ")[0].replace(/^Retirage : /, "Retirage"))) + hero + "</section>" +
      blocTirage(e, libelleTirage(e), e.titre || (e.reference ? e.moment.replace(/^Retirage : /, "") : ""), "a5");
    (e.extras || []).forEach(function (x) {
      html += blocTirage(x, "Aussi aujourd'hui · " + fr(x.moment), x.titre || "", "a5");
    });
    html += blocEcrire(e.prompt, "a6");
    (e.extras || []).forEach(function (x) { if (x.prompt) html += blocEcrire(x.prompt, "a6", "À écrire · retirage"); });
    return html + retour(aujourdhui);
  }

  /* ---------- Jour sans événement astro : pas de carte, mais tirage et journaling ---------- */
  function rendreQuotidien(e, jours, aujourdhui) {
    var n = e.positions.length;
    var tirage = blocTirage(e, "Le tirage · " + (NB[n] || n + " cartes"), "", "a2");
    if (e.periode) tirage = tirage.replace('</span></div><ol', '</span><p class="contexte">' + fr(e.periode) + "</p></div><ol");
    return '<section class="jour">' + bandeau(e.date, "Au quotidien") +
      '<h1 class="grand-titre apparait a1">Le ciel est calme aujourd\'hui</h1></section>' +
      tirage + blocEcrire(e.prompt, "a3") + retour(aujourdhui);
  }

  function retour(aujourdhui) {
    return aujourdhui ? "" : '<p class="retour apparait a6"><a href="precedents.html">Événements passés</a> · <a href="./">Aujourd\'hui</a></p>';
  }

  /* ---------- Hors calendrier ---------- */
  function rendreHors(jours, now) {
    var p = null;
    for (var i = 0; i < jours.length; i++) if (jours[i].date > now.date) { p = jours[i]; break; }
    return '<section class="jour">' + bandeau(now.date, "Hors calendrier") +
      '<div class="vide-grille"><div class="flotte">' + lame("dos v2", "", "Dos de carte") + "</div>" +
      '<div class="vide-texte apparait a2"><h1>Pas de tirage aujourd\'hui</h1><p>' +
      (p ? "Le calendrier commence le " + formatDate(p.date, { minuscule: true }) + ". Prépare ton jeu et ton carnet." : "Le calendrier de la nouvelle année arrive bientôt.") +
      '</p><div><a class="bouton grand" href="inscription.html">Recevoir chaque jour</a></div></div></div></section>';
  }

  function pageAccueil(jours, now) {
    var main = document.querySelector("main");
    var demande = params.get("date");
    var date = demande && /^\d{4}-\d{2}-\d{2}$/.test(demande) && demande <= now.date ? demande : now.date;
    var e = trouver(jours, date), aujourdhui = date === now.date;
    main.classList.toggle("sans-carte", !(e && e.type === "fort" && e.carte));
    if (!e) main.innerHTML = rendreHors(jours, now);
    else if (e.type === "fort") main.innerHTML = rendreFort(e, aujourdhui);
    else main.innerHTML = rendreQuotidien(e, jours, aujourdhui);
    if (e) document.title = (aujourdhui ? "Aujourd'hui" : formatDate(date, { jour: false })) + " · " + (e.type === "fort" ? (e.carte ? e.carte.nom : e.moment) : "Tirage du jour");
    main.classList.remove("chargement");
    // Sur un jour passé, « Aujourd'hui » n'est plus la page active : c'est une archive des événements astro.
    if (!aujourdhui) {
      var lienAuj = document.querySelector('.nav a[href="./"]'), lienEv = document.querySelector('.nav a[href="precedents.html"]');
      if (lienAuj) lienAuj.removeAttribute("aria-current");
      if (lienEv && e && e.type === "fort") lienEv.setAttribute("aria-current", "page");
    }
    preparerCarte(main);
  }
  // Lance le retournement quand l'image de la carte est prête (sinon l'animation saccade).
  function preparerCarte(main) {
    var t = main.querySelector(".temoin.anim-carte");
    if (!t) return;
    var img = t.querySelector("img");
    function go() {
      requestAnimationFrame(function () {
        // Décalage entre la place finale de la carte et le centre de l'écran.
        var r = t.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
        var sc = Math.min(1.12, (vh * 0.78) / r.height);
        t.style.setProperty("--dx", Math.round(vw / 2 - (r.left + r.width / 2)) + "px");
        t.style.setProperty("--dy", Math.round(vh / 2 - (r.top + r.height / 2)) + "px");
        t.style.setProperty("--s", sc.toFixed(3));
        t.classList.add("pret");
      });
    }
    if (!img || img.complete) { go(); return; }
    var fait = false;
    function once() { if (!fait) { fait = true; go(); } }
    (img.decode ? img.decode() : Promise.reject()).then(once, function () { img.addEventListener("load", once); img.addEventListener("error", once); });
    setTimeout(once, 1500);
  }

  /* ---------- Événements astro ---------- */
  function pagePrecedents(jours, now) {
    var el = document.getElementById("archives");
    var passes = jours.filter(function (j) { return j.type === "fort" && j.date <= now.date; }).reverse();
    var prochain = fortApres(jours, now.date);
    if (prochain && passes.length) {
      el.insertAdjacentHTML("beforebegin", '<section class="section-filet prochain"><span class="surtitre">Prochain événement</span><div><span class="grande">' + formatDate(prochain.date, { annee: false }) + '</span><span class="petite">' + fr(prochain.moment) + " · " + dansCombien(ecartJours(now.date, prochain.date)) + '</span></div></section><section class="section-filet prochain"><span class="surtitre">Déjà passés</span><span></span></section>');
    }
    if (!passes.length) {
      var p = fortApres(jours, now.date);
      el.outerHTML = '<div class="encart-seul"><span class="surtitre">Premier événement</span><span class="grande">' + (p ? formatDate(p.date) : "Bientôt") + '</span><span class="petite">' + (p ? fr(p.moment) : "") + "</span></div>";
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
  function pageInscription() {
    var form = document.getElementById("form-inscription");
    if (!form) return;
    var err = form.querySelector(".erreur");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      err.textContent = "";
      var email = form.EMAIL.value.trim();
      if (form.email_address_check.value) return;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = "Vérifie ton adresse email."; form.EMAIL.focus(); return; }
      if (!form.accord.checked) { err.textContent = "Coche la case pour accepter de recevoir les tirages."; return; }
      if (!CFG.brevoFormAction) { err.textContent = "Les inscriptions ouvrent très bientôt. Reviens dans quelques jours !"; return; }
      var bouton = form.querySelector("button[type=submit]");
      bouton.disabled = true; bouton.textContent = "Envoi…";
      var data = new FormData();
      data.append("EMAIL", email);
      data.append("email_address_check", "");
      data.append("locale", "fr");
      fetch(CFG.brevoFormAction, { method: "POST", mode: "no-cors", body: data })
        .then(function () { location.href = "confirmation.html"; })
        .catch(function () {
          bouton.disabled = false; bouton.textContent = "Je m'inscris";
          err.textContent = "Oups, l'inscription n'est pas passée. Réessaie dans un instant.";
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
  var c = document.querySelector("[data-contact]");
  if (c && CFG.contact) { c.href = "mailto:" + CFG.contact; c.hidden = false; }
  var page = document.body.getAttribute("data-page");
  if (page === "inscription") pageInscription();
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
