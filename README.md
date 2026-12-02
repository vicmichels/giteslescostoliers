# Site « Gîtes Les Costoliers »

Site statique (HTML, CSS, JavaScript sans framework), en **français** (racine du site) et en **néerlandais** (dossier `nl/`), hébergé sur Netlify, avec un CMS (Decap CMS) qui permet au propriétaire de modifier les tarifs, les règles de séjour et les dates bloquées sans toucher au code.

- Adresse définitive : **https://www.giteslescostoliers.com** (français) et **https://www.giteslescostoliers.com/nl/** (néerlandais). Pour brancher le domaine, voir **§11**.

- Dépôt GitHub : `vicmichels/giteslescostoliers` (branche `main`)
- Hébergement : Netlify, projet **giteslescostoliers** (`giteslescostoliers.netlify.app`), qui redéploie automatiquement à chaque modification du code sur `main`
- Administration : **https://www.giteslescostoliers.com/admin/**
- Comptes, réglages et raisons des choix : voir **§12**

---

## 1. Comment ça marche, en une minute

```
Le propriétaire modifie un prix dans /admin/
        │
        ▼
Decap CMS écrit le fichier data/tarifs.json et fait un commit sur GitHub
        │   (via Netlify Identity + Git Gateway)
        ▼
Netlify NE redéploie PAS (règle « ignore » de netlify.toml : seules les données ont changé)
        │
        ▼
Les pages lisent calendrier / tarifs / regles directement sur GitHub
(raw.githubusercontent.com, cache de 1 à 5 minutes) et affichent le nouveau prix
```

Il n'y a **ni base de données ni serveur** : tout le contenu modifiable est dans le dossier `data/`, et le code dans `js/` se contente de le lire.

---

## 2. Organisation des fichiers

| Fichier / dossier | Rôle |
|---|---|
| `*.html` (racine) | Les pages en français, **produites par `outils/generer_pages.py`** (ne pas les modifier à la main) |
| `nl/*.html` | Les mêmes pages en néerlandais, produites par le même script |
| `index.html` | Page d'accueil |
| `gite-la-provence.html`, `gite-les-alpes.html` | Pages des deux gîtes (même gabarit) |
| `nature.html`, `randonnee.html`, `velo.html`, `pain.html`, `piscine.html`, `activites.html`, `acces.html` | Pages découverte (même gabarit : texte, grande photo, galerie). `pain.html` reprend le dessin des couverts (`icones/restaurant.jpg`) |
| `contact.html` + `js/contact.js` | Page Contact : formulaire libre (Netlify Forms, voir §5 bis) et coordonnées ; le texte à côté est dans `data/contact.json` |
| `reservation.html` | Recherche de disponibilités et demande de réservation par e-mail |
| `conditions-de-location.html` | Conditions de location (texte dans `outils/sources/conditions-fr.html` et `-nl.html` ; caution et ménage repris de `regles.json`) |
| `mentions-legales.html` | Mentions légales et confidentialité (texte dans `outils/sources/mentions-legales-fr.html` et `-nl.html`) |
| `css/style.css` | La seule feuille de style du site |
| `js/main.js` | Langue de la page (`tr("français", "néerlandais")`) et outils communs : liste des 4 formules, conflits, saisons et calcul des prix, dates, galerie et visionneuse photo, menu mobile |
| `js/accueil.js` | Remplit la page d'accueil, dont le carrousel |
| `js/gite-detail.js` | Remplit les 3 pages logement |
| `js/page.js` | Remplit les pages découverte |
| `js/conditions.js` | Remplit la caution et le ménage dans les conditions de location |
| `js/sejour.js` | Calculs communs : disponibilités, règles de séjour (minimum, samedi au samedi), prix, détail (ménage, animal, caution) et calendrier en fenêtre |
| `js/reserver.js` | Encadré « Réserver » des pages logement et envoi de la demande |
| `js/reservation.js` | Page Réservation : les 4 formules et la recherche par dates |
| `data/*.json` | **Le contenu** : tarifs, règles et dates (modifiés par le CMS), textes des pages en français (voir §6) |
| `data/nl/*.json` | Les textes des pages en néerlandais (voir §6 ter) |
| `data/images.json` | **La liste des photos** de chaque page (pas dans le CMS, voir §6 bis) |
| `admin/config.yml` | Ce que le CMS affiche et autorise à modifier |
| `admin/index.html` | Charge le CMS |
| `originaux/photos/` | Photos d'origine, lourdes. **Restent sur ton PC** (ignorées par git) |
| `assets/images/` | Versions web des photos, **produites par le script** (ne pas modifier à la main) |
| `outils/optimiser_images.py` | Script qui prépare les photos pour le web (§6 bis) |
| `outils/generer_pages.py` | **Construit toutes les pages, FR et NL** : en-tête, menu, pied de page, balises Google, plan du site. À relancer après toute modification de structure ou de texte (`python outils/generer_pages.py`) |
| `outils/sources/` | Textes longs fixes (conditions de location, mentions légales), en FR et NL |
| `outils/cms-textes-desactive.yml` | Partie « Textes » du CMS, retirée pour l'instant (voir §5) |
| `404.html`, `nl/404.html`, `sitemap.xml`, `robots.txt` | Pages « introuvable », plan du site pour Google (FR + NL, produit par le script), exclusion de `/admin/` |
| `outils/recuperer_photos_wix.py` | A servi une fois à récupérer les photos Nature et Randonnée de l'ancien site (déjà fait) |
| `favicon.ico`, `favicon.png`, `apple-touch-icon.png` | Icônes d'onglet, produites par le script à partir du logo |
| `documents/` | PDF téléchargeables, **copies exactes des originaux** (conditions de location, dénégation de responsabilité) |
| `netlify.toml` | Réglages Netlify : redirections des anciennes adresses Wix (FR et `/nl/`), en-têtes de sécurité, cache des photos |

Le dossier `.netlify/` est local (Netlify CLI) et ignoré par git.

