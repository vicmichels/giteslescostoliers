/* Outils communs à toutes les pages + menu mobile.
   Langue : déduite de <html lang="..."> ("fr" à la racine du site, "nl" dans /nl/).
   tr("texte français", "Nederlandse tekst") renvoie le texte de la langue de la page. */
(function () {
    "use strict";

    const LANGUE = /^nl/i.test(document.documentElement.lang || "") ? "nl" : "fr";
    const NL = LANGUE === "nl";
    const tr = (fr, nl) => (NL ? nl : fr);
    // Pluriels courants
    const nuits = n => tr(`${n} nuit${n > 1 ? "s" : ""}`, `${n} nacht${n > 1 ? "en" : ""}`);
    const personnes = n => tr(`${n} personne${n > 1 ? "s" : ""}`, `${n} ${n > 1 ? "personen" : "persoon"}`);

    // Les 4 formules de location. `conflits` = formules qui, une fois louées,
    // rendent celle-ci indisponible (deux formules du même gîte partagent ses murs).
    const OPTIONS = [
        { id: "alpes_2",    page: "alpes",    config: "opt1", capacite: 2, lien: "gite-les-alpes.html",
          conflits: ["alpes_2", "alpes_5", "total"] },
        { id: "alpes_5",    page: "alpes",    config: "opt2", capacite: 5, lien: "gite-les-alpes.html",
          conflits: ["alpes_2", "alpes_5", "total"] },
        { id: "provence_3", page: "provence", config: "opt1", capacite: 3, lien: "gite-la-provence.html",
          conflits: ["provence_3", "provence_8", "total"] },
        { id: "provence_8", page: "provence", config: "opt2", capacite: 8, lien: "gite-la-provence.html",
          conflits: ["provence_3", "provence_8", "total"] }
    ];

    const EQUIPEMENTS = [
        ["wifi", tr("Wi-Fi gratuit", "Gratis wifi")],
        ["tv", tr("Télévision", "Televisie")],
        ["cuisine", tr("Cuisine entièrement équipée", "Volledig uitgeruste keuken")],
        ["lave_vaisselle", tr("Lave-vaisselle", "Vaatwasser")],
        ["lave_linge", tr("Lave-linge", "Wasmachine")],
        ["poele", tr("Poêle à bois", "Houtkachel")],
        ["chauffage", tr("Chauffage inclus", "Verwarming inbegrepen")],
        ["serviettes", tr("Draps et serviettes inclus", "Beddengoed en handdoeken inbegrepen")],
        ["douche", tr("Douche à l'italienne", "Inloopdouche")],
        ["bebe", tr("Équipement bébé", "Babyuitrusting")],
        ["terrasse", tr("Terrasse, barbecue et mobilier de jardin", "Terras, barbecue en tuinmeubelen")],
        ["piscine", tr("Piscine à débordement (1er mai – 15 septembre)", "Overloopzwembad (1 mei – 15 september)")],
        ["entree_privee", tr("Entrée privée", "Eigen ingang")],
        ["cafe_the", tr("Café et thé offerts", "Gratis koffie en thee")],
        ["pain", tr("Pain frais maison livré sur demande", "Vers zelfgebakken brood, op verzoek bezorgd")]
    ];

    // Textes traduits : en néerlandais, data/nl/<nom>.json complète et remplace les textes de
    // data/<nom>.json (les autres champs, comme les capacités, restent ceux du fichier français).
    const TEXTES_TRADUITS = ["accueil", "provence", "alpes", "nature", "randonnee", "velo", "pain",
        "piscine", "activites", "acces", "contact"];
    function fusionner(base, ajout) {
        if (!ajout || typeof ajout !== "object" || Array.isArray(ajout)) return ajout === undefined ? base : ajout;
        const r = Object.assign({}, base);
        for (const [k, v] of Object.entries(ajout)) {
            r[k] = (v && typeof v === "object" && !Array.isArray(v) && base && typeof base[k] === "object") ? fusionner(base[k], v) : v;
        }
        return r;
    }
    async function lireJSON(chemin) {
        try {
            const res = await fetch(chemin, { cache: "no-cache" });
            if (!res.ok) return {};
            return await res.json();
        } catch (e) {
            console.warn(`Données « ${chemin} » indisponibles.`);
            return {};
        }
    }
    /* Données modifiées par le CMS (dates bloquées, prix, règles) : lues directement sur GitHub,
       pour qu'une publication du CMS soit visible sans reconstruire le site sur Netlify (chaque
       reconstruction coûte des crédits ; voir « ignore » dans netlify.toml). Délai : une à quelques
       minutes (cache de GitHub). Si GitHub ne répond pas (dépôt privé, panne, hors ligne), le site
       reprend la copie publiée avec le site (/data/). En local (localhost), toujours /data/. */
    const DONNEES_CMS = ["calendrier", "tarifs", "regles"];
    const SOURCE_GITHUB = "https://raw.githubusercontent.com/vicmichels/giteslescostoliers/main/data/";
    const EN_LIGNE = !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && location.protocol === "https:";
    const dejaCharges = {};
    async function lireDonneeCMS(nom) {
        if (EN_LIGNE) {
            try {
                const ctrl = new AbortController();
                const minuteur = setTimeout(() => ctrl.abort(), 4000);
                const res = await fetch(`${SOURCE_GITHUB}${nom}.json?v=${Math.floor(Date.now() / 60000)}`,
                                        { signal: ctrl.signal, cache: "no-cache" });
                clearTimeout(minuteur);
                if (res.ok) return await res.json();
            } catch (e) { /* on se rabat sur la copie du site */ }
        }
        return lireJSON(`/data/${nom}.json`);
    }
    // Charge un fichier de /data/. Renvoie {} si le fichier manque ou est illisible.
    async function charger(nom) {
        if (DONNEES_CMS.includes(nom)) return structuredClone(await (dejaCharges[nom] = dejaCharges[nom] || lireDonneeCMS(nom)));
        if (!NL || !TEXTES_TRADUITS.includes(nom)) return lireJSON(`/data/${nom}.json`);
        const [base, nl] = await Promise.all([lireJSON(`/data/${nom}.json`), lireJSON(`/data/nl/${nom}.json`)]);
        return fusionner(base, nl);
    }

    // Nombre entier positif, que le CMS ait enregistré 135 ou "135". Sinon null.
    function nombre(v) {
        if (v === null || v === undefined || v === "") return null;
        const n = Number(v);
        return Number.isFinite(n) && n >= 0 ? n : null;
    }

    // Crée un élément : el("p", {class: "x"}, "texte", autreElement…)
    function el(tag, attrs, ...enfants) {
        const e = document.createElement(tag);
        for (const [k, v] of Object.entries(attrs || {})) {
            if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v);
        }
        for (const enfant of enfants) {
            if (enfant === null || enfant === undefined) continue;
            e.append(enfant);
        }
        return e;
    }

    // Texte du CMS -> HTML simple et sûr. Règles d'écriture (rappelées dans le CMS) :
    //   - une ligne vide sépare deux paragraphes ;
    //   - un paragraphe qui commence par « ## » devient un intertitre ;
    //   - des lignes qui commencent toutes par « - » forment une liste ;
    //   - une adresse web (https://… ou www.…) devient un lien.
    function avecLiens(texte) {
        const morceaux = [];
        let dernier = 0;
        const motif = /(https?:\/\/[^\s)]+|www\.[^\s)]+)/g;
        for (const m of String(texte).matchAll(motif)) {
            const url = m[0].replace(/[.,;:!?]+$/, "");
            morceaux.push(texte.slice(dernier, m.index));
            morceaux.push(el("a", { href: url.startsWith("http") ? url : `https://${url}`, rel: "noopener" }, url.replace(/^https?:\/\//, "")));
            dernier = m.index + url.length;
        }
        morceaux.push(texte.slice(dernier));
        return morceaux.filter(x => x !== "");
    }
    function paragraphes(conteneur, texte) {
        if (!conteneur || !texte) return;
        const blocs = String(texte).replace(/\r/g, "").split(/\n\s*\n/).map(t => t.trim()).filter(Boolean);
        conteneur.replaceChildren(...blocs.map(bloc => {
            if (bloc.startsWith("## ")) return el("h2", null, bloc.slice(3).trim());
            const lignes = bloc.split("\n").map(l => l.trim()).filter(Boolean);
            if (lignes.every(l => /^[-•]\s/.test(l))) {
                return el("ul", { class: "liste" }, ...lignes.map(l => el("li", null, ...avecLiens(l.replace(/^[-•]\s+/, "")))));
            }
            return el("p", null, ...avecLiens(lignes.join(" ")));
        }));
    }

    // Image servie par le CDN d'images de Netlify (redimensionnée et compressée).
    // En local, ou si le CDN échoue, le fichier d'origine est utilisé.
    function urlImage(src, largeur) {
        if (!src) return "";
        if (/^https?:\/\//.test(src) || src.startsWith("/.netlify/")) return src;
        // Serveur local simple (hors « netlify dev », port 8888) : pas de CDN, on sert le fichier d'origine.
        const local = ["localhost", "127.0.0.1", ""].includes(location.hostname) && location.port !== "8888";
        if (local) return src;
        return `/.netlify/images?url=${encodeURIComponent(src)}&w=${largeur}&q=75`;
    }

    // Largeurs proposées au navigateur (srcset) : il choisit la plus petite suffisante pour
    // l'écran (un téléphone ne télécharge pas la version 2000 px). À garder identique à
    // LARGEURS_IMAGES dans outils/generer_pages.py (préchargement de la photo d'accueil).
    const LARGEURS_IMAGES = [400, 800, 1200, 1600, 2000];
    function srcsetImage(src, largeur) {
        if (urlImage(src, largeur) === src) return ""; // pas de CDN (local, adresse externe)
        const largeurs = LARGEURS_IMAGES.filter(l => l < largeur).concat(largeur);
        return largeurs.map(l => `${urlImage(src, l)} ${l}w`).join(", ");
    }

    // <img> passant par le CDN. Si le CDN échoue, on réessaie avec le fichier d'origine ;
    // si le fichier lui-même manque, `siAbsente` est appelé (pour masquer le bloc).
    // `tailles` = largeur affichée (attribut sizes) ; par défaut au plus `largeur` px.
    function image(src, largeur, alt, classe, siAbsente, tailles) {
        const img = el("img", { alt: alt || "", class: classe, loading: "lazy", decoding: "async" });
        img.addEventListener("error", () => {
            if (img.dataset.origine || urlImage(src, largeur) === src) {
                if (siAbsente) siAbsente(img);
                return;
            }
            img.dataset.origine = "1";
            img.removeAttribute("srcset");
            img.removeAttribute("sizes");
            img.src = src;
        });
        const srcset = srcsetImage(src, largeur);
        if (srcset) {
            img.sizes = tailles || `(max-width: ${largeur}px) 100vw, ${largeur}px`;
            img.srcset = srcset;
        }
        img.src = urlImage(src, largeur);
        return img;
    }

    // Photo décrite dans data/images.json : { "src": "...", "alt": "..." }. null si absente.
    function photo(objet, largeur, classe, siAbsente, tailles) {
        if (!objet || !objet.src) return null;
        return image(objet.src, largeur, legende(objet), classe, siAbsente, tailles);
    }
    // Description d'une photo dans la langue de la page (« alt_nl » en néerlandais).
    function legende(objet) {
        return (NL && objet.alt_nl) || objet.alt || "";
    }

    // Galerie de vignettes ; un clic ouvre la visionneuse. Le bloc `section` est masqué s'il reste vide.
    function galerie(conteneur, liste, section) {
        if (!conteneur) return;
        const photos = (Array.isArray(liste) ? liste : []).filter(p => p && p.src).map(p => ({ src: p.src, alt: legende(p) }));
        const verifier = () => { if (section) section.hidden = conteneur.children.length === 0; };
        conteneur.replaceChildren(...photos.map(p => {
            const bouton = el("button", { type: "button", class: "galerie-item", "aria-label": tr(`Agrandir : ${p.alt || "photo"}`, `Vergroten: ${p.alt || "foto"}`) });
            bouton.dataset.src = p.src;
            bouton.dataset.alt = p.alt || "";
            bouton.append(image(p.src, 700, p.alt, null, () => { bouton.remove(); verifier(); }));
            bouton.addEventListener("click", () => ouvrirVisionneuse(conteneur, bouton));
            return bouton;
        }));
        verifier();
    }

    // --- Visionneuse plein écran (flèches, Échap, glisser sur mobile) ---
    let visionneuse = null;
    function creerVisionneuse() {
        const d = el("dialog", { class: "visionneuse", "aria-label": tr("Photo agrandie", "Vergrote foto") });
        const img = el("img", { alt: "" });
        const legende = el("p", { class: "visionneuse-legende" });
        const fermer = el("button", { type: "button", class: "visionneuse-fermer", "aria-label": tr("Fermer", "Sluiten") }, "×");
        const prec = el("button", { type: "button", class: "visionneuse-prec", "aria-label": tr("Photo précédente", "Vorige foto") }, "‹");
        const suiv = el("button", { type: "button", class: "visionneuse-suiv", "aria-label": tr("Photo suivante", "Volgende foto") }, "›");
        d.append(fermer, el("figure", null, img, legende), prec, suiv); // « Fermer » en premier : il reçoit le focus à l'ouverture
        document.body.append(d);
        const v = { d, img, legende, liste: [], i: 0 };
        v.montrer = (i) => {
            v.i = (i + v.liste.length) % v.liste.length;
            const b = v.liste[v.i];
            img.src = urlImage(b.dataset.src, 2000);
            img.onerror = () => { img.onerror = null; img.src = b.dataset.src; };
            img.alt = b.dataset.alt;
            legende.textContent = `${b.dataset.alt}  ·  ${v.i + 1} / ${v.liste.length}`;
            prec.hidden = suiv.hidden = v.liste.length < 2;
        };
        fermer.addEventListener("click", () => d.close());
        prec.addEventListener("click", () => v.montrer(v.i - 1));
        suiv.addEventListener("click", () => v.montrer(v.i + 1));
        d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
        d.addEventListener("keydown", (e) => {
            if (e.key === "ArrowLeft") v.montrer(v.i - 1);
            if (e.key === "ArrowRight") v.montrer(v.i + 1);
        });
        let x0 = null;
        d.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
        d.addEventListener("touchend", (e) => {
            if (x0 === null) return;
            const dx = e.changedTouches[0].clientX - x0; x0 = null;
            if (Math.abs(dx) > 50) v.montrer(v.i + (dx < 0 ? 1 : -1));
        });
        return v;
    }
    function ouvrirVisionneuse(conteneur, bouton) {
        if (!visionneuse) visionneuse = creerVisionneuse();
        visionneuse.liste = [...conteneur.querySelectorAll(".galerie-item")];
        visionneuse.montrer(visionneuse.liste.indexOf(bouton));
        visionneuse.d.showModal();
    }

    function texteLits(cfg) {
        if (!cfg) return "";
        const d = nombre(cfg.lits_doubles) || 0, s = nombre(cfg.lits_simples) || 0, parts = [];
        if (d) parts.push(tr(`${d} lit${d > 1 ? "s" : ""} double${d > 1 ? "s" : ""}`, `${d} tweepersoonsbed${d > 1 ? "den" : ""}`));
        if (s) parts.push(tr(`${s} lit${s > 1 ? "s" : ""} simple${s > 1 ? "s" : ""}`, `${s} eenpersoonsbed${s > 1 ? "den" : ""}`));
        return parts.join(", ");
    }

    /* --- Saisons (data/tarifs.json, modifiées dans le CMS) ---
       Une saison couvre les nuits de « debut » à « fin » (dernière nuit incluse).
       « chaque_annee » : seuls le jour et le mois comptent, la saison revient tous les ans
       (une saison à cheval sur deux années, comme Noël du 18/12 au 02/01, fonctionne aussi).
       Si plusieurs saisons couvrent la même nuit : une saison datée (une seule année) l'emporte sur
       une saison « chaque année » ; à égalité, la plus bas dans la liste l'emporte. */
    function saisonCouvre(s, jour) {
        const d = dateISO(s.debut), f = dateISO(s.fin);
        if (!d || !f) return false;
        if (!s.chaque_annee) return jour >= d && jour <= f;
        const j = jour.slice(5), a = d.slice(5), b = f.slice(5);
        return a <= b ? j >= a && j <= b : j >= a || j <= b;
    }
    // Saisons qui couvrent cette nuit, de la moins prioritaire à la plus prioritaire.
    function saisonsDuJour(tarifs, jour) {
        const liste = (Array.isArray(tarifs.saisons) ? tarifs.saisons : []).filter(s => s && saisonCouvre(s, jour));
        return [...liste.filter(s => s.chaque_annee), ...liste.filter(s => !s.chaque_annee)];
    }
    /* Prix d'une formule dans un bloc de prix (hors saison ou saison) :
       { nuit: prix d'une nuit en semaine, weekend: nuit du vendredi ou du samedi, semaine: 7 nuits }.
       Un nombre seul (ancien format) vaut pour toutes les nuits. Renvoie null si aucun prix de nuit. */
    function lirePrix(bloc, idOption) {
        const v = bloc && bloc[idOption];
        if (v === null || v === undefined || v === "") return null;
        if (typeof v !== "object") { const n = nombre(v); return n === null ? null : { nuit: n, weekend: n, semaine: null }; }
        const nuit = nombre(v.nuit);
        if (nuit === null) return null;
        const weekend = nombre(v.weekend);
        return { nuit, weekend: weekend !== null ? weekend : nuit, semaine: nombre(v.semaine) };
    }
    function prixSaison(s, idOption) {
        return lirePrix(s.prix && typeof s.prix === "object" ? s.prix : s, idOption);
    }
    // Nuit de week-end = nuit du vendredi au samedi et nuit du samedi au dimanche.
    function estNuitWeekend(jour) {
        const j = new Date(versUTC(jour)).getUTCDay();
        return j === 5 || j === 6;
    }
    // Valeur pour cette nuit : celle de la saison la plus prioritaire qui la renseigne.
    function valeurSaison(tarifs, jour, lire) {
        let v = null;
        for (const s of saisonsDuJour(tarifs, jour)) if (lire(s) !== null) v = lire(s);
        return v;
    }

    // Grille de prix qui s'applique à cette nuit : celle de la saison la plus prioritaire qui donne un
    // prix pour la formule, sinon le hors saison. { nuit, weekend, semaine, source } ou null.
    function grilleNuit(tarifs, idOption, jour) {
        let grille = null, source = "hors-saison";
        for (const s of saisonsDuJour(tarifs, jour)) {
            const p = prixSaison(s, idOption);
            if (p) { grille = p; source = s; }
        }
        if (!grille) grille = lirePrix(tarifs.prix_defaut, idOption);
        return grille ? Object.assign({ source }, grille) : null;
    }
    // Prix d'une nuit (date "AAAA-MM-JJ") pour une option. null si aucun prix n'est renseigné.
    function prixNuit(tarifs, idOption, jour) {
        const g = grilleNuit(tarifs, idOption, jour);
        return g ? (estNuitWeekend(jour) ? g.weekend : g.nuit) : null;
    }
    /* Prix d'un séjour : chaque bloc de 7 nuits passées dans la même grille (même saison) prend le
       prix « semaine » s'il est renseigné ; les autres nuits sont comptées une par une.
       Renvoie { total, semaines } ou null si un prix manque (on n'invente jamais de tarif). */
    function prixSejourDetail(tarifs, idOption, arrivee, nuits) {
        let total = 0, semaines = 0, i = 0;
        while (i < nuits) {
            const jour = ajouterJours(arrivee, i), g = grilleNuit(tarifs, idOption, jour);
            if (!g) return null;
            if (g.semaine !== null && nuits - i >= 7) {
                let memeGrille = true;
                for (let k = 1; k < 7; k++) {
                    const gk = grilleNuit(tarifs, idOption, ajouterJours(arrivee, i + k));
                    if (!gk || gk.source !== g.source) { memeGrille = false; break; }
                }
                if (memeGrille) { total += g.semaine; semaines++; i += 7; continue; }
            }
            total += estNuitWeekend(jour) ? g.weekend : g.nuit;
            i++;
        }
        return { total, semaines };
    }

    // Règles d'une nuit : séjour minimum (saison, sinon règle générale) et arrivée/départ le samedi.
    // « regle » (CMS) : "" = règle générale, "3"… "7" = nuits minimum, "samedi" = arrivée et départ le samedi.
    const regleSaison = s => ({
        samedi: s.regle === "samedi" || s.samedi === true,
        min: nombre(s.regle) !== null ? nombre(s.regle) : nombre(s.min_nuits)
    });
    function regleNuit(tarifs, regles, jour) {
        const min = valeurSaison(tarifs, jour, s => regleSaison(s).min);
        const samedi = saisonsDuJour(tarifs, jour).some(s => regleSaison(s).samedi);
        const base = min !== null ? min : (nombre(regles.min_nuits) || 1);
        // Du samedi au samedi = une semaine au moins : 7 nuits minimum, quoi qu'indique la saison.
        return { min: samedi ? Math.max(base, 7) : base, samedi };
    }

    // Prix de nuit le plus bas de l'option, toutes saisons confondues (pour « à partir de »).
    function prixMini(tarifs, idOption) {
        const grilles = [lirePrix(tarifs.prix_defaut, idOption)];
        for (const s of Array.isArray(tarifs.saisons) ? tarifs.saisons : []) if (s) grilles.push(prixSaison(s, idOption));
        const valides = grilles.filter(Boolean).flatMap(g => [g.nuit, g.weekend]).filter(p => p > 0);
        return valides.length ? Math.min(...valides) : null;
    }

    // --- Dates : tout est manipulé en texte "AAAA-MM-JJ", sans fuseau horaire. ---
    function dateISO(v) {
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || ""));
        return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
    }
    function versUTC(iso) {
        const [a, m, j] = iso.split("-").map(Number);
        return Date.UTC(a, m - 1, j);
    }
    function ajouterJours(iso, n) {
        return new Date(versUTC(iso) + n * 86400000).toISOString().slice(0, 10);
    }
    function nbNuits(arrivee, depart) {
        return Math.round((versUTC(depart) - versUTC(arrivee)) / 86400000);
    }
    function aujourdhui() {
        const d = new Date(), p = n => String(n).padStart(2, "0");
        return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    }
    // Date en toutes lettres dans la langue de la page : « 1er mars 2027 » / « 1 maart 2027 ».
    function dateFR(iso, options) {
        const texte = new Date(versUTC(iso)).toLocaleDateString(tr("fr-FR", "nl-NL"),
            Object.assign({ timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }, options));
        return NL ? texte : texte.replace(/^1 /, "1er ").replace(/ 1 /, " 1er ");
    }

    // --- Formulaires (demande de réservation, contact) ---
    // Téléphone : 9 à 15 chiffres, avec +, espaces, points, tirets ou parenthèses. Vide accepté
    // (le champ « required » s'en charge). E-mail : un « @ » et un domaine avec un point.
    function brancherVerifications(form) {
        const tel = form.querySelector('input[type="tel"]'), mail = form.querySelector('input[type="email"]');
        const verifier = () => {
            if (tel) {
                const v = tel.value.trim(), n = v.replace(/\D/g, "").length;
                tel.setCustomValidity(!v ? "" : !/^[+0-9 ().\-/]+$/.test(v) || n < 9 || n > 15
                    ? tr("Numéro de téléphone invalide : par exemple 06 12 34 56 78 ou +32 470 12 34 56.",
                         "Ongeldig telefoonnummer, bijvoorbeeld +31 6 12345678 of +32 470 12 34 56.") : "");
            }
            if (mail) {
                const v = mail.value.trim();
                mail.setCustomValidity(!v || /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(v) ? "" : tr("Adresse e-mail invalide : par exemple prenom.nom@exemple.fr.", "Ongeldig e-mailadres, bijvoorbeeld naam@voorbeeld.nl."));
            }
        };
        if (tel) tel.addEventListener("input", verifier);
        if (mail) mail.addEventListener("input", verifier);
        return () => { verifier(); return form.reportValidity(); };
    }
    // Envoi à Netlify Forms (le formulaire doit avoir data-netlify="true" dans le HTML).
    async function envoyerNetlify(form) {
        const reponse = await fetch("/", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams(new FormData(form)).toString()
        });
        if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
    }

    window.Costoliers = {
        LANGUE, NL, tr, nuits, personnes, legende,
        OPTIONS, EQUIPEMENTS, charger, nombre, el, paragraphes, urlImage, image, photo, galerie, texteLits, brancherVerifications, envoyerNetlify,
        prixNuit, prixSejourDetail, prixMini, saisonCouvre, regleNuit, regleSaison, dateISO, ajouterJours, nbNuits, aujourdhui, dateFR
    };

    // --- Pied de page : moyens de paiement acceptés (data/site.json, hors CMS) ---
    const PAIEMENTS = [
        ["virement", tr("Virement bancaire", "Bankoverschrijving")],
        ["cheques_vacances", tr("Chèques-Vacances ANCV", "Chèques-Vacances (ANCV)")],
        ["carte", tr("Carte Visa / Mastercard", "Visa / Mastercard")]
    ];
    document.addEventListener("DOMContentLoaded", async () => {
        const liste = document.getElementById("pied-paiements");
        if (!liste) return;
        const site = await charger("site");
        const choisis = PAIEMENTS.filter(([cle]) => (site.paiements || {})[cle] === true);
        if (choisis.length) liste.replaceChildren(...choisis.map(([, texte]) => el("li", null, texte)));
    });

    // --- Menu mobile ---
    document.addEventListener("DOMContentLoaded", () => {
        const bouton = document.querySelector(".menu-toggle");
        const menu = document.getElementById("menu");
        if (!bouton || !menu) return;
        bouton.addEventListener("click", () => {
            const ouvert = menu.classList.toggle("ouvert");
            bouton.setAttribute("aria-expanded", String(ouvert));
        });
    });
})();
