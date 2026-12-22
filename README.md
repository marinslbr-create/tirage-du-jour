# Tirage du jour

Un tirage de Tarot de Marseille pour chaque moment du ciel : une carte, un tirage et une question pour écrire dans son carnet.
Site statique publié par GitHub Pages depuis la branche `main`.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Page du jour (et tirages passés avec `?date=AAAA-MM-JJ`) |
| `precedents.html` | Le calendrier du ciel |
| `concept.html` | Le rituel |
| `recevoir.html` | Inscription à l'email du matin |
| `mentions-legales.html` | Mentions légales |
| `inscription.html` | Ancienne adresse, renvoie vers `recevoir.html` |
| `js/config.js` | Réglages : URL du formulaire Brevo, heure d'envoi |
| `js/app.js` | Rendu des pages à partir du calendrier |
| `css/style.css` | Styles, sur 5 couleurs (`--bg`, `--surface`, `--text`, `--text-muted`, `--line`) |
| `data/jours.json` | Le calendrier : un tirage par jour |
| `images/cartes/` | Les cartes : `<slug>.jpg` (700 × 1200) et `<slug>-petit.jpg` (350 × 600) |
| `fonts/` | Fraunces, Horst Blackletter (avec accents ajoutés), Cormorant Garamond (chiffres) |

## Calendrier (`data/jours.json`)

Chaque jour : `date`, `type` (`fort` pour un moment du ciel, `quotidien` sinon), `positions` (une phrase par carte), `question`.
Un jour `fort` a aussi `moment`, `plage`, `texte`, `theme`, `titre`, `carte` (`nom`, `num`, `type`, `slug`, `image`), et parfois `zones` (tirage en croix), `reference` (retirage) et `extras` (autre tirage le même jour).
Un jour `quotidien` peut avoir `periode` (l'ambiance du mois).

## Tester une date

Ajouter `?simuler=2027-01-10` à l'adresse (ou `?simuler=2027-01-10T06` pour une heure).
