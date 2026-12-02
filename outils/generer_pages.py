"""Construit toutes les pages HTML du site, en français (racine) et en néerlandais (dossier nl/).

Utilisation, depuis le dossier du projet :
    python outils/generer_pages.py

Ce script est la SEULE façon de modifier ce qui est commun à toutes les pages (en-tête, menu,
pied de page, balises pour Google) et la structure des pages. Ne pas modifier les fichiers .html
à la main : ils seraient écrasés au prochain lancement.

Où se trouve quoi :
  - les textes de l'interface (menu, boutons, titres de rubriques…) : dans ce fichier,
    sous la forme t("texte français", "Nederlandse tekst") ;
  - les textes des pages : data/<page>.json (français) et data/nl/<page>.json (néerlandais) ;
    les pages les lisent aussi au chargement, donc une correction dans un .json suffit pour
    le visiteur, mais relancer ce script garde le HTML (lu par Google) à jour ;
  - les conditions de location : outils/sources/conditions-fr.html et conditions-nl.html ;
  - les photos : data/images.json (voir README).
"""

import html
import json
import re
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
SITE = "https://www.giteslescostoliers.com"


def esc(texte):
    """Échappe le texte pour le HTML (les apostrophes restent lisibles)."""
    return html.escape(str(texte), quote=False).replace('"', "&quot;")


LANGUES = ("fr", "nl")
langue = "fr"  # langue en cours de génération


def t(fr, nl):
    """Texte dans la langue en cours."""
    return nl if langue == "nl" else fr


def lire(chemin):
    return json.loads((RACINE / chemin).read_text(encoding="utf-8"))


def fusionner(base, ajout):
    if not isinstance(ajout, dict):
        return ajout
    r = dict(base)
    for k, v in ajout.items():
        r[k] = fusionner(base[k], v) if isinstance(v, dict) and isinstance(base.get(k), dict) else v
    return r


def donnees(nom):
    """data/<nom>.json, complété en néerlandais par data/nl/<nom>.json (comme js/main.js)."""
    base = lire(f"data/{nom}.json")
    nl = RACINE / "data" / "nl" / f"{nom}.json"
    if langue == "nl" and nl.exists():
        return fusionner(base, json.loads(nl.read_text(encoding="utf-8")))
    return base


def paras(texte, ind=16):
    """Texte des .json -> HTML (paragraphes, intertitres « ## », listes « - »), comme js/main.js."""
    blocs = [b.strip() for b in re.split(r"\n\s*\n", texte.replace("\r", "")) if b.strip()]
    sortie = []
    for b in blocs:
        if b.startswith("## "):
            sortie.append(" " * ind + f"<h2>{esc(b[3:].strip())}</h2>")
            continue
        lignes = [l.strip() for l in b.split("\n") if l.strip()]
        if all(re.match(r"^[-•]\s", l) for l in lignes):
            puces = [esc(re.sub(r"^[-•]\s+", "", l)) for l in lignes]
            items = "\n".join(" " * (ind + 4) + "<li>" + p + "</li>" for p in puces)
            sortie.append(" " * ind + '<ul class="liste">\n' + items + "\n" + " " * ind + "</ul>")
        else:
            sortie.append(" " * ind + f"<p>{esc(' '.join(lignes))}</p>")
    return "\n".join(sortie)


# ---------------------------------------------------------------- en-tête et pied de page

def nav():
    return [("index.html", t("Bienvenue", "Welkom")), ("gite-la-provence.html", "La Provence ****"),
            ("gite-les-alpes.html", "Les Alpes"),
            ("piscine.html", t("La piscine", "Het zwembad")), ("activites.html", t("Autour des gîtes", "Rond de gîtes")),
            ("acces.html", t("Accès", "Route")), ("reservation.html", t("Réservation", "Reserveren")),
            ("contact.html", "Contact")]


def decouvrir():
    """Les dessins de l'accueil : (page, clé des données, nom affiché, dessin)."""
    # Le pain reprend le dessin des couverts du futur restaurant (data/restaurant.json, pas encore en ligne).
    return [("nature.html", "nature", t("La nature", "De natuur"), "nature"),
            ("randonnee.html", "randonnee", t("Randonner", "Wandelen"), "randonnee"),
            ("velo.html", "velo", t("Vélo - VTT", "Fietsen - MTB"), "velo"),
            ("pain.html", "pain", t("Pain maison", "Vers brood"), "restaurant")]


def url_page(fichier, lang):
    slug = "" if fichier == "index.html" else fichier.removesuffix(".html")
    return f"{SITE}/{'nl/' if lang == 'nl' else ''}{slug}"


def chemin_page(fichier, lang):
    slug = "" if fichier == "index.html" else fichier.removesuffix(".html")
    return f"/{'nl/' if lang == 'nl' else ''}{slug}"


# Largeurs des images responsives : identiques à LARGEURS_IMAGES dans js/main.js.
LARGEURS_IMAGES = [400, 800, 1200, 1600, 2000]


def prechargement_photo(src, largeur, tailles):
    """<link rel="preload"> d'une photo servie par le CDN Netlify, avec le même srcset que js/main.js."""
    if not src:
        return ""
    from urllib.parse import quote
    url = lambda l: f"/.netlify/images?url={quote(src, safe='')}&w={l}&q=75"
    largeurs = [l for l in LARGEURS_IMAGES if l < largeur] + [largeur]
    srcset = ", ".join(f"{url(l)} {l}w" for l in largeurs)
    return (f'\n    <link rel="preload" as="image" href="{esc(url(largeur))}" imagesrcset="{esc(srcset)}" '
            f'imagesizes="{tailles}" fetchpriority="high">')


