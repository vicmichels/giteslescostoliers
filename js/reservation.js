/* Page Réservation : les 4 formules, recherche par dates, puis renvoi vers la page du logement
   (formule, dates et personnes préremplies) où se fait la demande. */
document.addEventListener("DOMContentLoaded", async () => {
    "use strict";
    const C = window.Costoliers;
    const tr = C.tr;
    const $ = id => document.getElementById(id);

    const form = $("form-recherche");
    if (!form) return;
    const inputArrivee = $("date-arrivee"), inputDepart = $("date-depart");
    const zoneErreur = $("message-erreur"), liste = $("resultats-liste"), entete = $("results-header");

    // Bornes des champs de date
    inputArrivee.min = C.aujourdhui();
    inputDepart.min = C.ajouterJours(C.aujourdhui(), 1);
    // Après le choix de l'arrivée, le départ ne peut pas être avant le lendemain.
    inputArrivee.addEventListener("change", () => {
        if (!inputArrivee.value) return;
        const lendemain = C.ajouterJours(inputArrivee.value, 1);
        inputDepart.min = lendemain;
        if (inputDepart.value && inputDepart.value < lendemain) inputDepart.value = "";
    });

    const [tarifs, regles, provence, alpes, images] = await Promise.all(
        ["tarifs", "regles", "provence", "alpes", "images"].map(C.charger)
    );
    const pages = { provence, alpes };
    const email = "info@giteslescostoliers.com";

    const S = await window.Sejour.charger();

    // Adresse de la page du logement, avec la formule, les dates et le nombre de personnes préremplis.
    function lienReservation(option, sejour) {
        const p = new URLSearchParams({ formule: option.id });
        if (sejour && sejour.arrivee) { p.set("arrivee", sejour.arrivee); p.set("depart", sejour.depart); }
        if (sejour && sejour.hotes) p.set("personnes", String(sejour.hotes));
        return `${option.lien}?${p.toString()}#reserver`;
    }

    function erreur(message) {
        zoneErreur.textContent = message;
        zoneErreur.hidden = false;
    }

    // Carte d'une formule. Sans séjour (sejour = null) : catalogue, avec le prix « à partir de ».
    // Avec un séjour { arrivee, depart, nuits, hotes } : résultat de recherche, avec le prix total.
    function carte(option, sejour) {
        const page = pages[option.page] || {};
        const cfg = (page.configurations && page.configurations[option.config]) || {};
        const titre = cfg.nom || page.titre || option.id;

        const details = [tr(`${C.nombre(cfg.capacite) || option.capacite} personnes max`, `max. ${C.nombre(cfg.capacite) || option.capacite} personen`), cfg.surface, C.texteLits(cfg)]
            .filter(Boolean).join(" · ");
        const equip = page.equipements || {};
        const atouts = C.EQUIPEMENTS.filter(([cle]) => equip[cle] === true).map(([, label]) => label).slice(0, 6).join(", ");

        const sansPhoto = () => C.el("div", { class: "resultat-photo sans-photo" }, tr("Photo à venir", "Foto volgt"));
        const vignette = C.photo((images[option.page] || {}).principale, 600, "resultat-photo",
            img => img.replaceWith(sansPhoto())) || sansPhoto();

        let blocPrix;
        if (!sejour) {
            const mini = C.prixMini(tarifs, option.id);
            const choisir = C.el("button", { type: "button", class: "btn" }, tr("Choisir mes dates", "Kies mijn data"));
            choisir.addEventListener("click", () => S.ouvrirCalendrier(option, {
                titre,
                debut: inputArrivee.value, fin: inputDepart.value,
                surValider: (arrivee, depart) => {
                    const hotes = Math.min(Number($("nb-hotes").value) || 2, C.nombre(cfg.capacite) || option.capacite);
                    location.href = lienReservation(option, { arrivee, depart, hotes });
                }
            }));
            blocPrix = C.el("div", { class: "resultat-prix" },
                mini !== null
                    ? C.el("p", { class: "prix-total" }, C.el("small", null, tr("à partir de ", "vanaf ")), `${mini} €`)
                    : C.el("p", { class: "prix-total sur-demande" }, tr("Tarif sur demande", "Prijs op aanvraag")),
                mini !== null ? C.el("p", { class: "prix-detail" }, tr("la nuit, selon la saison", "per nacht, afhankelijk van het seizoen")) : null,
                choisir
            );
        } else {
            const { arrivee, nuits } = sejour;
            const total = S.prixSejour(option, arrivee, nuits);
            blocPrix = C.el("div", { class: "resultat-prix" },
                total !== null
                    ? C.el("p", { class: "prix-total" }, `${total} €`)
                    : C.el("p", { class: "prix-total sur-demande" }, tr("Tarif sur demande", "Prijs op aanvraag")),
                total !== null
                    ? C.el("p", { class: "prix-detail" }, tr(`${C.nuits(nuits)}, soit ${Math.round(total / nuits)} € par nuit`,
                                                             `${C.nuits(nuits)}, gemiddeld ${Math.round(total / nuits)} € per nacht`))
                    : null,
                C.el("a", { href: lienReservation(option, sejour), class: "btn" }, tr("Réserver", "Reserveren"))
            );
        }

        return C.el("article", { class: "resultat" },
            vignette,
            C.el("div", { class: "resultat-texte" },
                C.el("h2", null, titre),
                C.el("p", { class: "resultat-details" }, details),
                atouts ? C.el("p", { class: "resultat-atouts" }, atouts) : null,
                C.el("a", { href: option.lien }, tr("Voir le logement", "Bekijk de accommodatie"))
            ),
            blocPrix
        );
    }

    // Catalogue des 4 formules, affiché tant qu'aucune recherche n'est faite.
    const catalogue = $("catalogue");
    function afficherCatalogue() {
        $("catalogue-liste").replaceChildren(...C.OPTIONS.map(o => carte(o, null)));
        catalogue.hidden = false;
    }
    afficherCatalogue();

    form.addEventListener("submit", (e) => {
        e.preventDefault();
        zoneErreur.hidden = true;
        entete.hidden = true;
        liste.hidden = true;
        liste.replaceChildren();

        const arrivee = C.dateISO(inputArrivee.value), depart = C.dateISO(inputDepart.value);
        const hotes = parseInt($("nb-hotes").value, 10);
        if (!arrivee || !depart) return erreur(tr("Merci d'indiquer une date d'arrivée et une date de départ.", "Vul een aankomst- en vertrekdatum in."));
        if (arrivee < C.aujourdhui()) return erreur(tr("La date d'arrivée est déjà passée.", "De aankomstdatum ligt in het verleden."));
        const nuits = C.nbNuits(arrivee, depart);
        if (nuits < 1) return erreur(tr("La date de départ doit être après la date d'arrivée.", "De vertrekdatum moet na de aankomstdatum liggen."));

        const assezGrandes = C.OPTIONS.filter(o => {
            const cfg = ((pages[o.page] || {}).configurations || {})[o.config] || {};
            return hotes <= (C.nombre(cfg.capacite) || o.capacite);
        });
        if (!assezGrandes.length) return erreur(tr("Aucun logement ne peut accueillir autant de personnes.", "Geen enkele accommodatie biedt plaats aan zoveel personen."));
        // Règles de durée (séjour minimum, samedi au samedi) : les mêmes pour tous les logements.
        const regleDuree = S.verifier({ conflits: [] }, arrivee, depart);
        if (regleDuree) return erreur(regleDuree);
        const libres = assezGrandes.filter(o => !S.verifier(o, arrivee, depart));
        if (!libres.length) return erreur(tr("Aucun logement n'est disponible pour ces dates et ce nombre de personnes.", "Er is geen accommodatie beschikbaar voor deze data en dit aantal personen."));

        $("texte-resultat").textContent =
            tr(`Du ${C.dateFR(arrivee)} au ${C.dateFR(depart)}`, `Van ${C.dateFR(arrivee)} tot ${C.dateFR(depart)}`) +
            ` · ${C.nuits(nuits)} · ${C.personnes(hotes)}`;
        entete.hidden = false;
        liste.append(...libres.map(o => carte(o, { arrivee, depart, nuits, hotes })));
        liste.hidden = false;
        catalogue.hidden = true;
    });

    $("effacer").addEventListener("click", () => {
        form.reset();
        zoneErreur.hidden = true; entete.hidden = true; liste.hidden = true;
        liste.replaceChildren();
        catalogue.hidden = false;
    });

    // « Bon à savoir » : séjour minimum, horaires et frais (data/regles.json et saisons de data/tarifs.json)
    S.remplirConditions($("conditions"), true);
    const lienMail = $("contact-email");
    lienMail.textContent = email;
    lienMail.href = `mailto:${email}`;
});
