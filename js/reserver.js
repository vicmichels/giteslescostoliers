/* Encadré « Réserver » des pages logement, et fenêtre de demande.
   - Choix de la formule (ex. partie du gîte / gîte entier), des dates (calendrier) et du nombre de personnes.
   - Détail du prix en direct (nuits, ménage, animal ; caution et taxe de séjour indiquées à part).
   - « Demander à réserver » ouvre la fenêtre de coordonnées ; l'envoi passe par Netlify Forms,
     qui transmet la demande par e-mail (notification à régler dans Netlify, voir README).
   - L'adresse peut préremplir l'encadré : ?formule=provence_8&arrivee=2027-07-10&depart=2027-07-17&personnes=6 */
document.addEventListener("DOMContentLoaded", async () => {
    "use strict";
    const C = window.Costoliers;
    const tr = C.tr;
    const $ = id => document.getElementById(id);
    const main = document.querySelector("main[data-page-json]");
    const form = $("form-sejour");
    if (!main || !form) return;

    const [S, page] = await Promise.all([window.Sejour.charger(), C.charger(main.dataset.pageJson)]);
    const options = (main.dataset.opts || "").split(",").map(id => C.OPTIONS.find(o => o.id === id.trim())).filter(Boolean);
    if (!options.length) return;

    const cfg = o => (page.configurations && page.configurations[o.config]) || {};
    const nom = o => cfg(o).nom || page.titre || o.id;
    const capacite = o => C.nombre(cfg(o).capacite) || o.capacite;

    const etat = { option: options[0], arrivee: null, depart: null, personnes: 2, animal: false };

    // --- Champs
    const selFormule = $("sejour-formule"), selPers = $("sejour-personnes"), btnDates = $("sejour-dates");
    // Dans la liste, sans le nom du gîte déjà en titre : « La Provence — gîte entier… » → « Gîte entier… »
    // (même chose en néerlandais : « La Provence — hele gîte… » → « Hele gîte… »)
    const court = o => { const t = nom(o).replace(/^.*?[—–-]\s+/, ""); return t.charAt(0).toUpperCase() + t.slice(1); };
    selFormule.replaceChildren(...options.map(o => C.el("option", { value: o.id }, court(o))));
    $("champ-formule").hidden = options.length < 2;
    const capMax = Math.max(...options.map(capacite));
    selPers.replaceChildren(...Array.from({ length: capMax }, (_, i) =>
        C.el("option", { value: String(i + 1) }, C.personnes(i + 1))));
    // Animal : toujours proposé ; prix fixe s'il est renseigné dans le CMS, sinon « prix sur demande ».
    $("champ-animal").hidden = false;
    $("champ-animal").querySelector("span").textContent = S.prixAnimal
        ? tr(`Avec un animal (+ ${S.prixAnimal} €)`, `Met huisdier (+ ${S.prixAnimal} €)`)
        : tr("Avec un animal (prix sur demande)", "Met huisdier (prijs op aanvraag)");

    // --- Préremplissage depuis l'adresse (page Réservation)
    const params = new URLSearchParams(location.search);
    const optionParam = options.find(o => o.id === params.get("formule"));
    if (optionParam) etat.option = optionParam;
    const persParam = parseInt(params.get("personnes"), 10);
    if (persParam >= 1 && persParam <= capMax) etat.personnes = persParam;
    else etat.personnes = Math.min(2, capacite(etat.option));
    const a = C.dateISO(params.get("arrivee")), d = C.dateISO(params.get("depart"));
    if (a && d) {
        const probleme = S.verifier(etat.option, a, d);
        if (!probleme) { etat.arrivee = a; etat.depart = d; }
        else message(probleme + tr(" Choisissez d'autres dates.", " Kies andere data."));
    }

    function datesPossibles(option, arrivee, depart) {
        return !S.verifier(option, arrivee, depart);
    }
    function message(texte) {
        $("sejour-message").textContent = texte || "";
        $("sejour-message").hidden = !texte;
    }

    // --- Affichage
    function rafraichir() {
        selFormule.value = etat.option.id;
        selPers.value = String(etat.personnes);
        btnDates.replaceChildren(...(etat.arrivee
            ? [C.el("strong", null, C.dateFR(etat.arrivee, { year: undefined })), " → ", C.el("strong", null, C.dateFR(etat.depart, { year: undefined }))]
            : [tr("Choisir les dates", "Kies de data")]));
        btnDates.classList.toggle("rempli", !!etat.arrivee);

        const zone = $("sejour-devis");
        if (!etat.arrivee) { zone.hidden = true; return; }
        const dv = S.devis(etat.option, etat.arrivee, etat.depart, etat.animal);
        const ligne = (libelle, valeur, classe) => C.el("div", { class: `devis-ligne ${classe || ""}` }, C.el("span", null, libelle), C.el("span", null, valeur));
        const lignes = [];
        if (dv.prixNuits !== null) {
            const sem = dv.semaines ? tr(", tarif semaine", ", weektarief") : "";
            lignes.push(ligne(`${C.nuits(dv.nuits)} (${tr("moyenne", "gemiddeld")} ${Math.round(dv.prixNuits / dv.nuits)} €${sem})`, `${dv.prixNuits} €`));
            if (dv.menage) lignes.push(ligne(tr("Ménage de fin de séjour", "Eindschoonmaak"), `${dv.menage} €`));
            if (dv.animal) lignes.push(ligne(tr("Animal", "Huisdier"), `${dv.animal} €`));
            if (dv.animalSurDemande) lignes.push(ligne(tr("Animal", "Huisdier"), tr("sur demande", "op aanvraag")));
            lignes.push(ligne(tr("Total estimé", "Geschat totaal"), `${dv.total} €`, "devis-total"));
        } else {
            lignes.push(ligne(C.nuits(dv.nuits), tr("tarif sur demande", "prijs op aanvraag"), "devis-total"));
        }
        const notes = [];
        if (dv.caution) notes.push(tr(`Caution de ${dv.caution} € (restituée)`, `Borg van ${dv.caution} € (wordt terugbetaald)`));
        notes.push(tr("taxe de séjour en supplément", "exclusief toeristenbelasting"));
        lignes.push(C.el("p", { class: "devis-note" }, notes.join(", ") + "."));
        zone.replaceChildren(...lignes);
        zone.hidden = false;
    }

    // --- Interactions
    selFormule.addEventListener("change", () => {
        etat.option = options.find(o => o.id === selFormule.value) || etat.option;
        if (etat.personnes > capacite(etat.option)) etat.personnes = capacite(etat.option);
        verifierDates();
        rafraichir();
    });
    selPers.addEventListener("change", () => {
        etat.personnes = Number(selPers.value);
        // Trop de monde pour la formule choisie : on passe à la plus petite qui convient (ex. gîte entier).
        if (etat.personnes > capacite(etat.option)) {
            const adaptee = options.filter(o => capacite(o) >= etat.personnes).sort((x, y) => capacite(x) - capacite(y))[0];
            if (adaptee) { etat.option = adaptee; verifierDates(); }
        }
        rafraichir();
    });
    $("sejour-animal").addEventListener("change", e => { etat.animal = e.target.checked; rafraichir(); });
    btnDates.addEventListener("click", () => S.ouvrirCalendrier(etat.option, {
        titre: nom(etat.option), debut: etat.arrivee, fin: etat.depart,
        surValider: (arrivee, depart) => { etat.arrivee = arrivee; etat.depart = depart; message(""); rafraichir(); }
    }));
    function verifierDates() {
        const probleme = etat.arrivee && S.verifier(etat.option, etat.arrivee, etat.depart);
        if (probleme) {
            etat.arrivee = etat.depart = null;
            message(probleme + tr(" Choisissez d'autres dates.", " Kies andere data."));
        }
    }

    // --- Demande de réservation
    const dialog = $("demande"), formDemande = $("form-demande");
    dialog.querySelectorAll(".demande-fermer").forEach(b => b.addEventListener("click", () => dialog.close()));
    dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });

    form.addEventListener("submit", e => {
        e.preventDefault();
        if (!etat.arrivee) { message(tr("Choisissez d'abord vos dates.", "Kies eerst uw data.")); btnDates.click(); return; }
        if (!datesPossibles(etat.option, etat.arrivee, etat.depart)) { verifierDates(); rafraichir(); return; }
        message("");
        const dv = S.devis(etat.option, etat.arrivee, etat.depart, etat.animal);
        const champs = {
            logement: nom(etat.option),
            arrivee: C.dateFR(etat.arrivee, { weekday: "long" }),
            depart: C.dateFR(etat.depart, { weekday: "long" }),
            nuits: String(dv.nuits),
            personnes: String(etat.personnes),
            animal: etat.animal ? tr("Oui", "Ja") : tr("Non", "Nee"),
            "detail-prix": dv.prixNuits === null ? tr("Tarif sur demande", "Prijs op aanvraag")
                : [`${C.nuits(dv.nuits)} : ${dv.prixNuits} €`, dv.menage ? `${tr("ménage", "schoonmaak")} : ${dv.menage} €` : "",
                   dv.animal ? `${tr("animal", "huisdier")} : ${dv.animal} €` : "",
                   dv.animalSurDemande ? `${tr("animal", "huisdier")} : ${tr("prix sur demande", "prijs op aanvraag")}` : "",
                   dv.caution ? `${tr("caution", "borg")} : ${dv.caution} € (${tr("restituée", "terugbetaald")})` : ""].filter(Boolean).join(" ; "),
            "total-estime": dv.total === null ? tr("sur demande", "op aanvraag") : `${dv.total} €`
        };
        for (const [k, v] of Object.entries(champs)) formDemande.elements[k].value = v;
        $("demande-resume").replaceChildren(
            C.el("h3", null, champs.logement),
            C.el("p", null, `${tr("Du", "Van")} ${champs.arrivee}`, C.el("br"), `${tr("au", "tot")} ${champs.depart}`),
            C.el("p", null, `${C.nuits(dv.nuits)} · ${C.personnes(etat.personnes)}${etat.animal ? tr(" · avec un animal", " · met huisdier") : ""}`),
            C.el("p", { class: "demande-total" }, tr("Total estimé : ", "Geschat totaal: "), C.el("strong", null, champs["total-estime"])),
            C.el("p", { class: "devis-note" }, tr("Hors taxe de séjour. Le montant exact vous est confirmé par e-mail.", "Exclusief toeristenbelasting. Het exacte bedrag bevestigen wij per e-mail."))
        );
        $("demande-erreur").hidden = true;
        formDemande.hidden = false;
        $("demande-merci").hidden = true;
        dialog.showModal();
    });

    const formulaireValide = C.brancherVerifications(formDemande);

    formDemande.addEventListener("submit", async e => {
        e.preventDefault();
        if (!formulaireValide()) return;
        const bouton = formDemande.querySelector('button[type="submit"]');
        bouton.disabled = true;
        bouton.textContent = tr("Envoi en cours…", "Bezig met verzenden…");
        try {
            // Objet de l'e-mail reçu par le propriétaire (toujours en français, langue du client entre crochets).
            const f = formDemande.elements, jjmmaaaa = iso => iso.split("-").reverse().join("/");
            f.subject.value = `Demande de réservation · ${f.logement.value} · ${jjmmaaaa(etat.arrivee)} → ${jjmmaaaa(etat.depart)} · ` +
                `${f.prenom.value} ${f.nom.value}`.trim() + (C.NL ? " [NL]" : "");
            await C.envoyerNetlify(formDemande);
            formDemande.hidden = true;
            $("demande-merci").hidden = false;
            formDemande.reset();
        } catch (erreur) {
            // Envoi impossible (hors ligne, ou site testé hors de Netlify) : on propose l'e-mail à la place.
            const email = "info@giteslescostoliers.com";
            const f = formDemande.elements;
            const corps = [`Demande de réservation : ${f.logement.value}`, `Du ${f.arrivee.value} au ${f.depart.value} (${f.nuits.value} nuits)`,
                `${f.personnes.value} personne(s), animal : ${f.animal.value}`, `Total estimé : ${f["total-estime"].value}`, "",
                `${f.prenom.value} ${f.nom.value}`, f.email.value, f.telephone.value, f.pays.value, "", f.message.value].join("\n");
            const lien = C.el("a", { href: `mailto:${email}?subject=${encodeURIComponent(tr("Demande de réservation – ", "Reserveringsaanvraag – ") + f.logement.value)}&body=${encodeURIComponent(corps)}` },
                tr("envoyer la demande par e-mail", "de aanvraag per e-mail sturen"));
            $("demande-erreur").replaceChildren(tr("L'envoi n'a pas fonctionné. Vous pouvez ", "Het verzenden is niet gelukt. U kunt "), lien,
                tr(" ou nous appeler au +33 6 98 09 77 30.", " of ons bellen op +33 6 98 09 77 30."));
            $("demande-erreur").hidden = false;
            console.warn("Envoi de la demande impossible :", erreur);
        } finally {
            bouton.disabled = false;
            bouton.textContent = tr("Envoyer ma demande", "Aanvraag versturen");
        }
    });

    rafraichir();
});