def gabarit(fichier, titre, desc, main, scripts, extra_head="", indexer=True):
    courant = ' aria-current="page"'
    liens_nav = "\n".join(
        f'                <li><a href="{h}"{courant if h == fichier else ""}>{x}</a></li>' for h, x in nav())
    dec = "\n".join(f'                    <li><a href="{h}">{x}</a></li>' for h, _, x, _ in decouvrir())
    sc = "\n".join(f'    <script src="/js/{s}"></script>' for s in ["main.js"] + scripts)
    if indexer:
        balises = (f'    <link rel="canonical" href="{url_page(fichier, langue)}">\n'
                   f'    <link rel="alternate" hreflang="fr" href="{url_page(fichier, "fr")}">\n'
                   f'    <link rel="alternate" hreflang="nl" href="{url_page(fichier, "nl")}">\n'
                   f'    <link rel="alternate" hreflang="x-default" href="{url_page(fichier, "fr")}">\n')
    else:
        balises = '    <meta name="robots" content="noindex">\n'
    fr_actif, nl_actif = (' aria-current="true"', "") if langue == "fr" else ("", ' aria-current="true"')
    page_fr = "/" if indexer is False else chemin_page(fichier, "fr")
    page_nl = "/nl/" if indexer is False else chemin_page(fichier, "nl")
    return f'''<!DOCTYPE html>
<html lang="{langue}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{esc(titre)}</title>
    <meta name="description" content="{esc(desc)}">
{balises}    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Gîtes Les Costoliers">
    <meta property="og:locale" content="{t("fr_FR", "nl_NL")}">
    <meta property="og:title" content="{esc(titre)}">
    <meta property="og:description" content="{esc(desc)}">
    <meta property="og:url" content="{url_page(fichier, langue)}">
    <meta property="og:image" content="{SITE}/assets/images/accueil/batisse-gites.jpg">
    <link rel="icon" href="/favicon.ico" sizes="any">
    <link rel="icon" type="image/png" href="/favicon.png">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png">
    <link rel="preload" href="/assets/fonts/enriqueta-400.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="preload" href="/assets/fonts/niconne-400.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="/css/style.css">{extra_head}
</head>
<body>
    <header class="site-header">
        <div class="topbar">
            <a class="logo" href="index.html">
                <img src="/assets/images/logos/logo-petit.png" alt="" width="64" height="64">
                <span class="logo-nom">Gîtes Les Costoliers <span class="etoiles" aria-label="{t("4 étoiles", "4 sterren")}">****</span></span>
            </a>
            <div class="langues" role="group" aria-label="{t("Langue du site", "Taal van de website")}">
                <a class="langue" href="{page_fr}" lang="fr" hreflang="fr"{fr_actif}><span class="drapeau drapeau-fr" aria-hidden="true"></span>FR</a>
                <a class="langue" href="{page_nl}" lang="nl" hreflang="nl"{nl_actif}><span class="drapeau drapeau-be" aria-hidden="true"></span>NL</a>
            </div>
            <a class="btn-reserver" href="reservation.html">
                <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><rect x="3.5" y="5" width="17" height="15.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
                {t("Réservez maintenant", "Reserveer nu")}
            </a>
        </div>
        <nav class="main-nav" aria-label="{t("Menu principal", "Hoofdmenu")}">
            <button type="button" class="menu-toggle" aria-expanded="false" aria-controls="menu">Menu</button>
            <ul id="menu">
{liens_nav}
            </ul>
        </nav>
    </header>

{main}
    <footer class="site-footer">
        <div class="footer-haut">
            <div class="footer-marque">
                <a href="index.html" class="footer-logo-lien" aria-label="{t("Accueil", "Startpagina")}">
                    <img src="/assets/images/logos/logo.png" alt="" width="96" height="96" loading="lazy">
                </a>
                <p class="footer-nom">Gîtes Les Costoliers</p>
                <p>{t("Deux gîtes dans la vallée du Jabron, à quinze minutes de Sisteron.",
                      "Twee gîtes in de Jabronvallei, op een kwartier van Sisteron.")}</p>
                <p>{t("Votre hôte : Maarten Michels", "Uw gastheer: Maarten Michels")}</p>
            </div>
            <div>
                <h2><a href="contact.html">Contact</a></h2>
                <ul class="liens">
                    <li><a href="mailto:info@giteslescostoliers.com">info@giteslescostoliers.com</a></li>
                    <li><a href="tel:+33698097730">+33 6 98 09 77 30</a></li>
                    <li class="facebook">
                        <a href="https://www.facebook.com/maartenvicky" rel="noopener">
                            {t("Suivez-nous sur Facebook", "Volg ons op Facebook")}
                        </a>
                    </li>
                </ul>
                <address>
                    4740, route de Châteauneuf-Miravail<br>
                    Les Costoliers<br>
                    04200 Châteauneuf-Miravail{t("", "<br>Frankrijk")}
                </address>
                <a class="itineraire" href="https://www.google.com/maps/search/?api=1&amp;query=4740+route+de+Ch%C3%A2teauneuf-Miravail+04200+Ch%C3%A2teauneuf-Miravail" rel="noopener">{t("Itinéraire", "Routebeschrijving")}</a>
            </div>
            <div>
                <h2>{t("Découvrir", "Ontdekken")}</h2>
                <ul class="liens">
{dec}
                    <li><a href="piscine.html">{t("La piscine", "Het zwembad")}</a></li>
                    <li><a href="activites.html">{t("Autour des gîtes", "Rond de gîtes")}</a></li>
                </ul>
            </div>
            <div>
                <h2>{t("Infos pratiques", "Praktische info")}</h2>
                <ul class="liens">
                    <li><a href="reservation.html">{t("Disponibilités et réservation", "Beschikbaarheid en reserveren")}</a></li>
                    <li><a href="acces.html">{t("Accès et itinéraire", "Route en ligging")}</a></li>
                    <li><a href="contact.html">{t("Nous écrire", "Schrijf ons")}</a></li>
                    <li><a href="conditions-de-location.html">{t("Conditions de location", "Huurvoorwaarden")}</a></li>
                    <li><a href="/documents/{t("annexe-1-conditions-generales-de-location", "bijlage-1-algemene-huurvoorwaarden")}.pdf">{t("Conditions de location (PDF)", "Huurvoorwaarden (pdf)")}</a></li>
                </ul>
                <h2 class="sous-titre">{t("Moyens de paiement", "Betaalmethoden")}</h2>
                <ul class="paiements" id="pied-paiements">
                    <li>{t("Virement bancaire", "Bankoverschrijving")}</li>
                </ul>
            </div>
        </div>
        <div class="footer-bas">
            <p>© Gîtes Les Costoliers · Châteauneuf-Miravail, Alpes-de-Haute-Provence · <a href="mentions-legales.html">{t("Mentions légales et confidentialité", "Juridische informatie en privacy")}</a></p>
            <p>{t("Gîte La Provence classé 4 étoiles, Meublé de tourisme", "Gîte La Provence: 4 sterren, Meublé de tourisme")}</p>
        </div>
    </footer>

{sc}
</body>
</html>
'''


