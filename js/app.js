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

  var ETINCELLE = '<path d="M50 0 L56 44 L100 50 L56 56 L50 100 L44 56 L0 50 L44 44 Z"/>';
  function etincelle(taille, couleur, cls) {
    return '<svg class="' + (cls || "") + '" aria-hidden="true" width="' + taille + '" height="' + taille + '" viewBox="0 0 100 100" fill="' + couleur + '">' + ETINCELLE + "</svg>";
  }
  var MOTIF = '<svg class="motif" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="none" stroke="#8D95EF" stroke-opacity=".6"/><path d="M52 14 C30 24 24 50 36 70 C46 86 70 90 84 78 C66 82 48 70 44 52 C40 36 44 22 52 14 Z" fill="#FFF0FF" opacity=".92"/><g transform="translate(60,26) scale(.2)" fill="#FFF0FF">' + ETINCELLE + "</g></svg>";

  function carte(t, cls, petite) {
    var alt = t.carte + ", arcane " + t.num;
    if (t.image) {
      var src = petite ? t.image.replace(/\.jpg$/, "-petit.jpg") : t.image;
      return '<img class="' + (cls || "") + '" src="' + esc(src) + '" alt="' + esc(alt) + '" loading="' + (petite ? "lazy" : "eager") + '">';
    }
    return '<div class="carte-gen ' + (cls || "") + '" role="img" aria-label="' + esc(alt) + '">' +
      '<span class="num">' + esc(t.num) + "</span>" + MOTIF + '<span class="nom">' + esc(t.carte) + "</span></div>";
  }
  function miniCarte(t) {
    if (t.image) return carte(t, "mini", true);
    return '<div class="mini carte-gen" role="img" aria-label="' + esc(t.carte) + '"><span class="num" style="font-size:22cqw">' + esc(t.num) + "</span></div>";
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

  /* ---------- Fond étoilé ---------- */
  function etoiles() {
    var el = document.querySelector(".etoiles");
    if (!el) return;
    var graine = 7;
    function rnd() { graine = (graine * 16807) % 2147483647; return (graine - 1) / 2147483646; }
    var html = "";
    for (var i = 0; i < 120; i++) {
      var taille = [1.5, 2, 2.5, 3][Math.floor(rnd() * 4)];
      var c = rnd() < 0.72 ? "#FFF0FF" : "#8D95EF";
      var o = (0.37 + rnd() * 0.48).toFixed(2);
      var vit = rnd() < 0.3;
      html += '<span class="' + (vit ? "vit" : "") + '" style="left:' + (rnd() * 100).toFixed(2) + "%;top:" + (rnd() * 100).toFixed(2) + "%;width:" + taille + "px;height:" + taille + "px;background:" + c + ";opacity:" + o + ";--o:" + o + ";--d:" + (3 + rnd() * 5).toFixed(1) + "s;box-shadow:0 0 " + taille * 3 + "px " + c + '"></span>';
    }
    for (var j = 0; j < 12; j++) {
      var s = [8, 10, 12, 14][Math.floor(rnd() * 4)];
      var col = rnd() < 0.5 ? "#FFF0FF" : "#8D95EF";
      html += etincelle(s, col, "").replace("<svg ", '<svg style="left:' + (rnd() * 100).toFixed(2) + "%;top:" + (rnd() * 100).toFixed(2) + "%;filter:drop-shadow(0 0 4px " + col + ')" ');
    }
    el.innerHTML = html;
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

  /* ---------- Accueil ---------- */
  function rendreTirage(t, estAujourdhui) {
    var positions = t.positions.map(function (p, i) {
      return '<div class="pos"><div class="emplacement" aria-hidden="true">' + ["I", "II", "III", "IIII", "V"][i] + "</div><span>" + esc(p) + "</span></div>";
    }).join("");
    var note = t.note ? '<div class="tirage-note">' + etincelle(14, "#8D95EF") + "<span>" + esc(t.note) + "</span></div>" : "";
    return '<section class="jour">' +
      '<div class="temoin anim-carte"><div class="flip"><div class="face face-dos" aria-hidden="true">' + DOS + '</div><div class="face face-avant">' + carte(t) + '</div></div>' + etincelle(24, "#FFF0FF", "etincelle") + "</div>" +
      '<div class="jour-texte">' +
        '<div class="jour-date apparait a1"><span class="surtitre">' + formatDate(t.date) + '</span><span class="ciel">' + esc(t.ciel) + "</span></div>" +
        '<h1 class="titre-carte apparait a2">' + esc(t.carte) + "</h1>" +
        '<div class="pastilles apparait a3">' + t.motscles.map(function (m) { return "<span>" + esc(m) + "</span>"; }).join("") + "</div>" +
        '<div class="message panneau apparait a4"><span class="surtitre">Le message</span><p>' + esc(t.message) + "</p></div>" +
      "</div></section>" +
      '<section class="tirage panneau apparait a5" aria-labelledby="titre-tirage">' +
        '<div class="tirage-entete"><span class="surtitre">' + (estAujourdhui ? "Tirage du jour" : "Le tirage") + '</span><h2 id="titre-tirage">' + esc(t.titre) + "</h2></div>" +
        '<div class="positions' + (t.forme === "croix" ? " croix" : "") + '" style="--n:' + t.positions.length + '">' + positions + "</div>" + note +
      "</section>" +
      '<section class="prompt panneau apparait a6"><span class="surtitre">Prompt d\'écriture</span>' +
        '<svg aria-hidden="true" width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="#8D95EF" stroke-width="1.6" stroke-linejoin="round" style="filter:drop-shadow(0 0 6px rgba(141,149,239,.6))"><path d="M8 6h20a4 4 0 0 1 4 4v24H12a4 4 0 0 1-4-4z"/><line x1="14" y1="14" x2="26" y2="14"/><line x1="14" y1="20" x2="26" y2="20"/><line x1="14" y1="26" x2="22" y2="26"/></svg>' +
        '<p class="question">' + esc(t.prompt).replace(/ \?$/, "&#160;?") + "</p>" +
        '<p class="consigne">Prends ton carnet, note la date et la carte, puis écris 10 minutes sans t\'arrêter ni te relire.</p></section>' +
      (estAujourdhui ? "" : '<p class="retour apparait a6"><a href="precedents.html">Tous les tirages précédents</a> · <a href="./">Le tirage du jour</a></p>');
  }

  var DOS = '<svg role="img" aria-label="Dos de carte" viewBox="0 0 200 343"><defs><radialGradient id="bgd" cx="50%" cy="45%" r="70%"><stop offset="0%" stop-color="#3A5874"/><stop offset="55%" stop-color="#1A2A3E"/><stop offset="100%" stop-color="#032221"/></radialGradient><filter id="gld" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter></defs><rect x="1" y="1" width="198" height="341" rx="14" fill="url(#bgd)" stroke="#FFF0FF" stroke-width="1.5"/><rect x="11" y="11" width="178" height="321" rx="9" fill="none" stroke="#8D95EF" stroke-opacity="0.6"/><rect x="17" y="17" width="166" height="309" rx="6" fill="none" stroke="#8D95EF" stroke-opacity="0.3" stroke-dasharray="2 5"/><circle cx="100" cy="171" r="46" fill="none" stroke="#8D95EF" stroke-opacity="0.55"/><circle cx="100" cy="171" r="30" fill="#8D95EF" opacity="0.35" filter="url(#gld)"/><path d="M100 129 C78 140 72 166 84 186 C94 202 118 206 132 194 C114 198 96 186 92 168 C88 152 92 138 100 129 Z" fill="#FFF0FF" opacity="0.9"/><g transform="translate(112,140) scale(0.2)" fill="#FFF0FF">' + ETINCELLE + '</g><g transform="translate(91,40) scale(0.18)" fill="#8D95EF">' + ETINCELLE + '</g><g transform="translate(91,285) scale(0.18)" fill="#8D95EF">' + ETINCELLE + '</g><circle cx="45" cy="90" r="1.5" fill="#FFF0FF"/><circle cx="155" cy="80" r="1.2" fill="#FFF0FF"/><circle cx="150" cy="250" r="1.5" fill="#8D95EF"/><circle cx="50" cy="260" r="1.2" fill="#FFF0FF"/><circle cx="160" cy="170" r="1" fill="#FFF0FF"/><circle cx="40" cy="175" r="1" fill="#8D95EF"/></svg>';

  function rendreVide(tirages, now) {
    var p = prochainApres(tirages, now.date), d = dernierAvant(tirages, now.date);
    var encartP = p
      ? '<div class="encart panneau"><span class="surtitre">Prochain tirage</span><span class="grande">' + formatDate(p.date, { annee: false }) + '</span><span class="petite">' + esc(p.moment) + " · " + dansCombien(ecartJours(now.date, p.date)) + "</span></div>"
      : '<div class="encart panneau"><span class="surtitre">Prochain tirage</span><span class="grande">Bientôt</span><span class="petite">Le calendrier de la nouvelle année arrive.</span></div>';
    var encartD = d
      ? '<div class="encart panneau avec-carte">' + miniCarte(d) + '<div style="display:flex;flex-direction:column;gap:4px;min-width:0"><span class="surtitre">Dernier tirage</span><span class="nom-carte">' + esc(d.carte) + '</span><span class="petite" style="font-size:14px;color:var(--texte-calme)">' + formatDate(d.date, { jour: false, annee: false }) + " · " + esc(d.titre) + '</span><a href="./?date=' + d.date + '" style="font-size:14px;padding:4px 0">Revoir ce tirage</a></div></div>'
      : "";
    var texte = d
      ? "Le ciel ne marque pas de moment particulier aujourd'hui. Profite de cette pause pour relire ce que tu as écrit dans ton carnet."
      : "Le premier tirage arrive bientôt. Chaque moment fort du ciel, une carte de Marseille, un tirage et une question t'attendent ici. Prépare ton jeu et ton carnet.";
    return '<section class="vide"><div class="dos flotte apparait a0">' + DOS + "</div>" +
      '<div class="vide-texte apparait a2"><span class="surtitre" style="font-size:17px">' + formatDate(now.date) + "</span>" +
      "<h1>Pas de tirage aujourd'hui</h1><p>" + texte + "</p>" +
      '<div class="encarts">' + encartP + encartD + "</div>" +
      '<a class="bouton grand" href="inscription.html">Recevoir le prochain tirage</a></div></section>';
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
      document.title = (aujourdhui ? "Tirage du jour · " : "Tirage du " + formatDate(t.date, { jour: false, minuscule: true }) + " · ") + t.carte;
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
      el.outerHTML = '<div class="encart panneau" style="max-width:480px"><span class="surtitre">Premier tirage</span><span class="grande">' + (p ? formatDate(p.date) : "Bientôt") + '</span><span class="petite">' + (p ? esc(p.moment) + " · " + dansCombien(ecartJours(now.date, p.date)) : "") + "</span></div>";
      return;
    }
    el.innerHTML = passes.map(function (t, i) {
      return '<a class="archive panneau apparait" style="animation-delay:' + (0.1 + i * 0.06).toFixed(2) + 's" href="./?date=' + t.date + '">' + miniCarte(t) +
        '<span class="infos"><span class="surtitre">' + formatDate(t.date, { jour: false }) + '</span><span class="nom-carte">' + esc(t.carte) + '</span><span class="sous">' + esc(t.titre) + "</span></span></a>";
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
    if (!p) { el.innerHTML = '<span class="surtitre">Prochain tirage</span><span class="grande">Bientôt</span>'; return; }
    el.innerHTML = '<span class="surtitre">Ton premier email arrivera le</span><span class="grande">' + formatDate(p.date, { annee: false, minuscule: true }) + " à " + (CFG.heureEnvoi || 7) + 'h00</span><span class="petite">' + esc(p.moment) + "</span>";
  }

  /* ---------- Démarrage ---------- */
  etoiles();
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
