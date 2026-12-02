/* Page Contact : vérification et envoi du formulaire par Netlify Forms (voir README). */
document.addEventListener("DOMContentLoaded", async () => {
    "use strict";
    const C = window.Costoliers;
    const tr = C.tr;
    const form = document.getElementById("form-contact");
    if (!form) return;
    const valide = C.brancherVerifications(form);
    const zoneErreur = document.getElementById("contact-erreur");

    // Texte d'introduction modifiable dans le CMS (data/contact.json)
    const page = await C.charger("contact");
    if (page.titre) document.getElementById("page-titre").textContent = page.titre;
    if (page.accroche) document.getElementById("page-accroche").textContent = page.accroche;
    C.paragraphes(document.getElementById("page-texte"), page.texte);

    form.addEventListener("submit", async e => {
        e.preventDefault();
        if (!valide()) return;
        const bouton = form.querySelector('button[type="submit"]');
        bouton.disabled = true;
        bouton.textContent = tr("Envoi en cours…", "Bezig met verzenden…");
        zoneErreur.hidden = true;
        try {
            const f = form.elements;   // objet de l'e-mail reçu par le propriétaire
            f.subject.value = `Message du site · ${f.sujet.value} · ${f.prenom.value} ${f.nom.value}`.trim() + (C.NL ? " [NL]" : "");
            await C.envoyerNetlify(form);
            form.hidden = true;
            document.getElementById("contact-merci").hidden = false;
        } catch (erreur) {
            const f = form.elements;
            const corps = [f.message.value, "", `${f.prenom.value} ${f.nom.value}`, f.telephone.value, f.pays.value].join("\n");
            zoneErreur.replaceChildren(tr("L'envoi n'a pas fonctionné. Vous pouvez ", "Het verzenden is niet gelukt. U kunt "),
                C.el("a", { href: `mailto:info@giteslescostoliers.com?subject=${encodeURIComponent(f.sujet.value)}&body=${encodeURIComponent(corps)}` },
                    tr("nous écrire directement", "ons rechtstreeks mailen")),
                tr(" ou nous appeler au +33 6 98 09 77 30.", " of ons bellen op +33 6 98 09 77 30."));
            zoneErreur.hidden = false;
            console.warn("Envoi du message impossible :", erreur);
        } finally {
            bouton.disabled = false;
            bouton.textContent = tr("Envoyer", "Versturen");
        }
    });
});