def ecrire(fichier, contenu):
    dossier = RACINE / ("nl" if langue == "nl" else "")
    dossier.mkdir(exist_ok=True)
    (dossier / fichier).write_text(contenu, encoding="utf-8", newline="\n")
    print(f"  {'nl/' if langue == 'nl' else ''}{fichier}")


def icones(exclure=None, classe="icones"):
    items = []
    for h, cle, nom, dessin in decouvrir():
        if cle == exclure:
            continue
        items.append(f'''                <li>
                    <a href="{h}">
                        <span class="icone-nom">{nom}</span>
                        <img src="/assets/images/icones/{dessin}.jpg" alt="" width="600" height="600" loading="lazy">
                    </a>
                </li>''')
    return f'<ul class="{classe}">\n' + "\n".join(items) + '\n            </ul>'


ETOILE = '<abbr class="requis" title="obligatoire">*</abbr>'


def champs_coordonnees():
    """Champs communs aux deux formulaires (mêmes noms en français et en néerlandais pour Netlify).
    Tous obligatoires (moins de spam, et de quoi rappeler le client) : marqués d'un astérisque."""
    pays = [t("France", "Frankrijk"), t("Belgique", "België"), t("Pays-Bas", "Nederland"), t("Allemagne", "Duitsland"),
            t("Suisse", "Zwitserland"), t("Luxembourg", "Luxemburg"), t("Royaume-Uni", "Verenigd Koninkrijk"), t("Autre", "Ander land")]
    if langue == "nl":
        pays = [pays[2], pays[1], pays[0]] + pays[3:]
    options = "".join(f"<option>{p}</option>" for p in pays)
    e = ETOILE.replace("obligatoire", t("obligatoire", "verplicht"))
    return f'''<label><span>{t("Prénom", "Voornaam")} {e}</span> <input name="prenom" required autocomplete="given-name"></label>
                        <label><span>{t("Nom", "Achternaam")} {e}</span> <input name="nom" required autocomplete="family-name"></label>
                        <label><span>E-mail {e}</span> <input type="email" name="email" required autocomplete="email"></label>
                        <label><span>{t("Téléphone", "Telefoon")} {e}</span> <input type="tel" name="telephone" required autocomplete="tel"></label>
                        <label>{t("Pays", "Land")}
                            <select name="pays" autocomplete="country-name">
                                {options}
                            </select>
                        </label>'''


def champs_caches_netlify(nom):
    # « subject » : objet de l'e-mail de notification, rempli par le script juste avant l'envoi.
    return f'''<input type="hidden" name="form-name" value="{nom}">
                <input type="hidden" name="subject" value="">
                <input type="hidden" name="langue" value="{langue}">
                <p class="cache"><label>{t("Ne pas remplir :", "Niet invullen:")} <input name="site-web" tabindex="-1" autocomplete="off"></label></p>'''


# ---------------------------------------------------------------- pages logement

LOGEMENTS = {
    "gite-la-provence.html": ("provence", "provence_3,provence_8",
        ("Gîte La Provence, maison de vacances 4 étoiles de 2 à 8 personnes avec terrasse plein sud et piscine à débordement, à Châteauneuf-Miravail près de Sisteron.",
         "Gîte La Provence, vakantiehuis met 4 sterren voor 2 tot 8 personen, met terras op het zuiden en overloopzwembad, in Châteauneuf-Miravail bij Sisteron.")),
    "gite-les-alpes.html": ("alpes", "alpes_2,alpes_5",
        ("Gîte Les Alpes, maison de vacances de 90 m² pour 2 à 5 personnes avec vue panoramique et piscine à débordement, dans la vallée du Jabron.",
         "Gîte Les Alpes, vakantiehuis van 90 m² voor 2 tot 5 personen met panoramisch uitzicht en overloopzwembad, in de Jabronvallei.")),
}