```
Site_Les_Costoliers/
├── *.html                  les pages du site en français (produites par outils/generer_pages.py)
├── nl/                     les pages en néerlandais (produites par le même script)
├── css/ js/                style et scripts (communs aux deux langues)
├── data/                   contenu : tarifs, règles, dates (CMS) et textes FR ; data/nl/ = textes NL
├── assets/images/          photos prêtes pour le web (produites par le script)
├── documents/              PDF publiés (copies exactes des originaux)
├── admin/                  le CMS
├── outils/                 scripts Python (pages, photos) + textes sources (conditions, mentions légales)
└── originaux/              SUR TON PC SEULEMENT (ignoré par git) : à sauvegarder
    ├── photos/             photos d'origine, un sous-dossier par page
    └── documents/          PDF d'origine, anciennes versions, versions NL
```

---

## 3. Lancer le site sur ton PC

### Une seule fois : installer les outils

1. Installer **Node.js** (version LTS, 20 ou plus) : https://nodejs.org
2. Dans un terminal (PowerShell ou celui de VS Code) :
   ```powershell
   npm install -g netlify-cli
   netlify login
   ```
3. Se placer dans le dossier du projet et le relier au site Netlify (déjà fait si `.netlify/state.json` existe) :
   ```powershell
   cd "C:\Users\miche\Documents\Projets perso\Site_Les_Costoliers"
   netlify link
   ```

### À chaque séance de travail

**Toujours commencer par récupérer les modifications faites en ligne** (le propriétaire a pu changer des prix ou des dates depuis le CMS, ce qui crée des commits sur GitHub) :

```powershell
git pull
```

Puis lancer le site :

```powershell
netlify dev
```

Le site s'ouvre sur **http://localhost:8888**. Les redirections et l'optimisation d'images fonctionnent comme en ligne. La version néerlandaise est sur **http://localhost:8888/nl/**.

Après avoir modifié un texte (`data/`, `data/nl/`, `outils/sources/`) ou la structure des pages, reconstruire les pages :

```powershell
python outils/generer_pages.py
```

> **Pourquoi pas un double-clic sur `index.html` ?** Le navigateur interdit alors aux pages de lire les fichiers `data/*.json` : le site s'affiche vide.
>
> **Sans Netlify CLI**, ceci fonctionne aussi (port 3000, images non optimisées) :
> ```powershell
> npx serve .
> ```

### Utiliser le CMS en local

Pratique pour tester une modification de structure ou remplir du contenu sans passer par le site en ligne. Ouvrir **un second terminal** dans le dossier du projet :

```powershell
npx decap-server
```

Puis aller sur **http://localhost:8888/admin/** et cliquer sur « Se connecter » (aucun mot de passe en local).

Attention : en local, le CMS **modifie directement les fichiers de ton dossier**, sans commit. Pour que ça arrive en ligne, il faut ensuite commiter et pousser (§4). Ce mode n'a aucun effet sur le site en ligne (réglage `local_backend: true` dans `admin/config.yml`).

---

## 4. Mettre en ligne

```powershell
git add .
git commit -m "Ce que j'ai changé"
git push
```

Netlify redéploie automatiquement, sauf si seuls `README.md`, `outils/`, `Claude outputs/` ou `data/calendrier.json`, `data/tarifs.json`, `data/regles.json` ont changé (règle `ignore` de `netlify.toml`). Suivre le déploiement : tableau de bord Netlify → le site → **Deploys**.

Si `git push` est refusé (« rejected… fetch first »), c'est que le propriétaire a modifié quelque chose dans le CMS entre-temps : faire `git pull`, puis `git push`.

---

## 5. Le CMS en ligne (pour le propriétaire)

### Mise en place (une seule fois, dans le tableau de bord Netlify)

