/* Page d'accueil : textes du CMS (data/accueil.json), carrousel et photos (data/images.json),
   prix « à partir de » des trois logements. */
document.addEventListener("DOMContentLoaded", async () => {
    "use strict";
    const C = window.Costoliers;
    const tr = C.tr;
    const $ = id => document.getElementById(id);

    const [accueil, tarifs, images] = await Promise.all(["accueil", "tarifs", "images"].map(C.charger));

    // Le texte écrit dans le HTML reste affiché si le CMS n'a rien à proposer.
    if (accueil.titre) $("accueil-titre").textContent = accueil.titre;
    C.paragraphes($("accueil-presentation"), accueil.presentation);

    carrousel($("carrousel"), (images.accueil || {}).carrousel);

    // Les petits plus (modifiables dans le CMS)
    const plus = (Array.isArray(accueil.petits_plus) ? accueil.petits_plus : []).filter(x => x && x.titre);
    if (plus.length) {
        $("accueil-plus").replaceChildren(...plus.map(x => C.el("div", { class: "petit-plus" },
            C.el("h3", null, x.titre), x.texte ? C.el("p", null, x.texte) : null)));
        $("bloc-plus").hidden = false;
    }

    // Témoignages (modifiables dans le CMS)
    const temoignages = (Array.isArray(accueil.temoignages) ? accueil.temoignages : []).filter(t => t && t.texte);
    if (temoignages.length) {
        $("accueil-temoignages").replaceChildren(...temoignages.map(t => C.el("figure", { class: "temoignage" },
            C.el("blockquote", null, C.el("p", null, `« ${t.texte.trim()} »`)),
            C.el("figcaption", null, [t.nom, t.date].filter(Boolean).join(", "))
        )));
        $("bloc-temoignages").hidden = false;
    }

    // Photos : chaque emplacement <div data-photo="page.cle"> reçoit la photo correspondante.
    document.querySelectorAll("[data-photo]").forEach(zone => {
        const [page, cle] = zone.dataset.photo.split(".");
        const largeur = Number(zone.dataset.largeur) || 900;
        const img = C.photo((images[page] || {})[cle], largeur, null, () => zone.classList.add("sans-photo"));
        if (img) {
            zone.replaceChildren(img);
            zone.classList.remove("sans-photo");
        }
    });

    // Prix « à partir de » de chaque logement
    document.querySelectorAll("[data-logement]").forEach(bloc => {
        const prix = C.OPTIONS.filter(o => o.page === bloc.dataset.logement)
            .map(o => C.prixMini(tarifs, o.id)).filter(p => p !== null);
        const zonePrix = bloc.querySelector(".logement-prix");
        if (zonePrix && prix.length) zonePrix.textContent = tr(`À partir de ${Math.min(...prix)} € la nuit`, `Vanaf ${Math.min(...prix)} € per nacht`);
    });

    /* Carrousel : fondu enchaîné toutes les 4 secondes, flèches, points, glisser sur mobile,
       bouton pause. Une flèche, un point ou un glissement remet le compte à zéro (le défilement
       continue ensuite). Pause automatique quand l'onglet est caché ou quand on navigue au clavier
       dans le carrousel. Pas de défilement automatique si le visiteur a demandé à réduire les animations. */
    function carrousel(zone, liste) {
        const photos = (Array.isArray(liste) ? liste : []).filter(p => p && p.src);
        if (!zone || !photos.length) return;
        const DELAI = 4000; // millisecondes entre deux photos
        let actuelle = 0, minuterie = null;
        let enPause = window.matchMedia("(prefers-reduced-motion: reduce)").matches; // choix du visiteur
        let clavierDedans = false;

        const diapos = photos.map((p, i) => {
            const fig = C.el("figure", { class: "diapo", "aria-roledescription": tr("diapositive", "dia"), "aria-label": tr(`${i + 1} sur ${photos.length}`, `${i + 1} van ${photos.length}`) });
            const img = C.photo(p, 2000, null, () => { fig.remove(); }, "100vw");
            if (i === 0) {
                img.loading = "eager";
                img.fetchPriority = "high";
            } else {
                // Les diapos sont empilées : pour le navigateur, toutes sont « visibles » et
                // loading="lazy" ne suffit pas. On garde l'adresse de côté jusqu'au besoin.
                img.dataset.srcset = img.getAttribute("srcset") || "";
                img.dataset.src = img.getAttribute("src");
                img.removeAttribute("srcset");
                img.removeAttribute("src");
            }
            fig.append(img);
            return fig;
        });
        zone.replaceChildren(...diapos);
        if (diapos.length < 2) { diapos[0].classList.add("active"); return; }

        const points = C.el("div", { class: "carrousel-points" });
        const boutonsPoints = diapos.map((_, i) => {
            const b = C.el("button", { type: "button", "aria-label": tr(`Photo ${i + 1}`, `Foto ${i + 1}`) });
            b.addEventListener("click", () => aller(i));
            points.append(b);
            return b;
        });
        const prec = C.el("button", { type: "button", class: "carrousel-prec", "aria-label": tr("Photo précédente", "Vorige foto") }, "‹");
        const suiv = C.el("button", { type: "button", class: "carrousel-suiv", "aria-label": tr("Photo suivante", "Volgende foto") }, "›");
        const lecture = C.el("button", { type: "button", class: "carrousel-lecture" });
        prec.addEventListener("click", () => aller(actuelle - 1));
        suiv.addEventListener("click", () => aller(actuelle + 1));
        lecture.addEventListener("click", () => { enPause = !enPause; relancer(); });
        zone.append(prec, suiv, points, lecture);

        function montrer(i) {
            actuelle = (i + diapos.length) % diapos.length;
            diapos.forEach((d, j) => {
                d.classList.toggle("active", j === actuelle);
                d.setAttribute("aria-hidden", String(j !== actuelle));
            });
            boutonsPoints.forEach((b, j) => b.setAttribute("aria-current", String(j === actuelle)));
            activer(diapos[actuelle]);
            prechargerSuivante();
        }
        // Donne son adresse à la photo d'une diapo (si elle ne l'a pas encore).
        function activer(diapo) {
            const img = diapo && diapo.querySelector("img");
            if (!img || !img.dataset.src) return;
            if (img.dataset.srcset) img.setAttribute("srcset", img.dataset.srcset);
            img.src = img.dataset.src;
            delete img.dataset.src;
            delete img.dataset.srcset;
        }
        // Charge la photo suivante à l'avance pour un fondu sans attente, mais seulement une fois
        // la page chargée : au premier affichage, elle ne doit pas ralentir la première photo.
        function prechargerSuivante() {
            if (document.readyState !== "complete") return;
            activer(diapos[(actuelle + 1) % diapos.length]);
        }
        window.addEventListener("load", prechargerSuivante, { once: true });
        // Une seule minuterie à la fois, toujours repartie de zéro.
        function relancer() {
            clearInterval(minuterie);
            minuterie = null;
            const actif = !enPause && !clavierDedans && !document.hidden;
            if (actif) minuterie = setInterval(() => montrer(actuelle + 1), DELAI);
            lecture.textContent = enPause ? "▶" : "❚❚";
            lecture.setAttribute("aria-label", enPause ? tr("Lancer le défilement", "Diavoorstelling starten") : tr("Mettre le défilement en pause", "Diavoorstelling pauzeren"));
        }
        function aller(i) { montrer(i); relancer(); }

        // Navigation au clavier dans le carrousel : pause, puis reprise en sortant.
        zone.addEventListener("focusin", e => { if (e.target.matches(":focus-visible")) { clavierDedans = true; relancer(); } });
        zone.addEventListener("focusout", e => { if (!zone.contains(e.relatedTarget)) { clavierDedans = false; relancer(); } });
        let x0 = null;
        zone.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; }, { passive: true });
        zone.addEventListener("touchend", e => {
            if (x0 === null) return;
            const dx = e.changedTouches[0].clientX - x0; x0 = null;
            if (Math.abs(dx) > 50) aller(actuelle + (dx < 0 ? 1 : -1));
        });
        document.addEventListener("visibilitychange", relancer);

        montrer(0);
        relancer();
    }
});