def page_logement(fichier, cle, opts, descs):
    d = donnees(cle)
    nom = {"provence": "la-provence", "alpes": "les-alpes"}[cle]
    doc_description = t(f"annexe-2-description-{nom}.pdf", f"bijlage-2-beschrijving-{nom}.pdf")
    main = f'''    <main class="page page-logement" data-page-json="{cle}" data-opts="{opts}">
        <div class="page-titre">
            <h1 id="page-titre">{esc(d["titre"])}</h1>
            <p class="accroche" id="page-accroche">{esc(d.get("accroche", ""))}</p>
            <ul id="page-points" class="points-cles" aria-label="{t("En bref", "In het kort")}"></ul>
        </div>

        <!-- Mosaïque : la photo principale et les 4 premières de la galerie ; un clic ouvre toutes les photos -->
        <section id="bloc-photos" class="mosaique-zone" aria-label="{t("Photos", "Foto's")}" hidden>
            <div id="page-mosaique" class="mosaique"></div>
            <button type="button" id="voir-photos" class="voir-photos">{t("Voir les photos", "Bekijk de foto's")}</button>
        </section>

        <div class="deux-colonnes">
            <div class="contenu">
                <section id="bloc-formules" class="premier-bloc" hidden>
                    <h2>{t("Formules de location", "Huurformules")}</h2>
                    <div id="page-formules" class="formules-cartes"></div>
                </section>

                <section>
                    <h2>{t("Le logement", "De accommodatie")}</h2>
                    <div id="page-description" class="texte">
{paras(d.get("description", ""), 24)}
                    </div>
                </section>

                <section id="bloc-composition" hidden>
                    <h2>{t("Composition", "Indeling")}</h2>
                    <ul id="page-composition" class="liste"></ul>
                </section>

                <section id="bloc-equipements" hidden>
                    <h2>{t("Équipements et services", "Voorzieningen en diensten")}</h2>
                    <ul id="page-equipements" class="liste colonnes"></ul>
                </section>

                <p class="telechargement">
                    <a href="/documents/{doc_description}" download>{t("Description détaillée du logement (PDF)", "Gedetailleerde beschrijving van de accommodatie (pdf)")}</a>
                    <span>{t("Annexe 2 du contrat de location : pièces, couchages et inventaire.", "Bijlage 2 bij het huurcontract: kamers, slaapplaatsen en inventaris.")}</span>
                </p>
            </div>

            <aside class="encadre reserver" id="reserver">
                <h2>{t("Réserver", "Reserveren")}</h2>
                <form id="form-sejour" class="form-sejour" novalidate>
                    <label class="champ" id="champ-formule">{t("Logement", "Accommodatie")}
                        <select id="sejour-formule"></select>
                    </label>
                    <div class="champ">
                        <span>{t("Dates", "Data")}</span>
                        <button type="button" id="sejour-dates" class="champ-dates" aria-haspopup="dialog">{t("Choisir les dates", "Kies de data")}</button>
                    </div>
                    <label class="champ">{t("Personnes", "Personen")}
                        <select id="sejour-personnes"></select>
                    </label>
                    <label class="case" id="champ-animal" hidden><input type="checkbox" id="sejour-animal"> <span>{t("Avec un animal", "Met huisdier")}</span></label>
                    <div id="sejour-devis" class="devis" aria-live="polite" hidden></div>
                    <p id="sejour-message" class="sejour-message" role="alert" hidden></p>
                    <button type="submit" class="btn btn-reserver-large">{t("Demander à réserver", "Reservering aanvragen")}</button>
                    <p class="mention">{t("Aucun paiement en ligne. Nous vous répondons par e-mail pour confirmer la disponibilité.",
                                          "Geen online betaling. Wij antwoorden u per e-mail om de beschikbaarheid te bevestigen.")}</p>
                </form>
                <ul id="page-conditions" class="conditions"></ul>
            </aside>
        </div>

        <!-- Mobile : prix et bouton toujours visibles en bas de l'écran -->
        <div id="barre-reserver" class="barre-reserver" hidden>
            <p id="barre-prix"></p>
            <a href="#reserver" class="btn-reserver">{t("Réserver", "Reserveren")}</a>
        </div>

        <!-- Demande de réservation : formulaire géré par Netlify Forms (copie envoyée par e-mail, voir README) -->
        <dialog id="demande" class="demande" aria-labelledby="demande-titre">
            <form name="demande-reservation" method="POST" data-netlify="true" netlify-honeypot="site-web" id="form-demande">
                {champs_caches_netlify("demande-reservation")}
                <input type="hidden" name="logement">
                <input type="hidden" name="arrivee">
                <input type="hidden" name="depart">
                <input type="hidden" name="nuits">
                <input type="hidden" name="personnes">
                <input type="hidden" name="animal">
                <input type="hidden" name="detail-prix">
                <input type="hidden" name="total-estime">

                <div class="demande-entete">
                    <h2 id="demande-titre">{t("Votre demande de réservation", "Uw reserveringsaanvraag")}</h2>
                    <button type="button" class="demande-fermer" aria-label="{t("Fermer", "Sluiten")}">×</button>
                </div>
                <div class="demande-grille">
                    <div class="demande-champs">
                        {champs_coordonnees()}
                        <label class="plein">{t("Message ou demande particulière (facultatif)", "Bericht of bijzondere wens (optioneel)")} <textarea name="message" rows="3"></textarea></label>
                        <label class="case plein"><input type="checkbox" name="conditions" value="{t("Lues et acceptées", "Gelezen en aanvaard")}" required> <span>{t("J'ai lu et j'accepte les", "Ik heb de")} <a href="conditions-de-location.html" target="_blank" rel="noopener">{t("conditions de location", "huurvoorwaarden")}</a>{t(".", " gelezen en aanvaard.")} {ETOILE.replace("obligatoire", t("obligatoire", "verplicht"))}</span></label>
                    </div>
                    <div class="demande-resume" id="demande-resume"></div>
                </div>
                <p id="demande-erreur" class="message-erreur" role="alert" hidden></p>
                <div class="demande-pied">
                    <p class="mention">{t("* obligatoire. Vos coordonnées servent uniquement à répondre à votre demande.", "* verplicht. Uw gegevens worden alleen gebruikt om uw aanvraag te beantwoorden.")}</p>
                    <button type="submit" class="btn">{t("Envoyer ma demande", "Aanvraag versturen")}</button>
                </div>
            </form>
            <div id="demande-merci" class="demande-merci" hidden>
                <h2>{t("Merci, votre demande est envoyée", "Bedankt, uw aanvraag is verstuurd")}</h2>
                <p>{t("Nous revenons vers vous par e-mail dans les meilleurs délais pour confirmer la disponibilité. Vous recevrez alors le contrat de location et les modalités de paiement de l'acompte.",
                      "Wij nemen zo snel mogelijk per e-mail contact met u op om de beschikbaarheid te bevestigen. U ontvangt dan het huurcontract en de betalingsgegevens voor het voorschot.")}</p>
                <button type="button" class="btn demande-fermer">{t("Fermer", "Sluiten")}</button>
            </div>
        </dialog>
    </main>
'''
    titre = f'{d["titre"]} | Gîtes Les Costoliers'
    ecrire(fichier, gabarit(fichier, titre, t(*descs), main, ["sejour.js", "gite-detail.js", "reserver.js"]))


