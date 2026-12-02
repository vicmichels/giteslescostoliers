/* Conditions de location : montants repris de data/regles.json (caution, ménage),
   pour qu'ils soient toujours identiques au reste du site. */
document.addEventListener("DOMContentLoaded", async () => {
    "use strict";
    const C = window.Costoliers;
    const regles = await C.charger("regles");
    document.querySelectorAll("[data-regle]").forEach(el => {
        const valeur = C.nombre(regles[el.dataset.regle]);
        if (valeur !== null) el.textContent = valeur;
    });
});
