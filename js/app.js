// Tirage du jour : rendu des pages à partir de data/jours.json.
(() => {
  "use strict";
  const CFG = window.TIRAGE_CONFIG || {};
  const params = new URLSearchParams(location.search);
  const reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ROMAIN = ["I", "II", "III", "IIII", "V"];
  const NB = ["", "une carte", "deux cartes", "trois cartes", "quatre cartes", "cinq cartes"];

  /* ---------- Texte et dates ---------- */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  // Espace insécable avant ? ! : ; et après «
  const fr = (s) => esc(s).replace(/ ([?!:;»])/g, "&#160;$1").replace(/« /g, "«&#160;");

  // Date et heure à Paris. ?simuler=2027-01-10 (ou 2027-01-10T06) pour tester.
  function maintenant() {
    const sim = params.get("simuler");
    if (/^\d{4}-\d{2}-\d{2}(T\d{1,2})?$/.test(sim || "")) {
      const [date, h] = sim.split("T");
      return { date, heure: h ? +h : 12 };
    }
    const o = {};
    new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date()).forEach((x) => { o[x.type] = x.value; });
    return { date: `${o.year}-${o.month}-${o.day}`, heure: +o.hour };
  }
  const versDate = (iso) => new Date(iso + "T12:00:00Z");
  function formatDate(iso, { court = false, jour = true, annee = true, minuscule = false } = {}) {
    const o = { timeZone: "UTC", day: "numeric", month: "long" };
    if (jour) o.weekday = court ? "short" : "long";
    if (annee) o.year = "numeric";
    const s = new Intl.DateTimeFormat("fr-FR", o).format(versDate(iso)).replace(/(^|\s)1 (?=[a-zéû])/, "$11er ");
    return minuscule ? s : s[0].toUpperCase() + s.slice(1);
  }
  const ecartJours = (a, b) => Math.round((versDate(b) - versDate(a)) / 864e5);
  const dansCombien = (n) => (n === 0 ? "aujourd'hui" : n === 1 ? "demain" : `dans ${n} jours`);

  /* ---------- Dos constellation ---------- */
  // Une constellation par dos, dans un repère 100 × 160. La première étoile est la plus grande.
  const DOS = {
    temoin: [[50, 24], [51, 50], [67, 54], [74, 92], [44, 120], [22, 90], [30, 60]],
    1: [[30, 30], [42, 52], [62, 48], [72, 76], [56, 104], [34, 120]],
    2: [[52, 26], [50, 58], [72, 62], [78, 100], [60, 126], [26, 114], [22, 80]],
    3: [[24, 34], [40, 50], [60, 40], [76, 58], [66, 94], [42, 106], [50, 132]],
    4: [[70, 28], [54, 44], [36, 40], [28, 70], [44, 96], [68, 108], [60, 134]],
    5: [[34, 26], [58, 36], [50, 62], [70, 84], [48, 104], [30, 96], [40, 130]],
  };
  function dos(cle, num = "", cls = "") {
    const pts = DOS[cle] || DOS[1];
    const etoiles = pts.map(([x, y], i) => `<span class="etoile${i ? "" : " premiere"}" style="left:${x}%;top:${(y / 1.6).toFixed(2)}%"></span>`).join("");
    return `<span class="${cls} dos" aria-hidden="true"><span class="cadre"></span><span class="ellipse"></span>` +
      `<svg viewBox="0 0 100 160" preserveAspectRatio="none" focusable="false"><polyline points="${pts.join(" ")}" fill="none" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" opacity=".8"/></svg>` +
      etoiles + (num ? `<span class="medaillon">${num}</span>` : "") + "</span>";
  }

  /* ---------- Carte retournable ---------- */
  // Le dos est visible ; la face est dans le DOM, en aria-hidden tant que la carte est de dos.
  const carte = (cls, label, dosHTML, recto) =>
    `<button class="carte ${cls}" type="button" aria-pressed="false" aria-label="${esc(label)}"><span class="flip">${dosHTML}<span class="face recto" aria-hidden="true">${recto}</span></span></button>`;

  function retournerCartes(main) {
    main.addEventListener("click", (ev) => {
      const b = ev.target.closest(".carte");
      if (!b) return;
      const on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", on);
      b.querySelector(".recto").setAttribute("aria-hidden", !on);
      if (b.classList.contains("carte-hero")) heroRetourne(b, on);
    });
  }
  // Hero : la microcopy s'efface, puis le titre géant apparaît à la fin du retournement.
  function heroRetourne(b, on) {
    const hero = b.closest(".hero");
    const titre = hero.querySelector(".titre-geant");
    hero.querySelector(".indice").classList.toggle("cache", on);
    titre.hidden = true;
    titre.classList.remove("entre");
    if (!on) return;
    setTimeout(() => {
      if (b.getAttribute("aria-pressed") !== "true") return;
      titre.hidden = false;
      titre.classList.add("entre");
    }, reduit ? 200 : 500);
  }

  /* ---------- Blocs de page ---------- */
  // Blackletter : 4 mots au plus, sur une ligne. Sinon Fraunces.
  function titrePage(t) {
    const noir = t.split(" ").length <= 4 && t.length <= 16;
    return `<div class="jour-titre"><h1 class="${noir ? "h1-page" : "h1-texte"}">${fr(t)}</h1></div>`;
  }
  const ligneDate = (date, droite) =>
    `<div class="ligne-date"><span><span class="long">${formatDate(date)}</span><span class="court">${formatDate(date, { court: true })}</span></span><span>${droite}</span></div>`;
  const section = (gauche, droite, cls = "") =>
    `<section class="section ${cls}"><div class="gauche">${gauche}</div><div class="droite">${droite}</div></section>`;
  const surtitre = (t) => `<span class="surtitre">${t}</span>`;
  const h2 = (t) => (t ? `<h2 class="h2">${fr(t)}</h2>` : "");
  const legende = (t, cls = "") => (t ? `<p class="legende ${cls}">${t}</p>` : "");

  const blocTexte = (sur, accroche, texte) =>
    section(surtitre(sur) + h2(accroche), `<div class="texte-jour">${(texte || []).map((p) => `<p>${fr(p)}</p>`).join("")}</div>`, "premiere");

  function blocTirage(e, sur, titre = "", premiere = false) {
    const n = e.positions.length;
    const croix = (e.zones || []).some(Boolean);
    const lis = e.positions.map((p, i) => {
      const zone = croix && e.zones[i] ? ` style="grid-area:${e.zones[i]}"` : "";
      return `<li${zone}>` + carte("carte-pos", "Carte " + ROMAIN[i], dos(i + 1, ROMAIN[i], "face"),
        `<span class="num">${ROMAIN[i]}</span><span class="sens">${fr(p)}</span>`) + "</li>";
    }).join("");
    const aide = n === 1 ? "Tire ta carte avec ton jeu, puis retourne-la pour lire sa position."
      : "Tire tes cartes avec ton jeu, puis retourne chaque carte pour lire sa position.";
    const gauche = surtitre(sur) + h2(titre) + legende(e.periode && fr(e.periode)) +
      legende(e.reference && "Tirage de référence : " + fr(e.reference.replace(/\s*:$/, "."))) + legende(aide);
    const droite = `<ol class="positions${croix ? " croix" : ""}" style="--n:${n}">${lis}</ol>` + legende(aide, "legende-mobile");
    return section(gauche, droite, "tirage" + (croix || n >= 4 ? " large" : "") + (premiere ? " premiere" : ""));
  }
  function libelleTirage(e) {
    if (e.reference) return "Retirage";
    const n = e.positions.length;
    return "À tirer · " + (NB[n] || n + " cartes") + (/croix/.test(e.nb || "") ? " en croix" : "");
  }
  const blocEcrire = (question, label = "À écrire") =>
    section(surtitre(label) + legende("Prends ton carnet et écris ta réponse."),
      `<div class="question-bloc"><span class="trait" aria-hidden="true"></span><p class="question">${fr(question)}</p></div>`);

  // Tirages en plus, question, questions en plus, liens de retour pour un jour passé.
  function suite(e, aujourdhui) {
    const extras = e.extras || [];
    return extras.map((x) => blocTirage(x, "Aussi aujourd'hui · " + fr(x.moment), x.titre)).join("") +
      blocEcrire(e.question) +
      extras.filter((x) => x.question).map((x) => blocEcrire(x.question, "À écrire · retirage")).join("") +
      (aujourdhui ? "" : '<p class="retour"><a href="precedents.html">Les tirages passés</a> · <a href="./">Aujourd\'hui</a></p>');
  }

  /* ---------- Page du jour ---------- */
  function rendreFort(e, aujourdhui) {
    const c = e.carte;
    const fin = e.plage && /[–-]/.test(e.plage) ? " · jusqu'au " + esc(e.plage.split(/[–-]/)[1].trim().replace(/ 20\d\d$/, "")) : "";
    const accroche = e.theme ? e.theme[0].toUpperCase() + e.theme.slice(1) + "." : "";
    const tirage = blocTirage(e, libelleTirage(e), e.titre || (e.reference ? e.moment.replace(/^Retirage : /, "") : ""));
    const corps = ligneDate(e.date, esc(e.moment) + fin);
    if (!c) {
      const genre = /lune|lunaire/i.test(e.moment) ? "Moment lunaire" : "Moment du ciel";
      return `<div class="conteneur">${titrePage(e.moment)}${corps}${blocTexte(genre, accroche, e.texte)}${tirage}${suite(e, aujourdhui)}</div>`;
    }
    const alt = c.nom + (c.type === "majeur" && c.num ? ", arcane " + c.num : "");
    const hero = `<section class="hero"><div class="scene">` +
      `<h1 class="titre-geant" hidden style="--n:${Math.max(c.nom.length, 9)}">${fr(c.nom)}</h1>` +
      carte("carte-hero", "Retourner la carte du jour", dos("temoin", "", "face"),
        `<img src="${esc(c.image)}" alt="${esc(alt)}" width="700" height="1200" loading="eager">`) +
      `</div><p class="indice" aria-hidden="true">Retourne la carte</p></section>`;
    const sur = c.type === "majeur" ? "Arcane " + (c.num || "0") : "Carte témoin · arcane mineur";
    return `${hero}<div class="conteneur">${corps}${blocTexte(sur, accroche, e.texte)}${tirage}${suite(e, aujourdhui)}</div>`;
  }
  const rendreQuotidien = (e, aujourdhui) =>
    `<div class="conteneur">${titrePage("Le ciel est calme aujourd'hui")}${ligneDate(e.date, "Au quotidien")}` +
    blocTirage(e, "À tirer · " + NB[e.positions.length], "", true) + suite(e, aujourdhui) + "</div>";

  function rendreHors(jours, now) {
    const p = jours.find((j) => j.date > now.date);
    const texte = p ? `Le calendrier commence le ${formatDate(p.date, { minuscule: true })}. Prépare ton jeu et ton carnet.` : "Le calendrier de la nouvelle année arrive bientôt.";
    return `<div class="conteneur">${titrePage("Pas de tirage aujourd'hui")}${ligneDate(now.date, "Hors calendrier")}` +
      section(surtitre("Le calendrier"), `<div class="texte-jour"><p>${texte}</p></div><p class="action"><a class="bouton" href="recevoir.html">Recevoir le tirage de demain</a></p>`, "premiere") + "</div>";
  }

  function pageAccueil(jours, now) {
    const main = document.querySelector("main");
    const demande = params.get("date");
    const date = /^\d{4}-\d{2}-\d{2}$/.test(demande || "") && demande <= now.date ? demande : now.date;
    const aujourdhui = date === now.date;
    const e = jours.find((j) => j.date === date);
    main.innerHTML = !e ? rendreHors(jours, now) : e.type === "fort" ? rendreFort(e, aujourdhui) : rendreQuotidien(e, aujourdhui);
    retournerCartes(main);
    if (!e) return;
    document.title = (aujourdhui ? "Aujourd'hui" : formatDate(date, { jour: false })) + " · " + (e.type !== "fort" ? "Tirage du jour" : e.carte ? e.carte.nom : e.moment);
    if (e.carte) document.querySelector('meta[property="og:image"]').content = new URL(e.carte.image, location.href).href;
    if (!aujourdhui && e.type === "fort") document.querySelector('.pied a[href="precedents.html"]').setAttribute("aria-current", "page");
  }

  /* ---------- Le calendrier du ciel ---------- */
  // Vignette : fond uni pendant le chargement, dos constellation seulement si l'image échoue.
  const vignette = (c) => `<span class="vignette">${c && c.image
    ? `<img src="${esc(c.image.replace(/\.jpg$/, "-petit.jpg"))}" alt="${esc(c.nom)}" width="350" height="600" loading="lazy" onerror="this.hidden=true;this.nextElementSibling.hidden=false">${dos(1).replace("<span", "<span hidden")}`
    : dos(1)}</span>`;

  function pageCalendrier(jours, now) {
    const cible = document.getElementById("calendrier");
    const passes = jours.filter((j) => j.type === "fort" && j.date <= now.date).reverse();
    const prochain = jours.find((j) => j.type === "fort" && j.date > now.date);
    cible.innerHTML = section(surtitre(passes.length ? "Prochain rendez-vous" : "Premier rendez-vous"),
      `<div class="prochain"><span class="grande">${prochain ? formatDate(prochain.date, { annee: !passes.length }) : "Bientôt"}</span>` +
      (prochain ? `<span class="petite">${fr(prochain.moment)} · ${dansCombien(ecartJours(now.date, prochain.date))}</span>` : "") + "</div>") +
      (passes.length ? section(surtitre("Les tirages passés"), '<ul class="archives"></ul><nav class="pagination" aria-label="Pagination des tirages passés"></nav>') : "");
    if (!passes.length) return;

    const liste = cible.querySelector(".archives"), nav = cible.querySelector(".pagination");
    const PAR_PAGE = 6, pages = Math.ceil(passes.length / PAR_PAGE);
    const lien = (p, texte) => (p >= 1 && p <= pages ? `<button type="button" data-p="${p}">${texte}</button>` : "<span></span>");
    function afficher(page, defiler) {
      liste.innerHTML = passes.slice((page - 1) * PAR_PAGE, page * PAR_PAGE).map((j) =>
        `<li><a class="archive" href="./?date=${j.date}">${vignette(j.carte)}<span class="infos-arch">` +
        `<span class="surtitre">${formatDate(j.date, { jour: false })} · ${esc(j.moment)}</span>` +
        `<span class="nom-carte${j.carte ? "" : " clair"}">${fr(j.carte ? j.carte.nom : j.titre || j.moment)}</span>` +
        `<span class="sous">${fr(j.titre || "Retirage")}</span></span></a></li>`).join("");
      nav.hidden = pages <= 1;
      nav.innerHTML = lien(page - 1, "← Plus récents") + `<span class="pages">${page} / ${pages}</span>` + lien(page + 1, "Plus anciens →");
      if (defiler) liste.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    nav.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-p]");
      if (b) afficher(+b.dataset.p, true);
    });
    afficher(1, false);
  }

  /* ---------- Recevoir le tirage ---------- */
  function inscription(form) {
    const msg = form.querySelector(".message-form");
    const dire = (texte, ok = false) => { msg.textContent = texte; msg.className = "message-form " + (ok ? "ok" : "erreur"); };
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      dire("", true);
      const email = form.EMAIL.value.trim();
      if (form.email_address_check.value) return; // piège à robots
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { dire("Vérifie ton adresse email."); form.EMAIL.focus(); return; }
      if (!form.accord.checked) { dire("Coche la case pour accepter de recevoir les tirages."); form.accord.focus(); return; }
      if (!CFG.brevoFormAction) { dire("Les inscriptions ouvrent très bientôt. Reviens dans quelques jours."); return; }
      const bouton = form.querySelector("[type=submit]");
      bouton.disabled = true;
      const data = new FormData();
      data.append("EMAIL", email);
      data.append("email_address_check", "");
      data.append("locale", "fr");
      fetch(CFG.brevoFormAction, { method: "POST", mode: "no-cors", body: data })
        .then(() => dire(`C’est noté. Confirme ton adresse dans l’email que tu vas recevoir : ensuite, la carte t’attendra chaque matin à ${CFG.heureEnvoi || 7}h.`, true))
        .catch(() => { bouton.disabled = false; dire("L’inscription n’est pas passée. Réessaie dans un instant."); });
    });
  }

  /* ---------- Démarrage ---------- */
  const page = document.body.dataset.page;
  const form = document.getElementById("form-inscription");
  if (form) inscription(form);
  if (page === "accueil" || page === "precedents") {
    const now = maintenant();
    fetch("data/jours.json", { cache: "no-cache" })
      .then((r) => r.json())
      .then((jours) => (page === "accueil" ? pageAccueil : pageCalendrier)(jours, now))
      .catch(() => document.querySelector("main").insertAdjacentHTML("afterbegin", '<div class="conteneur"><p class="legende">Le tirage n\'a pas pu se charger. Recharge la page.</p></div>'));
  }
})();