# ---------------------------------------------------------------- page réservation

def page_reservation():
    options = "\n".join(f'                    <option value="{i}"{" selected" if i == 2 else ""}>{i}</option>' for i in range(1, 9))
    main = f'''    <main class="page">
        <div class="page-titre">
            <h1>{t("Disponibilités et réservation", "Beschikbaarheid en reserveren")}</h1>
            <p class="accroche">{t("Deux gîtes, quatre formules. Indiquez vos dates pour voir ce qui est libre et le prix exact du séjour.",
                                   "Twee gîtes, vier formules. Vul uw data in om te zien wat vrij is en wat uw verblijf precies kost.")}</p>
        </div>

        <form id="form-recherche" class="recherche">
            <label>{t("Arrivée", "Aankomst")} <input type="date" id="date-arrivee" required></label>
            <label>{t("Départ", "Vertrek")} <input type="date" id="date-depart" required></label>
            <label>{t("Personnes", "Personen")}
                <select id="nb-hotes" required>
{options}
                </select>
            </label>
            <button type="submit" class="btn">{t("Chercher", "Zoeken")}</button>
        </form>

        <p id="message-erreur" class="message-erreur" role="alert" hidden></p>

        <div id="results-header" class="resultats-entete" hidden>
            <p id="texte-resultat"></p>
            <button type="button" id="effacer" class="lien">{t("Effacer la recherche", "Zoekopdracht wissen")}</button>
        </div>

        <div id="resultats-liste" aria-live="polite" hidden></div>

        <section id="catalogue" class="catalogue" hidden>
            <h2>{t("Nos formules de location", "Onze huurformules")}</h2>
            <div id="catalogue-liste"></div>
        </section>

        <section class="comment-reserver">
            <h2>{t("Comment réserver", "Hoe reserveren")}</h2>
            <ol class="etapes">
                <li>
                    <h3>{t("Choisissez", "Kies")}</h3>
                    <p>{t("Une formule et vos dates. Le prix exact du séjour s'affiche tout de suite.", "Een formule en uw data. De exacte prijs van uw verblijf ziet u meteen.")}</p>
                </li>
                <li>
                    <h3>{t("Demandez", "Vraag aan")}</h3>
                    <p>{t("Envoyez votre demande depuis la page du logement. Aucun paiement en ligne.", "Verstuur uw aanvraag vanaf de pagina van de accommodatie. Geen online betaling.")}</p>
                </li>
                <li>
                    <h3>{t("Recevez la confirmation", "Ontvang de bevestiging")}</h3>
                    <p>{t("Nous vous répondons par e-mail avec le contrat. La réservation est ferme après signature et versement de l'acompte.",
                          "Wij antwoorden u per e-mail met het contract. De reservering is definitief na ondertekening en betaling van het voorschot.")}</p>
                </li>
            </ol>
            <div class="bon-a-savoir">
                <div>
                    <h3>{t("Bon à savoir", "Goed om te weten")}</h3>
                    <ul id="conditions" class="liste"></ul>
                    <p><a href="conditions-de-location.html">{t("Lire les conditions de location", "Lees de huurvoorwaarden")}</a></p>
                </div>
                <div>
                    <h3>{t("Une question ?", "Een vraag?")}</h3>
                    <p><a id="contact-email" href="mailto:info@giteslescostoliers.com">info@giteslescostoliers.com</a><br>
                    <a href="tel:+33698097730">+33 6 98 09 77 30</a></p>
                </div>
            </div>
        </section>
    </main>
'''
    ecrire("reservation.html", gabarit("reservation.html",
        t("Disponibilités et réservation | Gîtes Les Costoliers", "Beschikbaarheid en reserveren | Gîtes Les Costoliers"),
        t("Consultez les disponibilités et les tarifs des gîtes La Provence et Les Alpes, puis envoyez votre demande de réservation.",
          "Bekijk de beschikbaarheid en de prijzen van de gîtes La Provence en Les Alpes, en verstuur uw reserveringsaanvraag."),
        main, ["sejour.js", "reservation.js"]))


# ---------------------------------------------------------------- pages découverte

DESCRIPTIONS = {
    "nature": ("La vallée du Jabron, la rivière Beillon et le jardin des Costoliers : la nature autour de nos gîtes, au pied de la montagne de Lure.",
               "De Jabronvallei, de rivier de Beillon en de tuin van Les Costoliers: de natuur rond onze gîtes, aan de voet van de berg Lure."),
    "randonnee": ("Randonnées autour des Gîtes Les Costoliers, dans la vallée du Jabron et sur la montagne de Lure, pour tous les niveaux.",
                  "Wandelen rond de Gîtes Les Costoliers, in de Jabronvallei en op de berg Lure, voor elk niveau."),
    "velo": ("Vélo de route et VTT autour des Gîtes Les Costoliers : Luberon, montagne de Lure, mont Ventoux à 55 km.",
             "Wielrennen en mountainbiken rond de Gîtes Les Costoliers: Luberon, berg Lure, Mont Ventoux op 55 km."),
    "activites": ("Que faire autour des Gîtes Les Costoliers : marchés provençaux, Sisteron, lacs, parc animalier, parapente et visites dans les Alpes-de-Haute-Provence.",
                  "Wat te doen rond de Gîtes Les Costoliers: Provençaalse markten, Sisteron, meren, dierenpark, paragliden en bezienswaardigheden in de Alpes-de-Haute-Provence."),
    "acces": ("Comment venir aux Gîtes Les Costoliers à Châteauneuf-Miravail : itinéraire depuis Sisteron, temps de trajet en voiture, gares et aéroport.",
              "Hoe komt u bij de Gîtes Les Costoliers in Châteauneuf-Miravail: routebeschrijving vanuit Sisteron, reistijden met de auto, stations en luchthaven."),
    "pain": ("Pain frais maison aux Gîtes Les Costoliers : cuit par nos soins et livré à votre logement, sur demande.",
             "Vers zelfgebakken brood bij de Gîtes Les Costoliers: door ons gebakken en op verzoek naar uw accommodatie gebracht."),
    "piscine": ("La piscine à débordement chauffée des Gîtes Les Costoliers, ouverte du 1er mai au 15 septembre, avec vue sur les collines.",
                "Het verwarmde overloopzwembad van de Gîtes Les Costoliers, open van 1 mei tot 15 september, met uitzicht op de heuvels."),
}


