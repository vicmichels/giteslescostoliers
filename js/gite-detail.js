/* Pages logement (La Provence, Les Alpes).
   <main data-page-json="provence" data-opts="provence_3,provence_8">
   Textes : data/<page>.json (CMS) · Photos : data/images.json · Prix : data/tarifs.json */
document.addEventListener("DOMContentLoaded", async () => {
    "use strict";
    const C = window.Costoliers;
    const tr = C.tr;
    const main = document.querySelector("main[data-page-json]");
    if (!main) return;
    const $ = id => document.getElementById(id);

    const idsOptions = (main.dataset.opts || "").split(",").map(s => s.trim()).filter(Boolean);
    const options = idsOptions.map(id => C.OPTIONS.find(o => o.id === id)).filter(Boolean);

    const [page, tarifs, regles, images] = await Promise.all([
        C.charger(main.dataset.pageJson), C.charger("tarifs"), C.charger("regles"), C.charger("images")
    ]);
    const photos = images[main.dataset.pageJson] || {};
    const equip = page.equipements || {};

    // --- Titre, accroche, description
    if (page.titre) {
        $("page-titre").textContent = page.titre;
        document.title = `${page.titre} | Gîtes Les Costoliers`;
    }
    if (page.accroche) $("page-accroche").textContent = page.accroche;
    C.paragraphes($("page-description"), page.description);

    // --- Formules : une carte par formule, et leurs prix dans l'encadré
    const formules = options.map(opt => {
        const cfg = (page.configurations && page.configurations[opt.config]) || {};
        return { opt, cfg, capacite: C.nombre(cfg.capacite) || opt.capacite, prix: C.prixMini(tarifs, opt.id), nom: cfg.nom || page.titre || "" };
    });
    if (formules.length) {
        $("page-formules").replaceChildren(...formules.map(f => C.el("article", { class: "formule" },
            C.el("h3", null, f.nom),
            C.el("ul", { class: "formule-details" },
                C.el("li", null, tr(`${f.capacite} personnes maximum`, `maximaal ${f.capacite} personen`)),
                f.cfg.surface ? C.el("li", null, f.cfg.surface) : null,
                C.texteLits(f.cfg) ? C.el("li", null, C.texteLits(f.cfg)) : null
            ),
            C.el("p", { class: "formule-prix" }, f.prix !== null
                ? C.el("span", null, tr("à partir de ", "vanaf "), C.el("strong", null, `${f.prix} €`), tr(" la nuit", " per nacht"))
                : tr("Tarif sur demande", "Prijs op aanvraag"))
        )));
        $("bloc-formules").hidden = false;
        if ($("page-tarifs")) $("page-tarifs").replaceChildren(...formules.map(f => C.el("div", { class: "tarif" },
            C.el("span", { class: "tarif-nom" }, f.nom),
            f.prix !== null
                ? C.el("span", { class: "tarif-prix" }, tr("à partir de ", "vanaf "), C.el("strong", null, `${f.prix} €`), tr(" / nuit", " / nacht"))
                : C.el("span", { class: "tarif-prix" }, tr("Tarif sur demande", "Prijs op aanvraag"))
        )));
    }

    // --- Points clés sous le titre : capacité, surface, atouts
    const capMax = Math.max(0, ...formules.map(f => f.capacite));
    const surfaces = [...new Set(formules.map(f => f.cfg.surface).filter(Boolean))];
    const points = [];
    if (capMax) points.push(tr(`Jusqu'à ${capMax} personnes`, `Tot ${capMax} personen`));
    if (surfaces.length) points.push(surfaces.join(tr(" ou ", " of ")));
    for (const [cle, texte] of [["piscine", tr("Piscine à débordement", "Overloopzwembad")], ["wifi", "Wifi"], ["entree_privee", tr("Entrée privée", "Eigen ingang")],
        ["pain", tr("Pain maison sur demande", "Zelfgebakken brood op verzoek")], ["bebe", tr("Équipement bébé", "Babyuitrusting")], ["poele", tr("Poêle à bois", "Houtkachel")]]) {
        if (equip[cle] === true) points.push(texte);
    }
    $("page-points").replaceChildren(...points.map(p => C.el("li", null, p)));

    // --- Mosaïque de photos : principale + galerie, toutes accessibles dans la visionneuse
    const toutes = [photos.principale, ...(Array.isArray(photos.galerie) ? photos.galerie : [])].filter(p => p && p.src);
    C.galerie($("page-mosaique"), toutes, $("bloc-photos"));
    const majBouton = () => {
        const n = $("page-mosaique").children.length;
        $("voir-photos").textContent = tr(`Voir les ${n} photos`, `Bekijk alle ${n} foto's`);
        $("voir-photos").hidden = n < 2;
        $("page-mosaique").dataset.nombre = Math.min(n, 5);
    };
    majBouton();
    new MutationObserver(majBouton).observe($("page-mosaique"), { childList: true }); // une photo manquante retire sa vignette
    $("voir-photos").addEventListener("click", () => {
        const premiere = $("page-mosaique").querySelector(".galerie-item");
        if (premiere) premiere.click();
    });
    const premiere = $("page-mosaique").querySelector("img");
    if (premiere) premiere.loading = "eager";

    // --- Conditions (séjour minimum et règles des saisons, caution, ménage, animal)
    const S = await window.Sejour.charger();
    S.remplirConditions($("page-conditions"), false);

    // --- Équipements cochés dans le CMS
    const actifs = C.EQUIPEMENTS.filter(([cle]) => equip[cle] === true);
    if (actifs.length) {
        $("page-equipements").replaceChildren(...actifs.map(([, label]) => C.el("li", null, label)));
        $("bloc-equipements").hidden = false;
    }

    // --- Composition du logement
    const pieces = (Array.isArray(page.composition) ? page.composition : [])
        .map(p => (p && typeof p === "object") ? p.piece : p).filter(Boolean);
    if (pieces.length) {
        $("page-composition").replaceChildren(...pieces.map(p => C.el("li", null, p)));
        $("bloc-composition").hidden = false;
    }

    // --- Barre fixe sur mobile : prix le plus bas + bouton
    const prixMin = formules.map(f => f.prix).filter(p => p !== null);
    if (prixMin.length) {
        $("barre-prix").replaceChildren(tr("À partir de ", "Vanaf "), C.el("strong", null, `${Math.min(...prixMin)} €`), tr(" / nuit", " / nacht"));
        $("barre-reserver").hidden = false;
        document.body.classList.add("avec-barre");
    }
});
