/* Pages découverte (nature, randonnée, vélo, pain, piscine, activités, accès).
   <main data-page="nature"> : texte dans data/nature.json, photos dans data/images.json. */
document.addEventListener("DOMContentLoaded", async () => {
    "use strict";
    const C = window.Costoliers;
    const $ = id => document.getElementById(id);
    const main = document.querySelector("main[data-page]");
    if (!main) return;

    const cle = main.dataset.page;
    const [page, images] = await Promise.all([C.charger(cle), C.charger("images")]);
    const photos = images[cle] || {};

    if (page.titre) {
        $("page-titre").textContent = page.titre;
        document.title = `${page.titre} | Gîtes Les Costoliers`;
    }
    if (page.accroche) $("page-accroche").textContent = page.accroche;
    C.paragraphes($("page-texte"), page.texte);

    // Grande photo ; sans photo, c'est le dessin de la page qui reste affiché.
    const principale = C.photo(photos.principale, 2000, "photo-principale", img => img.remove());
    if (principale) {
        principale.loading = "eager";
        $("page-photo").replaceChildren(principale);
    }

    C.galerie($("page-galerie"), photos.galerie, $("bloc-galerie"));
});