def page_decouverte(cle):
    d = donnees(cle)
    dessins = {c: dessin for _, c, _, dessin in decouvrir()}
    bouton_acces = f'''        <div class="page-simple bouton-acces">
            <p><strong>{t("Adresse :", "Adres:")}</strong> 4740, route de Châteauneuf-Miravail, Les Costoliers, 04200 Châteauneuf-Miravail{t("", ", Frankrijk")}</p>
            <a class="btn" href="https://www.google.com/maps/dir/?api=1&amp;destination=4740+route+de+Ch%C3%A2teauneuf-Miravail+04200+Ch%C3%A2teauneuf-Miravail" rel="noopener">{t("Calculer mon itinéraire", "Route berekenen")}</a>
        </div>

        <!-- Carte OpenStreetMap (libre, sans cookies), repère sur les gîtes -->
        <section class="cartes" aria-label="{t("Carte", "Kaart")}">
            <figure>
                <iframe title="{t("Carte : situation des gîtes en Provence-Alpes-Côte d'Azur", "Kaart: ligging van de gîtes in Provence-Alpes-Côte d'Azur")}" loading="lazy"
                    src="https://www.openstreetmap.org/export/embed.html?bbox=4.60%2C43.25%2C7.00%2C45.05&amp;layer=mapnik&amp;marker=44.16349702450186%2C5.738441348075867"></iframe>
                <figcaption>{t("Entre Sisteron et la montagne de Lure", "Tussen Sisteron en de berg Lure")} · <a href="https://www.openstreetmap.org/?mlat=44.16349702450186&amp;mlon=5.738441348075867#map=14/44.16349702450186/5.738441348075867" rel="noopener">{t("Zoomer sur les gîtes", "Inzoomen op de gîtes")}</a></figcaption>
            </figure>
            <p class="credit-carte">{t("Carte © les contributeurs d'", "Kaart © bijdragers van ")}<a href="https://www.openstreetmap.org/copyright" rel="noopener">OpenStreetMap</a> · {t("Coordonnées GPS", "GPS-coördinaten")} : 44.16350 N, 5.73844 E</p>
        </section>

''' if cle == "acces" else ""
    reglement = f'''        <div class="page-simple">
            <p class="telechargement">
                <a href="/documents/{t("annexe-4-reglement-piscine", "bijlage-4-reglement-zwembad")}.pdf" download>{t("Règlement intérieur de la piscine (PDF)", "Intern reglement van het zwembad (pdf)")}</a>
                <span>{t("Annexe 4 du contrat de location : sécurité et règles d’utilisation.", "Bijlage 4 bij het huurcontract: veiligheid en gebruiksregels.")}</span>
            </p>
        </div>

''' if cle == "piscine" else ""
    dessin = (f'            <img class="dessin" src="/assets/images/icones/{dessins[cle]}.jpg" alt="" width="600" height="600">\n') if cle in dessins else ""
    main = f'''    <main class="page" data-page="{cle}">
        <div class="page-titre">
            <h1 id="page-titre">{esc(d["titre"])}</h1>
            <p class="accroche" id="page-accroche">{esc(d.get("accroche", ""))}</p>
        </div>

        <div id="page-photo" class="photo-zone"></div>

        <div class="page-simple{' avec-dessin' if dessin else ''}">
{dessin}            <div id="page-texte" class="texte">
{paras(d["texte"])}
            </div>
        </div>

{bouton_acces}{reglement}        <section id="bloc-galerie" hidden>
            <h2>{t("Photos", "Foto's")}</h2>
            <div id="page-galerie" class="galerie"></div>
        </section>

        <section class="decouvrir-aussi">
            <h2>{t("Découvrir aussi", "Ontdek ook")}</h2>
            {icones(exclure=cle, classe="icones petites")}
        </section>
    </main>
'''
    ecrire(f"{cle}.html", gabarit(f"{cle}.html", f'{d["titre"]} | Gîtes Les Costoliers', t(*DESCRIPTIONS[cle]), main, ["page.js"]))


# ---------------------------------------------------------------- contact

