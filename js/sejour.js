/* Calculs de séjour communs à la page Réservation et aux pages des logements :
   disponibilités (data/calendrier.json), séjour minimum et frais (data/regles.json),
   prix nuit par nuit (data/tarifs.json), et le calendrier en fenêtre.
   Utilisation : const S = await window.Sejour.charger(); */
(function () {
    "use strict";
    const C = window.Costoliers;
    let promesse = null;

    window.Sejour = { charger: () => (promesse = promesse || initialiser()) };

    async function initialiser() {
    const [tarifs, calendrier, regles] = await Promise.all(["tarifs", "calendrier", "regles"].map(C.charger));
    const blocages = (Array.isArray(calendrier.dates_bloquees) ? calendrier.dates_bloquees : [])
        .map(b => ({ logement: b.logement, debut: C.dateISO(b.debut), fin: C.dateISO(b.fin) }))
        .filter(b => b.logement && b.debut && b.fin);

    // Séjour minimum le reste de l'année (règle générale, data/regles.json).
    function minNuits() {
        return C.nombre(regles.min_nuits) || 1;
    }
    // Règles de la nuit qui commence ce jour-là (saisons de data/tarifs.json), mises en cache.
    const cacheRegles = new Map();
    function regle(jour) {
        if (!cacheRegles.has(jour)) cacheRegles.set(jour, C.regleNuit(tarifs, regles, jour));
        return cacheRegles.get(jour);
    }
    const estSamedi = jour => new Date(jour + "T00:00:00Z").getUTCDay() === 6;

    // Une option est indisponible si elle-même, ou une option qui partage ses murs, est louée.
    // Le jour de départ d'un séjour peut être le jour d'arrivée du suivant.
    function estLibre(option, arrivee, depart) {
        return !blocages.some(b => option.conflits.includes(b.logement) && arrivee < b.fin && depart > b.debut);
    }

    // Prix des nuits (semaine / week-end, forfait 7 nuits). null si un prix manque (on n'invente jamais de tarif).
    function prixSejour(option, arrivee, nuits) {
        const d = C.prixSejourDetail(tarifs, option.id, arrivee, nuits);
        return d ? d.total : null;
    }

    // Supplément animal : un montant dans le CMS, ou vide = prix sur demande.
    const prixAnimal = C.nombre(regles.animal) || 0;

    // Détail complet d'un séjour : nuits + ménage + animal ; caution à part (restituée).
    // animalSurDemande : un animal est annoncé mais son prix est fixé au cas par cas.
    function devis(option, arrivee, depart, avecAnimal) {
        const nuits = C.nbNuits(arrivee, depart);
        const detail = C.prixSejourDetail(tarifs, option.id, arrivee, nuits);
        const prixNuits = detail ? detail.total : null;
        const menage = C.nombre(regles.menage) || 0;
        const animal = avecAnimal ? prixAnimal : 0;
        return {
            nuits, prixNuits, semaines: detail ? detail.semaines : 0, menage, animal, animalSurDemande: avecAnimal && !prixAnimal,
            total: prixNuits === null ? null : prixNuits + menage + animal,
            caution: C.nombre(regles.caution) || 0
        };
    }

    /* Vérifie un séjour. Renvoie null s'il est possible, sinon un message pour le visiteur.
       - aucune nuit déjà louée ;
       - séjour minimum : le plus exigeant parmi les nuits du séjour (ex. 3 nuits à Noël) ;
       - si une nuit tombe dans une saison « du samedi au samedi » : arrivée et départ un samedi. */
    function verifier(option, arrivee, depart) {
        if (!arrivee || !depart || depart <= arrivee) return tr("La date de départ doit être après la date d'arrivée.", "De vertrekdatum moet na de aankomstdatum liggen.");
        if (arrivee < C.aujourdhui()) return tr("La date d'arrivée est déjà passée.", "De aankomstdatum ligt in het verleden.");
        const n = C.nbNuits(arrivee, depart);
        let min = 0;
        for (let i = 0; i < n; i++) {
            const r = regle(C.ajouterJours(arrivee, i));
            if (r.min > min) min = r.min;
        }
        // Saison « samedi » : une arrivée PENDANT la saison se fait un samedi, un départ PENDANT la saison aussi.
        // On peut donc arriver un mardi de juin et repartir le 2e samedi de juillet.
        const arriveeEnSaison = regle(arrivee).samedi, departEnSaison = regle(C.ajouterJours(depart, -1)).samedi;
        if ((arriveeEnSaison && !estSamedi(arrivee)) || (departEnSaison && !estSamedi(depart)))
            return tr("Pendant l'été, les arrivées et les départs se font le samedi.", "In de zomer zijn aankomst en vertrek op zaterdag.");
        if (n < min) return tr(`À ces dates, le séjour minimum est de ${C.nuits(min)}.`, `Op deze data is het minimale verblijf ${C.nuits(min)}.`);
        if (!estLibre(option, arrivee, depart)) return tr("Ces dates ne sont pas disponibles.", "Deze data zijn niet beschikbaar.");
        return null;
    }

    /* Règles saisonnières à afficher (séjour minimum ou samedi au samedi), prochaine occurrence :
       [{ debut, fin, texte }] triées par date. fin = dernière nuit. */
    function reglesSaisons() {
        const auj = C.aujourdhui(), annee = Number(auj.slice(0, 4)), base = minNuits(), brut = [];
        for (const s of Array.isArray(tarifs.saisons) ? tarifs.saisons : []) {
            if (!s) continue;
            const { min, samedi } = C.regleSaison(s);
            let d = C.dateISO(s.debut), f = C.dateISO(s.fin);
            // Seules les périodes plus strictes que la règle générale sont affichées.
            if (!d || !f || (!samedi && !(min > base))) continue;
            if (s.chaque_annee) {
                for (const a of [annee - 1, annee, annee + 1]) {
                    const dd = `${a}${d.slice(4)}`, ff = `${f.slice(5) < d.slice(5) ? a + 1 : a}${f.slice(4)}`;
                    if (ff >= auj) { d = dd; f = ff; break; }
                }
            }
            if (f < auj) continue;
            brut.push({ debut: d, fin: f, samedi, min: samedi ? Math.max(min || 0, 7) : min });
        }
        // Saisons qui se suivent avec la même règle (ex. début, cœur et fin de l'été) : une seule période.
        brut.sort((x, y) => x.debut < y.debut ? -1 : 1);
        const fusion = [];
        for (const r of brut) {
            const der = fusion[fusion.length - 1];
            if (der && der.samedi === r.samedi && der.min === r.min && r.debut <= C.ajouterJours(der.fin, 1)) {
                if (r.fin > der.fin) der.fin = r.fin;
            } else fusion.push({ ...r });
        }
        const court = iso => C.dateFR(iso, { year: undefined, month: "short" });
        return fusion.map(({ debut: d, fin: f, samedi, min }) => {
            const regleTexte = samedi
                ? tr(`arrivée et départ le samedi (${C.nuits(min)} minimum)`, `aankomst en vertrek op zaterdag (minimaal ${C.nuits(min)})`)
                : tr(`${C.nuits(min)} minimum`, `minimaal ${C.nuits(min)}`);
            const periode = tr(`Du ${C.dateFR(d, { year: undefined })} au ${C.dateFR(f, { year: undefined })}`,
                               `Van ${C.dateFR(d, { year: undefined })} tot ${C.dateFR(f, { year: undefined })}`);
            return { debut: d, fin: f, texte: `${periode}${tr(" : ", ": ")}${regleTexte}`,
                     dates: `${court(d)} → ${court(f)}`,
                     regleCourte: samedi ? tr("du samedi au samedi", "zaterdag tot zaterdag") : tr(`${C.nuits(min)} min.`, `min. ${C.nuits(min)}`) };
        });
    }
    // Phrase complète des règles de durée, pour les encadrés « conditions ».
    function texteSejourMinimum() {
        const base = tr(`Séjour minimum : ${C.nuits(minNuits())}`, `Minimaal verblijf: ${C.nuits(minNuits())}`);
        const saisons = reglesSaisons().map(r => r.texte);
        return saisons.length ? [base + tr(" (sauf périodes ci-dessous)", " (behalve onderstaande periodes)"), ...saisons] : [base];
    }

    /* Encadré des conditions (pages logement et page Réservation) : une ligne par information,
       libellé à gauche et valeur à droite ; les périodes spéciales sous le séjour minimum. */
    function remplirConditions(ul, avecHoraires) {
        const el = C.el, lignes = [];
        const ligne = (libelle, valeur, classe) => el("li", { class: `info-ligne ${classe || ""}` },
            el("span", { class: "info-libelle" }, libelle), el("strong", null, valeur));
        const duree = ligne(tr("Séjour minimum", "Minimaal verblijf"), C.nuits(minNuits()), "info-duree");
        const saisons = reglesSaisons();
        if (saisons.length) duree.append(el("ul", { class: "info-saisons" }, ...saisons.map(r =>
            el("li", null, el("span", { class: "info-dates" }, r.dates), el("span", null, r.regleCourte)))));
        lignes.push(duree);
        if (avecHoraires) {
            lignes.push(ligne(tr("Arrivée", "Aankomst"), tr("16 h – 18 h", "16.00 – 18.00 uur")));
            lignes.push(ligne(tr("Départ", "Vertrek"), tr("9 h – 10 h", "9.00 – 10.00 uur")));
        }
        if (C.nombre(regles.menage)) lignes.push(ligne(tr("Ménage de fin de séjour", "Eindschoonmaak"), `${C.nombre(regles.menage)} €`));
        if (C.nombre(regles.caution)) lignes.push(ligne(tr("Caution (restituée)", "Borg (terugbetaald)"), `${C.nombre(regles.caution)} €`));
        lignes.push(ligne(tr("Animal", "Huisdier"), prixAnimal ? tr(`${prixAnimal} € / séjour`, `${prixAnimal} € / verblijf`) : tr("sur demande", "op aanvraag")));
        lignes.push(el("li", { class: "info-note" }, tr("Taxe de séjour en supplément.", "Exclusief toeristenbelasting.")));
        ul.classList.add("infos-sejour");
        ul.classList.remove("liste");
        ul.replaceChildren(...lignes);
    }

    /* ---------- Calendrier en fenêtre, pour une formule donnée ----------
       Les nuits déjà louées (pour cette formule ou un logement qui partage ses murs) sont grisées.
       Deux clics dans n'importe quel ordre (voir « choisir »). Le prix s'affiche en direct. */
    const tr = C.tr;
    const MOIS = C.NL
        ? ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"]
        : ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
    const JOURS = C.NL ? ["M", "D", "W", "D", "V", "Z", "Z"] : ["L", "M", "M", "J", "V", "S", "D"];
    let cal = null;

    function nuitLibre(option, jour) {
        return jour >= C.aujourdhui() && estLibre(option, jour, C.ajouterJours(jour, 1));
    }
    // Nombre de nuits libres consécutives à partir de « jour » (plafonné à « max »).
    function nuitsLibresDepuis(option, jour, max) {
        let n = 0;
        while (n < max && nuitLibre(option, C.ajouterJours(jour, n))) n++;
        return n;
    }

    function creerCalendrier() {
        const d = C.el("dialog", { class: "calendrier", "aria-labelledby": "cal-titre" });
        d.innerHTML = `
            <div class="cal-entete">
                <h2 id="cal-titre">${tr("Choisissez vos dates", "Kies uw data")}</h2>
                <button type="button" class="cal-fermer" aria-label="${tr("Fermer", "Sluiten")}">×</button>
            </div>
            <p class="cal-formule"></p>
            <p class="cal-regles" hidden></p>
            <div class="cal-nav">
                <button type="button" class="cal-prec" aria-label="${tr("Mois précédent", "Vorige maand")}">‹</button>
                <button type="button" class="cal-suiv" aria-label="${tr("Mois suivant", "Volgende maand")}">›</button>
            </div>
            <div class="cal-mois"></div>
            <p class="cal-consigne" aria-live="polite"></p>
            <p class="cal-legende"><span class="leg"><span class="pastille libre"></span> ${tr("disponible", "beschikbaar")}</span> <span class="leg"><span class="pastille occupe"></span> ${tr("déjà loué", "al verhuurd")}</span></p>
            <div class="cal-pied">
                <p class="cal-resume" aria-live="polite"></p>
                <div class="cal-boutons">
                    <button type="button" class="lien cal-effacer">${tr("Effacer", "Wissen")}</button>
                    <button type="button" class="btn cal-valider">${tr("Valider ces dates", "Deze data bevestigen")}</button>
                </div>
            </div>`;
        document.body.append(d);
        const c = { d, option: null, debut: null, fin: null, mois: null };
        d.querySelector(".cal-fermer").addEventListener("click", () => d.close());
        d.addEventListener("click", e => { if (e.target === d) d.close(); });
        d.querySelector(".cal-prec").addEventListener("click", () => { c.mois = decalerMois(c.mois, -1); dessiner(); });
        d.querySelector(".cal-suiv").addEventListener("click", () => { c.mois = decalerMois(c.mois, 1); dessiner(); });
        d.querySelector(".cal-effacer").addEventListener("click", () => { c.debut = c.fin = c.premier = null; dessiner(); });
        d.querySelector(".cal-valider").addEventListener("click", valider);
        d.querySelector(".cal-mois").addEventListener("click", e => {
            const b = e.target.closest("button[data-jour]");
            if (!b || b.disabled) return;
            if (b.classList.contains("impossible")) expliquer(b.dataset.jour);
            else choisir(b.dataset.jour);
        });
        return c;
    }
    function decalerMois(iso, n) {
        const [a, m] = iso.split("-").map(Number);
        const t = new Date(Date.UTC(a, m - 1 + n, 1));
        return t.toISOString().slice(0, 7) + "-01";
    }

    // options : { debut, fin, surValider(debut, fin) }
    function ouvrirCalendrier(option, options = {}) {
        if (!cal) cal = creerCalendrier();
        cal.option = option;
        cal.surValider = options.surValider || (() => {});
        // Dates déjà choisies : conservées seulement si elles restent possibles pour ce logement.
        const d = C.dateISO(options.debut), f = C.dateISO(options.fin);
        const ok = d && f && !verifier(option, d, f);
        cal.debut = ok ? d : null;
        cal.fin = ok ? f : null;
        cal.premier = null;
        cal.mois = (cal.debut || C.aujourdhui()).slice(0, 7) + "-01";
        cal.d.querySelector(".cal-formule").textContent =
            `${options.titre || ""}${options.titre ? " · " : ""}${tr("séjour minimum", "minimaal verblijf")} ${C.nuits(minNuits())}`;
        const lignes = reglesSaisons().slice(0, 3).map(r => r.texte);
        const zoneRegles = cal.d.querySelector(".cal-regles");
        zoneRegles.textContent = lignes.join(" · ");
        zoneRegles.hidden = !lignes.length;
        dessiner();
        cal.d.showModal();
    }

    // Sélection en deux clics, dans n'importe quel ordre :
    //   1er clic : une date (en vert) ;
    //   2e clic : la deuxième date ; la plus tôt devient l'arrivée, la plus tard le départ ;
    //   3e clic : tout est effacé et ce clic compte comme un nouveau 1er clic.
    // Un séjour est valable s'il passe toutes les vérifications (voir « verifier »).
    function sejourValable(o, a, b) {
        return !!a && !!b && a < b && !verifier(o, a, b);
    }
    // Une date peut servir de premier clic si elle peut être l'arrivée ou le départ d'un séjour valable
    // (cherché jusqu'à 4 semaines, assez pour toutes les règles : samedi au samedi, minimum par saison).
    const DUREE_MAX_TESTEE = 28;
    function premierClicPossible(o, jour) {
        if (jour < C.aujourdhui()) return false;
        for (let n = 1; n <= DUREE_MAX_TESTEE; n++) {
            if (sejourValable(o, jour, C.ajouterJours(jour, n)) || sejourValable(o, C.ajouterJours(jour, -n), jour)) return true;
        }
        return false;
    }
    function choisir(jour) {
        const o = cal.option;
        if (cal.debut && cal.fin) { cal.debut = cal.fin = null; }          // 3e clic : on repart de zéro
        if (!cal.premier) {
            cal.premier = jour;
        } else if (jour === cal.premier) {
            cal.premier = null;                                              // re-clic : désélection
        } else {
            const [a, b] = jour < cal.premier ? [jour, cal.premier] : [cal.premier, jour];
            if (sejourValable(o, a, b)) { cal.debut = a; cal.fin = b; cal.premier = null; }
        }
        dessiner();
    }

    // Clic sur un jour grisé : on explique pourquoi il n'est pas possible, sans rien changer.
    function expliquer(jour) {
        const samedi = regle(jour).samedi || regle(C.ajouterJours(jour, -1)).samedi;   // arrivée ou départ pendant la saison
        const consigne = cal.d.querySelector(".cal-consigne");
        consigne.textContent = samedi && !estSamedi(jour)
            ? tr("Pendant l'été, les arrivées et les départs se font uniquement le samedi.",
                 "In de zomer zijn aankomst en vertrek alleen op zaterdag mogelijk.")
            : cal.premier
                ? tr("Avec la date déjà choisie, ce séjour n'est pas possible (séjour minimum ou dates déjà louées).",
                     "Met de gekozen datum is dit verblijf niet mogelijk (minimaal verblijf of al verhuurde data).")
                : tr("Pas d'arrivée ni de départ possible ce jour-là (séjour minimum ou dates déjà louées autour).",
                     "Op deze dag is geen aankomst of vertrek mogelijk (minimaal verblijf of al verhuurde data).");
        consigne.classList.add("alerte");
    }

    function dessiner() {
        const o = cal.option, zone = cal.d.querySelector(".cal-mois");
        const premierMois = C.aujourdhui().slice(0, 7) + "-01";
        cal.d.querySelector(".cal-prec").disabled = cal.mois <= premierMois;
        cal.d.querySelector(".cal-suiv").disabled = cal.mois >= decalerMois(premierMois, 23);
        zone.replaceChildren(...[0, 1].map(k => {
            const debutMois = decalerMois(cal.mois, k);
            const [a, m] = debutMois.split("-").map(Number);
            const nbJours = new Date(Date.UTC(a, m, 0)).getUTCDate();
            const decalage = (new Date(Date.UTC(a, m - 1, 1)).getUTCDay() + 6) % 7; // lundi en premier
            const grille = C.el("div", { class: "cal-grille" },
                ...JOURS.map(j => C.el("span", { class: "cal-jsem", "aria-hidden": "true" }, j)));
            for (let i = 0; i < decalage; i++) grille.append(C.el("span"));
            for (let j = 1; j <= nbJours; j++) {
                const jour = `${debutMois.slice(0, 8)}${String(j).padStart(2, "0")}`;
                const libre = nuitLibre(o, jour);
                const dansSejour = cal.debut && cal.fin && jour > cal.debut && jour < cal.fin;
                const cliquable = cal.premier
                    ? jour === cal.premier || sejourValable(o, ...(jour < cal.premier ? [jour, cal.premier] : [cal.premier, jour]))
                    : premierClicPossible(o, jour);
                const passe = jour < C.aujourdhui();
                // Jour libre mais qui ne peut pas être une arrivée ou un départ (règle de la saison,
                // séjour minimum) : affiché en gris clair, un clic explique pourquoi.
                const impossible = !passe && !cliquable && libre;
                const samediSaison = cliquable && estSamedi(jour) && (regle(jour).samedi || regle(C.ajouterJours(jour, -1)).samedi);
                const classes = ["cal-jour", passe ? "passe" : libre ? "libre" : "occupe", impossible ? "impossible" : "", samediSaison ? "samedi" : "",
                    jour === cal.debut || jour === cal.premier ? "debut" : "", jour === cal.fin ? "fin" : "", dansSejour ? "dans-sejour" : "",
                    jour === C.aujourdhui() ? "aujourdhui" : ""].filter(Boolean).join(" ");
                grille.append(C.el("button", {
                    type: "button", class: classes, "data-jour": jour, disabled: !cliquable && !impossible,
                    "aria-disabled": impossible ? "true" : null,
                    "aria-label": C.dateFR(jour, { weekday: "long" }) + (passe || libre ? "" : tr(", déjà loué", ", al verhuurd"))
                        + (impossible ? tr(", arrivée ou départ impossible", ", geen aankomst of vertrek mogelijk") : ""),
                    "aria-pressed": String(jour === cal.debut || jour === cal.fin || jour === cal.premier)
                }, String(j)));
            }
            return C.el("div", { class: "cal-un-mois" }, C.el("h3", null, `${MOIS[m - 1]} ${a}`), grille);
        }));
        const resume = cal.d.querySelector(".cal-resume");
        const valider = cal.d.querySelector(".cal-valider");
        const consigne = cal.d.querySelector(".cal-consigne");
        consigne.classList.remove("alerte");
        // Après le 1er clic : rappel des règles de la période (nuit qui commence ou qui finit ce jour-là).
        const rApres = cal.premier && regle(cal.premier), rAvant = cal.premier && regle(C.ajouterJours(cal.premier, -1));
        const samediIci = cal.premier && (rApres.samedi || rAvant.samedi);
        const minIci = cal.premier && Math.max(rApres.min, rAvant.min);
        consigne.textContent = cal.premier
            ? (samediIci
                ? tr("Cliquez sur l'autre date. Pendant l'été, les arrivées et les départs se font le samedi.",
                     "Klik op de andere datum. In de zomer zijn aankomst en vertrek op zaterdag.")
                : tr(`Cliquez sur l'autre date de votre séjour (minimum ${C.nuits(minIci)}).`,
                     `Klik op de andere datum van uw verblijf (minimaal ${C.nuits(minIci)}).`))
            : cal.debut ? tr("Pour changer, cliquez sur une nouvelle date.", "Klik op een nieuwe datum om te wijzigen.")
            : tr("Cliquez sur la date d'arrivée ou de départ. Les dates en gris ne sont pas possibles.",
                 "Klik op de aankomst- of vertrekdatum. Grijze data zijn niet mogelijk.");
        valider.disabled = !(cal.debut && cal.fin);
        if (cal.debut && cal.fin) {
            const n = C.nbNuits(cal.debut, cal.fin), total = prixSejour(o, cal.debut, n);
            resume.replaceChildren(
                C.el("strong", null, tr(`Du ${C.dateFR(cal.debut, { year: undefined })} au ${C.dateFR(cal.fin, { year: undefined })}`,
                                        `Van ${C.dateFR(cal.debut, { year: undefined })} tot ${C.dateFR(cal.fin, { year: undefined })}`)),
                ` · ${C.nuits(n)}`,
                total !== null ? C.el("span", { class: "cal-total" }, ` · ${total} €`) : tr(" · tarif sur demande", " · prijs op aanvraag"));
        } else if (cal.premier) {
            resume.replaceChildren(C.el("strong", null, C.dateFR(cal.premier, { weekday: "long", year: undefined })));
        } else {
            resume.textContent = "";
        }
    }

    function valider() {
        const debut = cal.debut, fin = cal.fin;
        cal.d.close();
        cal.surValider(debut, fin);
    }

    return { tarifs, regles, blocages, minNuits, estLibre, prixSejour, devis, verifier, reglesSaisons, texteSejourMinimum, remplirConditions,
             prixAnimal, ouvrirCalendrier, nuitsLibresDepuis };
    }
})();
