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
    if (opts.jour !== false) o.weekday = "long";
    if (opts.annee !== false) o.year = "numeric";
    var s = new Intl.DateTimeFormat("fr-FR", o).format(versDate(iso));
    s = s.replace(/(^|\s)1 (?=[a-zéû])/, "$11er ");
    return opts.minuscule ? s : s.charAt(0).toUpperCase() + s.slice(1);
  }
  function ecartJours(a, b) { return Math.round((versDate(b) - versDate(a)) / 86400000); }
  function dansCombien(n) { return n === 0 ? "aujourd'hui" : n === 1 ? "demain" : "dans " + n + " jours"; }

  var ROMAIN = ["I", "II", "III", "IIII", "V"];
  // Lame en dégradé granuleux : dos de carte, emplacement du tirage ou arcane sans illustration.
  function lame(cls, contenu, label) {
    return '<div class="lame ' + (cls || "") + '"' + (label ? ' role="img" aria-label="' + esc(label) + '"' : ' aria-hidden="true"') + ">" + (contenu || "") + "</div>";
  }
  function pastille(n) { return '<span class="pastille-num">' + esc(n) + "</span>"; }

  function carte(t) {
    var alt = t.carte + ", arcane " + t.num;
    if (t.image) return '<img src="' + esc(t.image) + '" alt="' + esc(alt) + '">';
    return lame("arcane v2", pastille(t.num) + '<span class="nom">' + esc(t.carte) + "</span>", alt);
  }
  function miniCarte(t) {
    if (t.image) return '<img class="mini" src="' + esc(t.image.replace(/\.jpg$/, "-petit.jpg")) + '" alt="' + esc(t.carte) + '" loading="lazy">';
    return lame("mini v2", pastille(t.num), t.carte);
  }

  function chargerTirages() {
    return fetch("data/tirages.json", { cache: "no-cache" }).then(function (r) { return r.json(); });
  }
  function prochainApres(tirages, date, inclus) {
    for (var i = 0; i < tirages.length; i++) if (inclus ? tirages[i].date >= date : tirages[i].date > date) return tirages[i];
    return null;
  }
  function dernierAvant(tirages, date) {
    var r = null;
    tirages.forEach(function (t) { if (t.date < date) r = t; });
    return r;
  }
  // Prochain email : aujourd'hui s'il y a un tirage et qu'il n'est pas encore l'heure d'envoi, sinon le suivant.
  function prochainEnvoi(tirages, now) {
    var h = CFG.heureEnvoi || 7;
    return prochainApres(tirages, now.date, now.heure < h);
  }

  /* ---------- Menu mobile ---------- */
  function menu() {
    var b = document.querySelector(".menu-btn"), n = document.querySelector(".nav");
    if (!b || !n) return;
    b.addEventListener("click", function () {
      var o = n.classList.toggle("ouvert");
      b.setAttribute("aria-expanded", o ? "true" : "false");
    });
  }

  function dateCourte(iso) {
    var s = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "short", day: "numeric", month: "long", year: "numeric" }).format(versDate(iso));
    s = s.replace(/(^|\s)1 (?=[a-zéû])/, "$11er ");
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function bandeau(date, droite, cls, droiteCourte) {
    return '<div class="bandeau ' + (cls || "") + '"><span><span class="long">' + formatDate(date) + '</span><span class="court">' + dateCourte(date) + '</span></span><span><span class="long">' + droite + '</span><span class="court">' + (droiteCourte || droite) + "</span></span></div>";
  }
  function avecEspace(q) { return esc(q).replace(/ ([?!:;])/g, "&#160;$1"); }
  var NB = { 3: "trois cartes", 4: "quatre cartes", 5: "cinq cartes" };

  /* ---------- Accueil ---------- */
  function rendreTirage(t, estAujourdhui) {
    var positions = t.positions.map(function (p, i) {
      return '<li class="pos">' + lame(["", "v2", "v3", "v2", ""][i], pastille(ROMAIN[i])) + '<span class="legende">' + esc(p) + "</span></li>";
    }).join("");
    var mots = t.motscles.join(", ").toLowerCase();
    mots = mots.charAt(0).toUpperCase() + mots.slice(1) + ".";
    return '<section class="jour">' +
        bandeau(t.date, esc(t.ciel).replace(", ", " · "), "apparait a0", esc(t.moment.split(",")[0])) +
        '<div class="jour-grille">' +
          '<div class="temoin anim-carte"><div class="flip"><div class="face face-dos">' + lame("dos", "", "") + '</div><div class="face face-avant">' + carte(t) + "</div></div></div>" +
          '<div class="jour-texte">' +
            '<span class="surtitre apparait a1">Arcane ' + esc(t.num) + "</span>" +
            '<h1 class="titre-carte apparait a2">' + esc(t.carte) + "</h1>" +
            '<p class="mots apparait a3">' + esc(mots) + "</p>" +
            '<p class="message lettrine apparait a4">' + esc(t.message) + "</p>" +
          "</div>" +
        "</div>" +
      "</section>" +
      '<section class="section-filet apparait a5" aria-labelledby="titre-tirage">' +
        '<div class="col-gauche"><span class="surtitre">Le tirage · ' + (NB[t.positions.length] || t.positions.length + " cartes") + (t.forme === "croix" ? " en croix" : "") + '</span>' +
          '<h2 id="titre-tirage">' + esc(t.titre) + "</h2>" + (t.note ? "<p>" + esc(t.note) + "</p>" : "") + "</div>" +
        '<ol class="positions' + (t.forme === "croix" ? " croix" : "") + '" style="--n:' + t.positions.length + '">' + positions + "</ol>" +
      "</section>" +
      '<section class="section-filet apparait a6">' +
        '<div class="col-gauche"><span class="surtitre">À écrire</span><p style="margin-top:12px;font-size:15px">Prends ton carnet, note la date et la carte, puis écris 10 minutes sans t\'arrêter ni te relire.</p></div>' +
        '<p class="question">' + avecEspace(t.prompt) + "</p>" +
      "</section>" +
      (estAujourdhui ? "" : '<p class="retour apparait a6"><a href="precedents.html">Tous les tirages précédents</a> · <a href="./">Aujourd\'hui</a></p>');
  }

  function rendreVide(tirages, now) {
    var p = prochainApres(tirages, now.date), d = dernierAvant(tirages, now.date);
    var infoP = p
      ? '<div><dt>Prochain tirage</dt><dd class="grande">' + formatDate(p.date, { annee: false }) + '</dd><dd class="petite">' + esc(p.moment) + " · " + dansCombien(ecartJours(now.date, p.date)) + "</dd></div>"
      : '<div><dt>Prochain tirage</dt><dd class="grande">Bientôt</dd><dd class="petite">Le calendrier de la nouvelle année arrive.</dd></div>';
    var infoD = d
      ? '<div class="avec-mini">' + miniCarte(d) + '<div style="display:flex;flex-direction:column;gap:4px;min-width:0"><dt>Dernier tirage</dt><dd class="nom-carte">' + esc(d.carte) + '</dd><dd class="petite" style="font-size:14px">' + formatDate(d.date, { jour: false, annee: false }) + " · " + esc(d.titre) + ' · <a href="./?date=' + d.date + '">Revoir</a></dd></div></div>'
      : "";
    var texte = d
      ? "Le ciel ne marque pas de moment particulier aujourd'hui. Profite de cette pause pour relire ce que tu as écrit dans ton carnet."
      : "Le premier tirage arrive bientôt. À chaque moment fort du ciel, une carte de Marseille, un tirage et une question t'attendront ici. Prépare ton jeu et ton carnet.";
    return '<section class="jour">' + bandeau(now.date, "Jour sans tirage", "apparait a0") +
      '<div class="vide-grille"><div class="flotte">' + lame("dos v2", "", "Dos de carte") + "</div>" +
      '<div class="vide-texte apparait a2"><h1>Pas de tirage aujourd\'hui</h1><p>' + texte + "</p>" +
      '<dl class="infos">' + infoP + infoD + "</dl>" +
      '<div><a class="bouton grand" href="inscription.html">Recevoir le prochain tirage</a></div></div></div></section>';
  }

  function pageAccueil(tirages, now) {
    var main = document.querySelector("main");
    var demande = params.get("date");
    var t = null, aujourdhui = true;
    if (demande && demande <= now.date) {
      t = tirages.filter(function (x) { return x.date === demande; })[0] || null;
      aujourdhui = demande === now.date;
    }
    if (!t && (!demande || demande > now.date)) t = tirages.filter(function (x) { return x.date === now.date; })[0] || null;
    if (t) {
      main.innerHTML = rendreTirage(t, aujourdhui);
      document.title = (aujourdhui ? "Aujourd'hui · " : "Tirage du " + formatDate(t.date, { jour: false, minuscule: true }) + " · ") + t.carte;
    } else {
      main.innerHTML = rendreVide(tirages, now);
    }
    main.classList.remove("chargement");
  }

  /* ---------- Tirages précédents ---------- */
  function pagePrecedents(tirages, now) {
    var el = document.getElementById("archives");
    var passes = tirages.filter(function (t) { return t.date <= now.date; }).reverse();
    if (!passes.length) {
      var p = prochainApres(tirages, now.date);
      el.outerHTML = '<div class="encart-seul"><span class="surtitre">Premier tirage</span><span class="grande">' + (p ? formatDate(p.date) : "Bientôt") + '</span><span class="petite">' + (p ? esc(p.moment) + " · " + dansCombien(ecartJours(now.date, p.date)) : "") + "</span></div>";
      return;
    }
    el.innerHTML = passes.map(function (t, i) {
      return '<li class="apparait" style="animation-delay:' + (0.1 + i * 0.05).toFixed(2) + 's"><a class="archive" href="./?date=' + t.date + '">' + miniCarte(t) +
        '<span class="infos-arch"><span class="surtitre">' + formatDate(t.date, { jour: false }) + '</span><span class="nom-carte">' + esc(t.carte) + '</span><span class="sous">' + esc(t.titre) + "</span></span></a></li>";
    }).join("");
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
  function pageConfirmation(tirages, now) {
    var el = document.getElementById("prochain-envoi");
    var p = prochainEnvoi(tirages, now);
    if (!el) return;
    if (!p) { el.innerHTML = "Prochain tirage : bientôt."; return; }
    el.innerHTML = 'Ton premier email arrivera le <strong>' + formatDate(p.date, { annee: false, minuscule: true }) + " à " + (CFG.heureEnvoi || 7) + "h00</strong> · <span>" + esc(p.moment) + "</span>";
  }

  /* ---------- Démarrage ---------- */
  menu();
  var c = document.querySelector("[data-contact]");
  if (c && CFG.contact) { c.href = "mailto:" + CFG.contact; c.hidden = false; }
  var page = document.body.getAttribute("data-page");
  if (page === "inscription") pageInscription();
  if (["accueil", "precedents", "confirmation"].indexOf(page) >= 0) {
    var now = maintenant();
    chargerTirages().then(function (tirages) {
      tirages.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
      if (page === "accueil") pageAccueil(tirages, now);
      if (page === "precedents") pagePrecedents(tirages, now);
      if (page === "confirmation") pageConfirmation(tirages, now);
    }).catch(function () {
      var m = document.querySelector("main");
      if (m) m.insertAdjacentHTML("afterbegin", '<p class="erreur">Les tirages n\'ont pas pu se charger. Recharge la page.</p>');
    });
  }
})();