def page_contact():
    cd = donnees("contact")
    sujets = [t("Renseignements", "Informatie"), t("Disponibilités et tarifs", "Beschikbaarheid en prijzen"),
              t("Séjour en groupe", "Verblijf met een groep"), t("Pain maison", "Zelfgebakken brood"), t("Autre", "Iets anders")]
    main = f'''    <main class="page page-contact" data-page="contact">
        <div class="page-titre">
            <h1 id="page-titre">{esc(cd["titre"])}</h1>
            <p class="accroche" id="page-accroche">{esc(cd["accroche"])}</p>
        </div>

        <div class="contact-grille">
            <!-- Formulaire géré par Netlify Forms (copie envoyée par e-mail, voir README) -->
            <form name="contact" method="POST" data-netlify="true" netlify-honeypot="site-web" id="form-contact" class="form-contact">
                {champs_caches_netlify("contact")}
                <div class="demande-champs">
                        {champs_coordonnees()}
                    <label>{t("Sujet", "Onderwerp")}
                        <select name="sujet">
                            {"".join(f"<option>{s}</option>" for s in sujets)}
                        </select>
                    </label>
                    <label class="plein"><span>{t("Votre message", "Uw bericht")} {ETOILE.replace("obligatoire", t("obligatoire", "verplicht"))}</span> <textarea name="message" rows="7" required></textarea></label>
                </div>
                <p id="contact-erreur" class="message-erreur" role="alert" hidden></p>
                <div class="demande-pied">
                    <p class="mention">{t("* obligatoire. Vos coordonnées servent uniquement à vous répondre.", "* verplicht. Uw gegevens worden alleen gebruikt om u te antwoorden.")}</p>
                    <button type="submit" class="btn">{t("Envoyer", "Versturen")}</button>
                </div>
            </form>
            <div id="contact-merci" class="contact-merci" hidden>
                <h2>{t("Merci, votre message est envoyé", "Bedankt, uw bericht is verstuurd")}</h2>
                <p>{t("Nous vous répondons par e-mail dans les meilleurs délais.", "Wij antwoorden u zo snel mogelijk per e-mail.")}</p>
            </div>

            <aside class="encadre contact-coordonnees">
                <h2>Gîtes Les Costoliers</h2>
                <address>Les Costoliers<br>4740, route de Châteauneuf-Miravail<br>04200 Châteauneuf-Miravail{t("", "<br>Frankrijk")}</address>
                <p><a href="tel:+33698097730">+33 6 98 09 77 30</a><br><a href="mailto:info@giteslescostoliers.com">info@giteslescostoliers.com</a></p>
                <div id="page-texte" class="texte petit">
{paras(cd["texte"], 20)}
                </div>
                <p><a href="acces.html">{t("Accès et itinéraire", "Route en ligging")}</a> · <a href="reservation.html">{t("Réserver", "Reserveren")}</a></p>
            </aside>
        </div>
    </main>
'''
    ecrire("contact.html", gabarit("contact.html", "Contact | Gîtes Les Costoliers",
        t("Contactez les Gîtes Les Costoliers à Châteauneuf-Miravail : formulaire, e-mail info@giteslescostoliers.com, téléphone +33 6 98 09 77 30.",
          "Neem contact op met de Gîtes Les Costoliers in Châteauneuf-Miravail: formulier, e-mail info@giteslescostoliers.com, telefoon +33 6 98 09 77 30."),
        main, ["contact.js"]))


# ---------------------------------------------------------------- conditions, 404, accueil

def page_conditions():
    main = (RACINE / "outils" / "sources" / f"conditions-{langue}.html").read_text(encoding="utf-8")
    ecrire("conditions-de-location.html", gabarit("conditions-de-location.html",
        t("Conditions de location | Gîtes Les Costoliers", "Huurvoorwaarden | Gîtes Les Costoliers"),
        t("Conditions générales de location des Gîtes Les Costoliers : réservation, paiement, annulation, dépôt de garantie, horaires d'arrivée et de départ.",
          "Algemene huurvoorwaarden van de Gîtes Les Costoliers: reservering, betaling, annulering, borg, aankomst- en vertrekuren."),
        main, ["conditions.js"]))


def page_mentions():
    main = (RACINE / "outils" / "sources" / f"mentions-legales-{langue}.html").read_text(encoding="utf-8")
    ecrire("mentions-legales.html", gabarit("mentions-legales.html",
        t("Mentions légales et confidentialité | Gîtes Les Costoliers", "Juridische informatie en privacy | Gîtes Les Costoliers"),
        t("Mentions légales des Gîtes Les Costoliers : éditeur, hébergement, données personnelles et cookies.",
          "Juridische informatie van de Gîtes Les Costoliers: uitgever, hosting, persoonsgegevens en cookies."),
        main, []))


def page_404():
    base = "/nl/" if langue == "nl" else "/"
    main = f'''    <main class="page">
        <div class="page-titre">
            <h1>{t("Page introuvable", "Pagina niet gevonden")}</h1>
            <p class="accroche">{t("Cette page n'existe pas ou a changé d'adresse avec le nouveau site.", "Deze pagina bestaat niet of heeft met de nieuwe website een ander adres gekregen.")}</p>
        </div>
        <div class="page-simple centre">
            <p><a href="{base}" class="btn">{t("Retour à l'accueil", "Terug naar de startpagina")}</a></p>
            <p><a href="{base}reservation">{t("Voir les disponibilités", "Bekijk de beschikbaarheid")}</a></p>
        </div>
    </main>
'''
    # Liens absolus : la page 404 peut s'afficher à n'importe quelle adresse.
    page = gabarit("404.html", t("Page introuvable | Gîtes Les Costoliers", "Pagina niet gevonden | Gîtes Les Costoliers"),
                   t("Gîtes Les Costoliers, Châteauneuf-Miravail.", "Gîtes Les Costoliers, Châteauneuf-Miravail."), main, [], indexer=False)
    page = re.sub(r'href="((?!/|https?:|mailto:|tel:|#)[^"]+?)\.html"', lambda m: f'href="{base}{"" if m.group(1) == "index" else m.group(1)}"', page)
    ecrire("404.html", page)


def logement_accueil(cle, lien, nom, texte):
    return f'''                <article class="logement" data-logement="{cle}">
                    <a href="{lien}" class="logement-photo sans-photo" data-photo="{cle}.principale" data-largeur="800" tabindex="-1" aria-hidden="true">{t("Photo à venir", "Foto volgt")}</a>
                    <h3><a href="{lien}">{nom}</a></h3>
                    <p>{texte}</p>
                    <p class="logement-prix"></p>
                </article>'''