1. **Project configuration → Identity** : activer Identity.
2. Dans Identity, **Registration** : choisir **Invite only** (sinon n'importe qui peut créer un compte).
3. **Identity → Services → Git Gateway** : activer.
4. Onglet **Identity** du site → **Invite users** : inviter l'adresse e-mail du propriétaire.
5. Le propriétaire clique sur le lien reçu, arrive sur la page d'accueil du site, choisit son mot de passe, puis est renvoyé vers `/admin/`.

> **À savoir :** Netlify a déclaré **Git Gateway déprécié**. Il fonctionne toujours pour les sites qui l'utilisent, mais ne reçoit plus de corrections (seulement les failles de sécurité graves). Netlify Identity, lui, est maintenu. Voir §9 pour les solutions de remplacement si un jour ça casse.

### Ce que le propriétaire peut modifier

> Le CMS est **en néerlandais** pour Maarten (`locale: "nl"` et libellés NL dans `admin/config.yml`) : « Reserveringen en prijzen » → « Data blokkeren », « Prijzen en seizoenen », « Regels en kosten ». Le tableau ci-dessous garde les noms français des sections. Guide pour Maarten : *Handleiding beheerpagina* (PDF).

| Menu du CMS | Fichier | Contenu |
|---|---|---|
| Réservations et tarifs → Prix et saisons | `data/tarifs.json` | Prix hors saison, et saisons avec leurs prix et leurs règles (séjour minimum, samedi au samedi, retour chaque année) |
| Réservations et tarifs → Règles et frais | `data/regles.json` | Séjour minimum le reste de l'année, caution, ménage, supplément animal (vide = sur demande) |
| (hors CMS) | `data/site.json` | Moyens de paiement affichés en pied de page (`true` / `false`), à modifier dans le fichier |
| Réservations et tarifs → Bloquer des dates | `data/calendrier.json` | Périodes louées, avec une raison facultative (Airbnb, travaux… : pas de nom de client, le fichier est lisible par le site) |

Il ne peut **pas** modifier les textes des pages (accueil, logements, découverte, contact…), ni ajouter de page, de logement ou de champ, **ni changer les photos** : les textes se modifient pour l'instant directement dans les fichiers `data/*.json` et `data/nl/*.json` (§6 ter). La partie « Textes » du CMS est gardée de côté dans `outils/cms-textes-desactive.yml` pour pouvoir la remettre plus tard. C'est voulu, pour éviter les erreurs (voir §6 bis).

### Mode d'emploi express

- **Enregistrer une modification** : **Publier → Publier maintenant**. Le site est à jour environ une minute plus tard, dans les deux langues.
- **Changer un prix** : *Prix et saisons*. Le « prix hors saison » s'applique toute l'année, sauf pendant les saisons. Chaque formule a trois prix : **nuit en semaine** (nuits du dimanche au jeudi), **nuit de week-end** (nuits du vendredi au samedi et du samedi au dimanche, comme sur Wix) et **semaine complète** (forfait qui remplace 7 nuits passées dans la même saison).
- **Ajouter une saison** : *Prix et saisons → Ajouter saisons* : un nom, la **première nuit**, la **dernière nuit (incluse)**, puis les prix (formule vide = prix hors saison ; week-end vide = prix de la nuit en semaine ; semaine vide = 7 nuits comptées une par une). Une case et une liste règlent le calendrier du site pendant la saison :
  - **Revient chaque année aux mêmes dates** (cochée par défaut) : la saison sert tous les ans, rien à refaire l'année suivante. À décocher pour une fête qui change de date (Pâques, Ascension, Pentecôte) : la saison reste dans la liste avec ses prix, il suffit d'en changer les deux dates chaque année.
  - **Règle de séjour** (liste) : « 2 nuits minimum », « 3 nuits minimum » ou « 7 nuits minimum, du samedi au samedi ». Avec le samedi, une arrivée ou un départ qui tombe pendant la saison doit être un samedi, et un séjour qui touche la saison fait 7 nuits minimum. On peut donc arriver un mardi de juin et repartir le 2e samedi de juillet.
- Déjà en place : *Vacances de Noël* (18 déc. – 2 janv., 3 nuits minimum) et *Été* (3 juil. – 27 août, du samedi au samedi), toutes deux « chaque année », avec les prix de semaine relevés dans Wix. Le prix hors saison reprend celui de l'automne-hiver de Wix. Le reste (Pâques, mai, juin, septembre…) est à ajouter selon les tarifs voulus.
- **Bloquer des dates** : *Bloquer des dates → Ajouter*, choisir la formule louée, le jour d'arrivée et le jour de départ. Le jour de départ reste réservable comme jour d'arrivée pour le client suivant.
- **Bloquer seulement ce qui est loué** : le site ferme tout seul les formules incompatibles (tableau §7).

---

## 5 bis. Les demandes de réservation et la page Contact (Netlify Forms)

Sur chaque page de logement, l'encadré « Réserver » calcule le prix, puis « Demander à réserver » ouvre une fenêtre de coordonnées. À l'envoi, la demande part vers **Netlify Forms**, qui l'enregistre et l'envoie par e-mail. C'est inclus dans Netlify ; le nombre de demandes compris dans l'offre se vérifie dans Netlify → Forms → Usage.

### À faire une seule fois dans Netlify

1. **Forms → Enable form detection** (activer la détection des formulaires).
2. Redéployer le site (un `git push` suffit). Les formulaires `demande-reservation` et `contact` apparaissent dans **Forms**.
3. **Forms → Submission notifications → Add notification → Email notification** : adresse `giteslescostoliers@proton.me`, formulaire « Any form », objet laissé vide. Depuis novembre 2026, une adresse qui n'est pas celle du compte Netlify doit **confirmer** : Netlify lui envoie un e-mail avec un bouton « Confirm » ; rien n'arrive avant ce clic.
4. Faire une demande de test depuis le site en ligne et vérifier qu'elle arrive (regarder aussi les indésirables la première fois).

L'objet de l'e-mail est rempli par le site : « Demande de réservation · formule · dates · nom » ou « Message du site · sujet · nom » (avec [NL] si le client était sur la version néerlandaise). Répondre à l'e-mail répond directement au client.

### Présentation de l'e-mail

L'e-mail de Netlify est une simple liste des champs du formulaire : sa présentation ne peut pas être changée. Pour un e-mail mis en page, il faudrait passer par un service d'envoi (Resend, par exemple) avec une petite fonction Netlify : écarté pour l'instant car il demande un compte de plus et des réglages DNS.

Toutes les demandes restent aussi consultables dans Netlify → Forms. Les demandes jugées indésirables par le filtre anti-spam de Netlify sont dans l'onglet « Spam ».

### Ce que contient l'e-mail

`subject` (objet de l'e-mail), `logement`, `arrivee`, `depart`, `nuits`, `personnes`, `animal`, `detail-prix` (nuits, ménage, animal, caution), `total-estime`, `prenom`, `nom`, `email`, `telephone`, `pays`, `message`, `conditions`, et `langue` (`fr` ou `nl` : la langue dans laquelle le client a fait sa demande).

Formulaire `contact` (page `contact.html`, et `nl/contact.html`) : `subject`, `prenom`, `nom`, `email`, `telephone`, `pays`, `sujet`, `message`, `langue`. Dans les deux formulaires, prénom, nom, e-mail et téléphone sont obligatoires (marqués d'un astérisque), ce qui limite le spam.

### Bon à savoir

- En local (`netlify dev` ou `npx serve`), l'envoi ne fonctionne pas : la fenêtre propose alors d'envoyer la demande par e-mail. C'est aussi ce qui se passe en ligne si Netlify est injoignable.
- Le formulaire est écrit dans le HTML des deux pages de logement, en français et en néerlandais, par `outils/generer_pages.py` (balise `<form name="demande-reservation" data-netlify="true">`) : ne pas renommer ses champs sans refaire le réglage ci-dessus.
- La page Réservation n'envoie rien elle-même : ses boutons « Réserver » ouvrent la page du logement avec la formule, les dates et le nombre de personnes préremplis (`?formule=provence_8&arrivee=2027-07-10&depart=2027-07-17&personnes=6`).

---

## 6. Le contenu (`data/`)

Les noms des champs (`prix_defaut`, `provence_8`, `chaque_annee`, `lits_doubles`…) sont lus par le JavaScript : **ne jamais les renommer** dans `admin/config.yml` sans modifier le code en même temps.

Exemple, `data/tarifs.json` :

```json
{
  "prix_defaut": {
    "provence_3": { "nuit": 112, "weekend": 135, "semaine": 700 },
    "provence_8": { "nuit": 120, "weekend": 150, "semaine": 770 },
    "alpes_2":    { "nuit": 112, "weekend": 130, "semaine": 690 },
    "alpes_5":    { "nuit": 112, "weekend": 145, "semaine": 720 }
  },
  "saisons": [
    { "nom": "Vacances de Noël", "chaque_annee": true, "debut": "2026-12-18", "fin": "2027-01-02",
      "regle": "3",
      "prix": { "provence_3": { "nuit": 130, "weekend": 160, "semaine": 895 }, "…": "…" } },
    { "nom": "Été", "chaque_annee": true, "debut": "2027-07-03", "fin": "2027-08-27",
      "regle": "samedi",
      "prix": { "provence_3": { "nuit": 232, "weekend": 232, "semaine": 1625 }, "…": "…" } }
  ]
}
```

`regle` : `"2"`, `"3"` (nuits minimum) ou `"samedi"` (7 nuits minimum, du samedi au samedi). Un ancien format (prix en simple nombre, `min_nuits`, `samedi: true`) reste compris par le site.

Les dates sont toujours au format `AAAA-MM-JJ`. Avec `"chaque_annee": true`, l'année est ignorée : seuls le jour et le mois comptent (une saison peut passer d'une année à l'autre, comme Noël).

---

## 6 bis. Les photos

Les photos ne passent pas par le CMS (choix volontaire pour l'instant). Elles sont gérées en trois temps :

```
originaux/photos/la-provence/La Provence terrasse.JPG     (2,6 Mo, sur ton PC uniquement)
        │  python outils/optimiser_images.py
        ▼
assets/images/la-provence/la-provence-terrasse.jpg          (650 Ko, sur le site)
        │  référencée dans data/images.json
        ▼
affichée sur la page, puis redimensionnée à la volée par le CDN Netlify
```

### Ajouter ou remplacer une photo

1. Déposer l'original dans le bon sous-dossier de `originaux/photos/` (en créer un au besoin). Taille et nom indifférents.
2. Lancer :
   ```powershell
   pip install Pillow          # une seule fois
   python outils/optimiser_images.py
   ```
   Le script réduit à 2000 px, compresse (qualité 82, invisible à l'œil), redresse les photos de téléphone, retire les métadonnées (dont la position GPS) et nettoie les noms de fichiers. Il ne refait que les images nouvelles ou modifiées (`--force` pour tout refaire). À la fin, il signale les versions web qui n'ont plus d'original.
3. Dans `data/images.json`, ajouter la photo à la page voulue, avec un texte qui la décrit (lu par les personnes malvoyantes et par Google) :
   ```json
   "provence": {
     "principale": { "src": "/assets/images/la-provence/la-provence-terrasse-sud.jpg", "alt": "Le gîte La Provence et sa terrasse sud" },
     "galerie": [
       { "src": "/assets/images/la-provence/la-provence-terrasse.jpg", "alt": "La terrasse, face à la vallée" }
     ]
   }
   ```
   `principale` est la grande photo en haut de page (`null` = aucune). Sur l'accueil, `carrousel` est la liste des photos qui défilent en haut de page (toutes les 6 secondes, dans l'ordre de la liste). `galerie` est la liste des vignettes ; un clic ouvre la visionneuse plein écran. L'ordre de la liste est l'ordre d'affichage. Une photo dont le fichier manque est simplement masquée.
4. Commiter et pousser (§4).

Les dossiers spéciaux : `icones/` (les dessins de l'accueil, recadrés automatiquement en carrés de 600 px) et `logos/` (copiés tels quels ; `logo-symbole.png` sert aussi à créer les icônes d'onglet).

**Icône Facebook** : le pied de page affiche `assets/images/logos/facebook.png` si ce fichier existe (sinon, juste le texte « Suivez-nous sur Facebook »). Télécharger l'icône officielle sur le site de ressources de marque de Meta, la déposer dans `originaux/photos/logos/facebook.png` et lancer le script.

**PDF** : les fichiers de `documents/` sont des copies exactes des originaux (gardés dans `originaux/documents/`). Pour publier une nouvelle version, remplacer le fichier en gardant le même nom.

**Plus tard**, pour que le propriétaire puisse changer les photos, il suffira d'ajouter `data/images.json` au CMS : tout est déjà centralisé dans ce fichier.

---

## 6 ter. La version néerlandaise

Les pages néerlandaises sont dans `nl/` et utilisent **les mêmes scripts, la même feuille de style, les mêmes photos et les mêmes données de réservation** que les pages françaises. Seuls les textes changent.

| Quoi | Où |
|---|---|
| Menu, boutons, titres de rubriques, pied de page | `outils/generer_pages.py`, sous la forme `t("français", "néerlandais")` |
| Messages affichés par les scripts (calendrier, prix, erreurs…) | `js/*.js`, sous la forme `tr("français", "néerlandais")` |
| Textes des pages (accueil, logements, découverte, contact) | `data/nl/<page>.json` : seulement les textes ; les capacités, surfaces et équipements viennent de `data/<page>.json` |
| Descriptions des photos | `data/images.json`, champ `alt_nl` à côté de `alt` |
| Conditions de location, mentions légales | `outils/sources/*-nl.html` |
| Prix, saisons, dates bloquées, règles | **communs** aux deux langues (CMS) : rien à faire |

Les PDF (conditions, dénégation) n'existent qu'en français : les liens néerlandais le précisent (« pdf in het Frans »).

Après une modification d'un texte dans `data/nl/` ou `outils/sources/`, relancer `python outils/generer_pages.py` pour que le HTML (celui que lit Google) soit à jour.

Les deux formulaires (réservation, contact) sont les mêmes dans les deux langues pour Netlify : un champ caché `langue` (`fr` ou `nl`) indique dans l'e-mail reçu dans quelle langue répondre.

---

## 7. Règles du moteur de réservation

Les 4 formules sont définies dans `js/main.js` (constante `OPTIONS`).

| Option | Identifiant | Capacité | Indisponible si l'une de ces options est louée |
|---|---|---|---|
| Les Alpes 2 pers. | `alpes_2` | 2 | alpes_2, alpes_5 |
| Les Alpes 5 pers. | `alpes_5` | 5 | alpes_2, alpes_5 |
| La Provence 3 pers. | `provence_3` | 3 | provence_3, provence_8 |
| La Provence 8 pers. | `provence_8` | 8 | provence_3, provence_8 |

« Tout le domaine » (`total`) bloque les quatre. La chambre d'hôtes a été retirée du site en décembre 2026 (les anciennes adresses mènent à l'accueil).

Calcul :
- Le prix est calculé **nuit par nuit** (une nuit = la date d'arrivée de cette nuit ; vendredi et samedi = prix week-end), avec le prix de la saison si la nuit en fait partie, sinon le prix hors saison. Chaque bloc de 7 nuits consécutives dans la même grille de prix prend le forfait « semaine » s'il est renseigné ; les nuits restantes sont comptées une par une. Un séjour à cheval sur deux saisons : chaque nuit au prix de sa propre saison (le forfait semaine ne s'applique que sur 7 nuits de la même saison). Si plusieurs saisons couvrent une nuit : une saison d'une seule année l'emporte sur une saison « chaque année » ; à égalité, la plus bas dans la liste.
- S'il manque un prix, le site affiche « Tarif sur demande » au lieu d'inventer un montant.
- Séjour minimum : le plus exigeant parmi les nuits du séjour (`regle` de la saison, sinon `min_nuits` de `regles.json`).
- Saison « samedi » : si la nuit d'arrivée tombe dans la saison, l'arrivée doit être un samedi ; si la dernière nuit tombe dans la saison, le départ doit être un samedi ; et toute nuit de la saison impose 7 nuits minimum. Le calendrier ne laisse cliquer que les dates qui permettent un séjour valable (testées jusqu'à 4 semaines), explique au clic pourquoi un jour est grisé ; la recherche de la page Réservation affiche le motif d'un refus.
- Ménage ajouté à chaque séjour ; animal : montant fixe s'il est renseigné, sinon « prix sur demande » (non compté dans le total).
- La capacité affichée et utilisée est celle de `data/provence.json` et `alpes.json` (champ `capacite`).
- La demande est envoyée par Netlify Forms (§5 bis). Rien n'est réservé automatiquement : le propriétaire confirme par e-mail, puis bloque les dates dans le CMS.

---

## 8. Modifications courantes (développeur)

**Ajouter un équipement** (ex. « Climatisation »)
1. `js/main.js`, constante `EQUIPEMENTS` : ajouter `["clim", "Climatisation"]`.
2. Dans `data/provence.json` ou `alpes.json`, bloc `equipements` : ajouter `"clim": true` pour les logements concernés.
3. (Si la partie Textes du CMS est remise un jour : ajouter aussi la case dans le bloc `&equipements` de `outils/cms-textes-desactive.yml`.)

**Modifier le menu, l'en-tête, le pied de page ou la structure d'une page** : dans `outils/generer_pages.py` (chaque texte y est écrit `t("français", "néerlandais")`), puis `python outils/generer_pages.py`. Le script réécrit toutes les pages FR et NL et le plan du site.

**Ajouter une page** : ajouter sa fonction (ou son entrée dans `DESCRIPTIONS` pour une page découverte) et son nom dans `PAGES` dans `outils/generer_pages.py`, son lien dans le menu ou le pied de page, puis relancer le script.

**Ajouter un champ texte à une page** : l'ajouter dans le JSON correspondant (et dans `data/nl/`), puis l'afficher dans le script de la page (`accueil.js` ou `gite-detail.js`).

**Changer les couleurs ou les polices** : variables en haut de `css/style.css`.

**Ajouter une redirection depuis une ancienne adresse Wix** : bloc `[[redirects]]` dans `netlify.toml`.

---

## 9. Dépannage

| Problème | Cause probable / solution |
|---|---|
| Le site local est vide | Ouvert en double-clic : utiliser `netlify dev` (§3). |
| Une photo n'apparaît pas | Vérifier le chemin dans `data/images.json` (minuscules, tirets, `.jpg`) et que le script a bien été lancé. |
| `python` introuvable sous Windows | Essayer `py` à la place de `python`, ou installer Python depuis https://www.python.org (cocher « Add to PATH »). |
| Les prix affichent « Tarif sur demande » | Prix vide dans `tarifs.json`, ou fichier JSON invalide (virgule en trop) : vérifier dans la console du navigateur (F12). |
| `/admin/` reste sur « Se connecter » en ligne | Identity ou Git Gateway pas activé, ou le propriétaire n'a pas accepté l'invitation (§5). |
| Une modification du CMS n'apparaît pas en ligne | Attendre la fin du déploiement (onglet Deploys). Si le déploiement est marqué « en attente d'approbation », Netlify le considère venant d'un CMS « non vérifié » : l'approuver depuis le tableau de bord. |
| `git push` refusé | `git pull` d'abord (§4). |
| `npx decap-server` : port déjà utilisé | Un autre decap-server tourne déjà : fermer l'autre terminal. |
| Git Gateway ne fonctionne plus | Voir §9 bis. |

## 9 bis. Si l'éditeur en ligne (`/admin`) ne marche plus

### Comment ça marche, et ce qui peut casser

Quand le propriétaire clique sur « Publiceer nu », trois maillons s'enchaînent :

1. **Netlify Identity** vérifie son e-mail et son mot de passe et lui donne un jeton de connexion.
2. **Git Gateway** (service de Netlify) reçoit le fichier modifié et l'enregistre (commit) dans le dépôt GitHub, avec un jeton d'accès GitHub que Netlify a reçu quand on a activé Git Gateway.
3. **Netlify** voit le nouveau commit et remet le site à jour (1 à 2 minutes).

Le site public (pages, calendrier, prix, formulaires) ne passe par aucun de ces maillons : s'ils tombent, **le site reste en ligne et rien n'est perdu** (les données sont dans le dépôt GitHub). Seule la modification via `/admin` s'arrête.

| Ce qu'on voit | Maillon en cause | Cause probable | Solution |
|---|---|---|---|
| Impossible de se connecter, la fenêtre « Log in » renvoie une erreur | Identity | Mot de passe, invitation expirée, ou Identity désactivé / arrêté par Netlify | « Forgot password? » ; renvoyer une invitation (Netlify → Identity) ; sinon plan B ci-dessous |
| Connexion OK, mais message rouge en ouvrant une section ou en publiant (« Failed to load entry », « Failed to persist entry », « API_ERROR ») | Git Gateway | Jeton GitHub révoqué ou expiré (accès de Netlify retiré dans GitHub → Settings → Applications, dépôt renommé ou déplacé), ou Git Gateway arrêté par Netlify | Netlify → Identity → Services → Git Gateway → **Edit settings** → générer un nouveau jeton. Si Git Gateway n'existe plus : plan B |
| Publication OK (« Wijzigingen opgeslagen ») mais rien ne change en ligne | Déploiement | Déploiement en échec ou en attente | Netlify → Deploys : lire l'erreur, relancer ou approuver |

On le sait donc tout de suite : l'erreur s'affiche au moment où le propriétaire publie.

### Plan B immédiat (aucun service externe)

- **CMS en local** (§3 « Utiliser le CMS en local ») : `npx decap-server` dans le dossier du site, puis `netlify dev` et ouvrir `/admin`. Même écran, mêmes champs ; les modifications sont écrites dans les fichiers du PC, puis `git add`, `git commit`, `git push`.
- **Directement sur github.com** : ouvrir `data/calendrier.json` (dates bloquées) ou `data/tarifs.json` (prix), crayon « Edit », modifier, « Commit changes ». Attention aux virgules et guillemets : un JSON invalide casse le calendrier (vérifier ensuite le site).

### Plan C : redonner l'éditeur au propriétaire

- **DecapBridge** (decapbridge.com) : service d'authentification fait pour Decap CMS ; connexion par e-mail et mot de passe comme aujourd'hui. Créer un compte (développeur), déclarer le site et le dépôt, puis remplacer le bloc `backend:` de `admin/config.yml` par celui que DecapBridge fournit, et inviter le propriétaire. Aucune donnée à migrer.
- **[Sveltia CMS](https://github.com/sveltia/sveltia-cms)** : compatible avec `config.yml`, mais le propriétaire doit avoir un compte GitHub avec accès au dépôt.

---

## 10. État d'avancement (29 novembre 2026)

### Fait
- Pages : accueil, La Provence, Les Alpes, Réservation, Nature, Randonner, Vélo-VTT, Pain maison, Piscine, Autour des gîtes (activités, marchés, Sisteron), Accès (itinéraire, temps de trajet), Conditions de location, Contact, Mentions légales ; chacune en français et en néerlandais.
- Pages logement pensées pour le client : mosaïque de 5 photos en haut (toutes visibles dans la visionneuse), points clés sous le titre, formules en cartes, barre de prix fixe sur mobile.
- Contenu repris de l'ancien site : activités (avec 5 photos de Sisteron), accès (avec une carte OpenStreetMap de la région, repère sur les gîtes), deux témoignages de clients, service de pain. Non repris : la page Covid-19 (obsolète).
- Accueil : section « Les petits plus » (pain maison, piscine), texte dans `data/accueil.json`.
- Réservation : les 4 formules sont affichées dès l'arrivée (photo, capacité, surface, prix « à partir de »), la recherche par dates affiche ensuite ce qui est libre et le prix exact.
- Réservation directe sur les pages des logements : formule (partie / maison entière), dates, personnes, animal ; détail du prix en direct ; demande envoyée automatiquement par Netlify Forms. La page Réservation renvoie vers ces pages, préremplies.
- Demande de réservation : le téléphone doit compter 9 à 15 chiffres (espaces, +, points, tirets et parenthèses acceptés) et l'e-mail doit être complet (ex. prenom.nom@exemple.fr).
- Calendrier de réservation : grise les nuits déjà louées ; 1er clic = une date (en vert), 2e clic = l'autre date, dans n'importe quel ordre (la plus tôt devient l'arrivée) ; un 3e clic efface tout et recommence. Le prix s'affiche en direct.
- **Version néerlandaise complète** (`/nl/`) : toutes les pages, le calendrier, les prix, les formulaires, les messages d'erreur, les descriptions des photos et les conditions de location (traduction, la version française restant celle qui fait foi). Les boutons FR / NL du bandeau passent d'une langue à l'autre sur la même page.
- Prêt pour la mise en ligne : adresses canoniques et balises de langue (hreflang) pour Google, plan du site FR + NL, aperçus de partage (Open Graph), en-têtes de sécurité, cache des photos, redirections des anciennes adresses Wix (y compris les adresses néerlandaises `/nl/...`), page 404 dans chaque langue, mentions légales et confidentialité.
- Vocabulaire : « hôte » désigne uniquement Maarten (celui qui reçoit) ; les personnes qui séjournent sont des « clients » ou des « vacanciers ». Style du site actuel : logo rond dans le bandeau, les quatre dessins de l'accueil, vert sauge, titres Enriqueta.
- Accueil : carrousel de 6 photos (4 secondes par photo, bouton pause), puis les quatre dessins.
- Photos : 43 photos préparées pour le web, dont celles des pages Nature et Randonnée récupérées de l'ancien site ; galeries avec visionneuse plein écran ; favicon à partir du logo.
- Conditions de location : page web (version de décembre 2020 mise en forme, sans les coordonnées bancaires) **et** le PDF original téléchargeable, non modifié. Dénégation de responsabilité en bas de la page et en PDF original.
- Bandeau du haut comme l'ancien site : logo et nom, choix FR / NL, bouton « Réservez maintenant ».
- Pied de page : contact, itinéraire, liens, conditions, moyens de paiement (réglables dans `data/site.json`).
- CMS réduit à « Réservations et tarifs » (tarifs, saisons, règles et frais, dates bloquées) ; textes et photos volontairement hors CMS. Testé en local.
- Moteur de réservation : capacité, conflits entre logements, saisons qui reviennent chaque année, séjour minimum par saison (3 nuits à Noël), séjours du samedi au samedi l'été, dates fiables quel que soit le fuseau horaire, demande par e-mail.
- Redirections des anciennes adresses Wix (logements, réservation, nature, randonnée, vélo, pain, piscine, accès, activités), en français et pour les adresses `/nl/...` de l'ancien site.

### Contenu à valider avec le propriétaire
- [ ] **Prix** : le prix hors saison et les saisons Noël et Été reprennent les prix Wix (nuit, week-end, semaine ; décembre 2026). Ajouter les autres saisons voulues (Pâques, mai, juin, septembre…) dans le CMS.
- [ ] **Caution** : 300 € sur le site (fiche Gîtes de France), mais **150 €** dans les conditions de 2020. Choisir, puis corriger dans le CMS (Règles et frais) : la page des conditions suit automatiquement.
- [ ] Horaires repris des conditions de 2020 : arrivée 16 h-18 h, départ 8 h-10 h (la version 2019 disait départ 9 h-12 h).
- [ ] Faire relire la page des conditions : seules les coquilles ont été corrigées, le sens est inchangé. L'ancien PDF avec l'IBAN a été supprimé (et retiré de l'historique Git) ; les annexes actuelles ne contiennent pas de coordonnées bancaires.
- [ ] **Moyens de paiement** : virement, Chèques-Vacances et cartes Visa / Mastercard affichés (repris de l'ancien site), alors que les conditions ne parlent que de virement. Mettre à `false` dans `data/site.json` ce qui n'est pas accepté.
- [ ] Icône Facebook officielle à ajouter (§6 bis).
- [ ] Page « Autour des gîtes » : vérifier les jours de marché et les lieux (repris de l'ancien site, datant de 2019-2021).
- [ ] Une vraie photo de champ de lavande pour le carrousel (il n'y en a qu'un petit bout dans un montage).
- [ ] Photos pour la page Vélo (celles de l'ancien site sont des photos de banque d'images Wix, non réutilisables).
- [ ] Textes des pages Nature et Randonner (rédigés à partir de l'ancien site, à compléter : itinéraires, distances, cartes…).
- [ ] **Restaurant (Bistro Resto Le Bélion) pas encore sur le site** : son dessin (les couverts) sert pour l'instant à la page **Pain maison** (`pain.html`, texte dans `data/pain.json`). Le texte du restaurant est gardé dans `data/restaurant.json`. Pour l'ajouter plus tard : élargir le texte de `data/pain.json` ou créer une page `restaurant.html` sur le modèle de `velo.html`.
- [ ] **Texte de la page Pain maison** à faire relire par Maarten (jours de livraison, prix éventuel, comment commander).

### Néerlandais et mentions légales
- [ ] **Faire relire la version néerlandaise par Maarten**, surtout les conditions de location (`outils/sources/conditions-nl.html`) et les textes des logements (`data/nl/`).
- [ ] **Mentions légales** (`outils/sources/mentions-legales-fr.html` et `-nl.html`) : ajouter le **numéro SIRET** si l'activité en a un, et vérifier la durée de conservation des données (3 ans indiqués).

### Technique
- [x] Netlify Forms et la notification e-mail activés et testés (2 déc. 2026).
- [ ] Prévoir le remplacement de Git Gateway (§9).

### Mise en ligne définitive
- [x] Domaine branché le 2 déc. 2026 (§11 et §12). Reste : Search Console, liens des annonces, résiliation du Premium Wix (§11, étapes 5 et 6).

---

## 11. Brancher le domaine giteslescostoliers.com (mise en ligne définitive)

Le domaine affiche aujourd'hui l'ancien site Wix. Le principe : **on garde le domaine là où il est enregistré (a priori chez Wix) et on change seulement deux enregistrements DNS** pour qu'il pointe vers Netlify. Les e-mails (`info@giteslescostoliers.com`) ne sont pas touchés tant qu'on ne modifie pas les enregistrements MX.

> ⚠️ **Ne pas changer les serveurs de noms (« nameservers ») et ne pas activer « Netlify DNS »** : cela ferait passer toute la gestion du domaine chez Netlify et couperait les e-mails tant que leurs enregistrements MX n'y sont pas recopiés. Les deux enregistrements ci-dessous suffisent.

### Avant de commencer (le site Netlify doit être prêt)
1. Le site est en ligne sur son adresse provisoire `https://<nom-du-site>.netlify.app` et tout a été vérifié dessus (FR et `/nl/`).
2. Netlify Forms est activé, avec les deux notifications e-mail (`demande-reservation` et `contact`) : §5 bis.
3. Netlify Identity et Git Gateway sont activés et Maarten a accepté son invitation : §5.
4. Noter l'adresse exacte `<nom-du-site>.netlify.app` (Netlify → le site → **Site configuration → General**).

### Étape 1 : ajouter le domaine dans Netlify
1. Netlify → le site → **Domain management → Add a domain**.
2. Saisir `www.giteslescostoliers.com` et valider. Netlify ajoute aussi `giteslescostoliers.com` (sans www), qui redirigera vers `www`.
3. Netlify affiche « **Awaiting External DNS** » et indique les enregistrements à créer : ce sont normalement ceux de l'étape 2. **Si Netlify affiche d'autres valeurs, ce sont elles qui comptent.**
4. Vérifier que `www.giteslescostoliers.com` est bien le **domaine principal** (« Primary domain »). C'est l'adresse utilisée par tout le site (balises Google, plan du site).

### Étape 2 : modifier les DNS chez Wix
Wix → **Domaines** → à côté de `giteslescostoliers.com`, menu « … » → **Gérer les enregistrements DNS** :

| Section | Nom d'hôte | Valeur à mettre | À faire |
|---|---|---|---|
| A (Hôte) | `giteslescostoliers.com` (ou `@`, ou vide) | `75.2.60.5` | Remplacer la ou les valeurs Wix existantes (supprimer les autres enregistrements A de la racine) |
| CNAME (Alias) | `www` | `<nom-du-site>.netlify.app` | Remplacer la valeur Wix (souvent `www…wixdns.net`) |
| MX, TXT, autres CNAME | | | **Ne rien toucher** (e-mails, vérifications Google, etc.) |

Enregistrer. Si Wix refuse de modifier ces enregistrements, c'est en général que le domaine est encore « connecté » au site Wix : dans Wix, déconnecter le domaine du site (sans le supprimer du compte), puis recommencer.

### Étape 3 : attendre, puis activer HTTPS
- La propagation prend de quelques minutes à 48 heures.
- Netlify → **Domain management** : quand les deux domaines n'affichent plus d'avertissement, aller dans **HTTPS** et cliquer sur **Verify DNS configuration** puis, si besoin, **Provision certificate**. Le certificat (Let's Encrypt) est gratuit et renouvelé automatiquement ; Netlify redirige ensuite tout le trafic vers `https://`.

### Étape 4 : vérifications sur le vrai domaine
- [ ] `https://www.giteslescostoliers.com` et `https://giteslescostoliers.com` (qui doit renvoyer vers `www`) affichent le nouveau site, avec le cadenas.
- [ ] `https://www.giteslescostoliers.com/nl/` affiche la version néerlandaise ; les boutons FR / NL fonctionnent.
- [ ] Anciennes adresses Wix : `/ligging`, `/wandelen`, `/reservatie-gites`… mènent aux nouvelles pages ; une adresse inventée affiche la page 404.
- [ ] Une demande de réservation **et** un message de contact de test arrivent bien sur `giteslescostoliers@proton.me`.
- [ ] Un e-mail envoyé à `info@giteslescostoliers.com` depuis une autre adresse arrive toujours (preuve que les MX n'ont pas bougé).
- [ ] `https://www.giteslescostoliers.com/admin/` : Maarten peut se connecter et modifier un prix, et le changement apparaît sur le site environ une minute plus tard. (Si la connexion échoue : Netlify → **Identity**, vérifier que l'invitation a bien été acceptée.)

### Étape 5 : se faire connaître de Google et mettre à jour les liens
1. **Google Search Console** (https://search.google.com/search-console) : ajouter la propriété `giteslescostoliers.com` (type « Domaine » : Google donne un enregistrement **TXT** à ajouter chez Wix, à côté des autres), puis **Sitemaps** → envoyer `https://www.giteslescostoliers.com/sitemap.xml`.
2. Fiche **Google (Google Business Profile)**, Gîtes de France, Facebook et autres annonces : vérifier que le lien du site est bien `https://www.giteslescostoliers.com`.

### Étape 6 : l'abonnement Wix (seulement après les vérifications)
- L'**enregistrement du domaine** chez Wix est un abonnement à part : il doit **rester actif et se renouveler**, sinon le domaine et les e-mails s'arrêtent. Vérifier la date d'expiration et le renouvellement automatique (Wix → Domaines).
- Si les e-mails `info@` passent par une offre achetée chez Wix (Google Workspace, par exemple), elle doit aussi rester active.
- L'**abonnement Premium du site Wix** peut ensuite être résilié : le site Wix ne sert plus. Attendre quelques jours de bon fonctionnement avant de le faire.
- Plus tard, si on le souhaite, le domaine peut être transféré chez un autre registraire (OVH, Gandi…) : ce n'est pas nécessaire et cela demande de recréer les enregistrements e-mail ; à faire avec prudence.

---

## 12. Ce qui est en place (2 décembre 2026)

### Comptes
- **Netlify** : équipe « Sites made by Vic », **ancien plan gratuit** (« free-is-free ») : pas de système de crédits ; 100 Go de bande passante, 300 minutes de build, 100 envois de formulaire par mois. Projet **giteslescostoliers** (créé en novembre 2024, ex-« appnotiftest »). L'e-mail du compte a été passé à `giteslescostoliers@proton.me` pour qu'il revienne au propriétaire.
- **Pourquoi ce vieux projet** : depuis le 19 août 2026, tout nouveau projet du plan gratuit affiche un badge « Powered by Netlify » en bas à droite, impossible à retirer sans plan payant. Un projet créé avant cette date ne l'a pas. **Ne pas supprimer ni recréer ce projet** : un nouveau aurait le badge (et le système de crédits).
- **GitHub** : dépôt `vicmichels/giteslescostoliers`, **public** (nécessaire pour que le site lise ses données sur raw.githubusercontent.com). Historique repris à zéro le 2 déc. 2026 (sauvegarde de l'ancien : `originaux/historique-git-avant-nettoyage-2026-12-02.bundle`, non versionnée).
- Ne jamais mettre dans le dépôt : coordonnées bancaires, mots de passe, l'Excel des prix, ni une adresse e-mail privée. Les commits locaux utilisent `vicmichels@users.noreply.github.com`. **Attention : une publication depuis le CMS est signée avec l'e-mail du compte CMS** ; n'utiliser le CMS qu'avec le compte proton.

### Réglages Netlify (projet giteslescostoliers)
- Dépôt relié : GitHub `vicmichels/giteslescostoliers`, branche `main`, pas de commande de build, dossier publié « . » (lu dans `netlify.toml`).
- Forms : détection activée ; formulaires `demande-reservation` et `contact` ; une notification e-mail « Any form » vers proton (confirmée).
- Identity : activé, **Invite only**, connexion par e-mail + mot de passe. Utilisateur : `giteslescostoliers@proton.me`.
- Git Gateway : activé (jeton GitHub stocké par Netlify ; si « Failed to persist entry » : Identity → Services → Git Gateway → Edit settings → nouveau jeton).
- Domaine : `www.giteslescostoliers.com` principal, `giteslescostoliers.com` redirige ; certificat Let's Encrypt ; Force HTTPS activé.

### DNS chez Wix (le domaine reste enregistré chez Wix, renouvellement le 3 déc. 2028)
- A `giteslescostoliers.com` → `75.2.60.5` (au lieu des 3 IP Wix 185.230.63.171 / .186 / .107).
- CNAME `www` → `giteslescostoliers.netlify.app` (au lieu de `cdn3.wixdns.net`).
- CNAME `de`, `en`, `fr`, `nl` → `giteslescostoliers.netlify.app` (anciens sous-domaines de langue de Wix, encore dans Google) : déclarés comme alias dans Netlify et redirigés en 301 par `netlify.toml` (`nl.` → `/nl/…`, les autres → la page française).
- TXT `google-site-verification=I1QhK86…` : vérification Search Console (compte Google de Vic). **Ne pas supprimer.** L'ancien TXT `google-site-verification=_lBriQ…` (propriétaire de l'époque Wix) peut être retiré plus tard.
- Inchangés : MX Google Workspace, TXT SPF, serveurs de noms `ns8/ns9.wixdns.net`.

### Référencement
- **Google Search Console** (compte Google de Vic) : propriété « Domaine » `giteslescostoliers.com`, validée par DNS le 2 déc. 2026 ; sitemap `https://www.giteslescostoliers.com/sitemap.xml` envoyé.
- **Bing Webmaster Tools** (connexion Google de Vic) : site importé depuis Search Console (alimente aussi Yahoo, DuckDuckGo, Ecosia).
- Anciennes adresses Wix encore indexées (`/service-page/…`, `/services-1`, `/book-online`, `/ligging`, sous-domaines `nl.`…) : redirections 301 dans `netlify.toml`, testées le 2 déc. 2026.
- Retour arrière : remettre les 3 A Wix et les CNAME www, de, en, fr, nl vers `cdn3.wixdns.net`.

### À faire
- [ ] Résilier le Premium du site Wix après quelques jours (garder le domaine et Google Workspace).
- [ ] Saisons 2028 dans le CMS avant l'été 2027 (les saisons datées s'arrêtent fin septembre 2027).