def page_accueil():
    acc = donnees("accueil")
    main = f'''    <main>
        <div class="page-titre accueil-titre">
            <h1 id="accueil-titre">{esc(acc["titre"])}</h1>
        </div>

        <section class="carrousel" id="carrousel" aria-roledescription="{t("carrousel", "carrousel")}" aria-label="{t("Photos du domaine", "Foto's van het domein")}"></section>

        <nav class="bande-icones" aria-label="{t("Découvrir les environs", "Ontdek de omgeving")}">
            {icones()}
        </nav>

        <section class="bande">
            <div class="presentation">
                <div class="texte" id="accueil-presentation">
{paras(acc["presentation"], 20)}
                </div>
                <div class="presentation-photo" data-photo="accueil.presentation" data-largeur="500"></div>
            </div>
        </section>

        <section class="bande grise">
            <div class="large">
                <h2 class="centre">{t("Nos hébergements", "Onze accommodaties")}</h2>
                <div class="logements">
{logement_accueil("provence", "gite-la-provence.html", "Gîte La Provence ****", t("Maison 4 étoiles de 105 m², exposée plein sud, pour 2 à 8 personnes. Terrasse tout autour du gîte.", "Huis met 4 sterren van 105 m², volledig op het zuiden, voor 2 tot 8 personen. Terras rondom de gîte."))}
{logement_accueil("alpes", "gite-les-alpes.html", "Gîte Les Alpes", t("Maison de 90 m² pour 2 à 5 personnes. Vue panoramique, terrasses au sud et à l'ouest.", "Huis van 90 m² voor 2 tot 5 personen. Panoramisch uitzicht, terrassen op het zuiden en het westen."))}
                </div>
            </div>
        </section>

        <section class="bande" id="bloc-plus" hidden>
            <div class="large">
                <h2 class="centre">{t("Les petits plus des Costoliers", "De kleine extra's van Les Costoliers")}</h2>
                <div id="accueil-plus" class="petits-plus"></div>
            </div>
        </section>

        <section class="bande grise" id="bloc-temoignages" hidden>
            <div class="large">
                <h2 class="centre">{t("Ils ont séjourné aux Costoliers", "Zij verbleven in Les Costoliers")}</h2>
                <div id="accueil-temoignages" class="temoignages"></div>
            </div>
        </section>

        <section class="bande piscine-bande">
            <div class="large piscine-grille">
                <a href="piscine.html" class="piscine-photo" data-photo="piscine.principale" data-largeur="1200" tabindex="-1" aria-hidden="true"></a>
                <div>
                    <h2>{t("La piscine à débordement", "Het overloopzwembad")}</h2>
                    <p>{t("Ouverte à tous nos clients du 1er mai au 15 septembre, avec vue sur les collines et les champs de lavande. En bas du jardin, la rivière Beillon.",
                          "Open voor al onze gasten van 1 mei tot 15 september, met uitzicht op de heuvels en de lavendelvelden. Onderaan de tuin stroomt de rivier de Beillon.")}</p>
                    <a href="piscine.html" class="lien-suite">{t("Voir la piscine", "Bekijk het zwembad")}</a>
                </div>
            </div>
        </section>

    </main>
'''
    # Préchargement de la première photo du carrousel (l'élément le plus lourd de l'accueil) :
    # le navigateur la demande dès la lecture du HTML, sans attendre accueil.js.
    extra = prechargement_photo(((lire("data/images.json").get("accueil") or {}).get("carrousel") or [{}])[0].get("src"), 2000, "100vw")
    page = gabarit("index.html",
        t("Gîtes Les Costoliers | Gîtes avec piscine près de Sisteron", "Gîtes Les Costoliers | Vakantiehuizen met zwembad bij Sisteron"),
        t("Deux gîtes avec piscine à débordement à Châteauneuf-Miravail, dans la vallée du Jabron, à quinze minutes de Sisteron (Alpes-de-Haute-Provence).",
          "Twee gîtes met overloopzwembad in Châteauneuf-Miravail, in de Jabronvallei, op een kwartier van Sisteron (Alpes-de-Haute-Provence)."),
        main, ["accueil.js"], extra)
    if langue == "fr":
        # Connexion au CMS : les liens d'invitation et de mot de passe oublié reçus par e-mail
        # arrivent sur l'accueil français (#invite_token=…). Le widget Netlify Identity (54 Ko)
        # n'est chargé que dans ce cas, pas pour les visiteurs.
        page = page.replace("</body>", '''    <script>
        if (/(invite|recovery|confirmation|email_change)_token=|access_token=/.test(location.hash)) {
            var s = document.createElement("script");
            s.src = "https://identity.netlify.com/v1/netlify-identity-widget.js";
            s.onload = function () {
                window.netlifyIdentity.on("init", function (user) {
                    if (!user) window.netlifyIdentity.on("login", function () { document.location.href = "/admin/"; });
                });
            };
            document.head.appendChild(s);
        }
    </script>
</body>''')
    ecrire("index.html", page)


# ---------------------------------------------------------------- plan du site

PAGES = ["index.html", "gite-la-provence.html", "gite-les-alpes.html", "reservation.html",
         "piscine.html", "activites.html", "acces.html", "nature.html", "randonnee.html", "velo.html", "pain.html",
         "contact.html", "conditions-de-location.html", "mentions-legales.html"]


def plan_du_site():
    lignes = ['<?xml version="1.0" encoding="UTF-8"?>',
              '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for fichier in PAGES:
        for lang in LANGUES:
            lignes.append("  <url>")
            lignes.append(f"    <loc>{url_page(fichier, lang)}</loc>")
            for autre in LANGUES:
                lignes.append(f'    <xhtml:link rel="alternate" hreflang="{autre}" href="{url_page(fichier, autre)}"/>')
            lignes.append("  </url>")
    lignes.append("</urlset>")
    (RACINE / "sitemap.xml").write_text("\n".join(lignes) + "\n", encoding="utf-8", newline="\n")
    print("  sitemap.xml")


def main():
    global langue
    for langue in LANGUES:
        print(f"Pages en {'néerlandais (nl/)' if langue == 'nl' else 'français'} :")
        page_accueil()
        for fichier, (cle, opts, descs) in LOGEMENTS.items():
            page_logement(fichier, cle, opts, descs)
        page_reservation()
        for cle in DESCRIPTIONS:
            page_decouverte(cle)
        page_contact()
        page_conditions()
        page_mentions()
        page_404()
    langue = "fr"
    plan_du_site()


if __name__ == "__main__":
    main()
