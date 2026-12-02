"""Prépare les photos pour le web.

Lit les originaux dans  originaux/photos/<dossier>/
et écrit les versions web dans  assets/images/<dossier>/

  - photos : 2000 px maximum sur le plus grand côté, JPEG qualité 82 (différence
    invisible à l'œil), image tournée dans le bon sens, données EXIF retirées
    (date, appareil, position GPS) ;
  - icones/ : marges blanches coupées, dessin centré sur un carré blanc de 600 px ;
  - logos/  : PNG gardés tels quels (déjà légers) ; logos/logo-symbole.png sert
    aussi à créer les icônes d'onglet (favicon.ico, favicon.png, apple-touch-icon.png).

Les noms de fichiers sont nettoyés (minuscules, sans accents ni espaces) :
« La Provence terrasse sud..JPG » devient « la-provence-terrasse-sud.jpg ».

Un fichier déjà à jour n'est pas recalculé. Pour tout refaire : --force

Ajout automatique aux pages : pour un dossier listé dans AJOUT_AUTOMATIQUE (plus bas),
les nouvelles photos sont ajoutées toutes seules à la page correspondante de data/images.json
(la première, par ordre alphabétique, devient la grande photo si la page n'en a pas encore
du même dossier). Aucun dossier n'est concerné pour l'instant.

Utilisation, depuis le dossier du projet :
    pip install Pillow          (une seule fois)
    python outils/optimiser_images.py
"""

import argparse
import json
import re
import shutil
import sys
import unicodedata
from pathlib import Path

try:
    from PIL import Image, ImageChops, ImageOps
except ImportError:
    sys.exit("Pillow manque : lancer d'abord  pip install Pillow")

RACINE = Path(__file__).resolve().parent.parent
SOURCE = RACINE / "originaux" / "photos"
CIBLE = RACINE / "assets" / "images"

TAILLE_MAX = 2000      # px, plus grand côté des photos
QUALITE = 82           # JPEG, 80-85 = invisible à l'œil, 3 à 10 fois plus léger
TAILLE_ICONE = 600     # px, carré
EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".tif", ".tiff", ".heic"}

# Dossiers dont les nouvelles photos sont ajoutées automatiquement à une page de data/images.json.
AJOUT_AUTOMATIQUE = {}  # ex. {"nom-du-dossier": "cle-dans-images.json"}


def nom_web(nom: str) -> str:
    """« La_Provence_pièce_à_vivre__clarté.JPG » -> « la-provence-piece-a-vivre-clarte »."""
    nom = unicodedata.normalize("NFKD", nom).encode("ascii", "ignore").decode()
    nom = re.sub(r"[^a-zA-Z0-9]+", "-", nom).strip("-").lower()
    return nom or "image"


def ouvrir(chemin: Path) -> Image.Image:
    image = Image.open(chemin)
    image = ImageOps.exif_transpose(image)  # remet droites les photos de téléphone
    return image


def sur_fond_blanc(image: Image.Image) -> Image.Image:
    if image.mode in ("RGBA", "LA", "P"):
        image = image.convert("RGBA")
        fond = Image.new("RGB", image.size, "white")
        fond.paste(image, mask=image.getchannel("A"))
        return fond
    return image.convert("RGB")


def enregistrer_jpeg(image: Image.Image, destination: Path, icc=None) -> None:
    options = dict(quality=QUALITE, optimize=True, progressive=True, subsampling="4:2:0")
    if icc:
        options["icc_profile"] = icc  # garde les couleurs exactes, sans les autres métadonnées
    image.save(destination, "JPEG", **options)


def traiter_photo(source: Path, destination: Path) -> None:
    image = ouvrir(source)
    icc = image.info.get("icc_profile")
    image = sur_fond_blanc(image)
    image.thumbnail((TAILLE_MAX, TAILLE_MAX), Image.Resampling.LANCZOS)
    enregistrer_jpeg(image, destination, icc)


def traiter_icone(source: Path, destination: Path) -> None:
    """Coupe les marges blanches puis centre le dessin sur un carré blanc."""
    image = sur_fond_blanc(ouvrir(source))
    gris = ImageOps.grayscale(image)
    # Tout ce qui est plus clair que 235 compte comme du blanc (papier scanné).
    masque = gris.point(lambda v: 255 if v < 235 else 0)
    cadre = masque.getbbox()
    if cadre:
        image = image.crop(cadre)
    marge = int(TAILLE_ICONE * 0.06)
    image.thumbnail((TAILLE_ICONE - 2 * marge, TAILLE_ICONE - 2 * marge), Image.Resampling.LANCZOS)
    carre = Image.new("RGB", (TAILLE_ICONE, TAILLE_ICONE), "white")
    carre.paste(image, ((TAILLE_ICONE - image.width) // 2, (TAILLE_ICONE - image.height) // 2))
    enregistrer_jpeg(carre, destination)


def traiter_logo(source: Path, destination: Path) -> None:
    """Les logos PNG sont déjà légers : copiés tels quels. Les autres formats sont convertis en PNG."""
    if source.suffix.lower() == ".png":
        shutil.copyfile(source, destination)
        return
    image = ouvrir(source)
    image.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
    image.save(destination, "PNG", optimize=True)


def creer_favicons(logo: Path) -> list[Path]:
    """favicon.png (48 px), apple-touch-icon.png (180 px) et favicon.ico à la racine du site."""
    image = ouvrir(logo).convert("RGBA")
    crees = []
    for nom, taille in (("favicon.png", 48), ("apple-touch-icon.png", 180)):
        copie = image.copy()
        copie.thumbnail((taille, taille), Image.Resampling.LANCZOS)
        chemin = RACINE / nom
        copie.save(chemin, "PNG", optimize=True)
        crees.append(chemin)
    image.save(RACINE / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    crees.append(RACINE / "favicon.ico")
    return crees


def description(nom_fichier: str) -> str:
    """« 02-salle-de-bain » -> « Salle de bain » (texte provisoire, à améliorer dans data/images.json)."""
    texte = re.sub(r"^\d+[-_ .]*", "", nom_fichier)
    texte = re.sub(r"[-_ ]+", " ", texte).strip()
    return texte[:1].upper() + texte[1:] if texte else "Photo"


def ajouter_aux_pages() -> None:
    """Ajoute à data/images.json les photos nouvelles des dossiers de AJOUT_AUTOMATIQUE."""
    chemin_json = RACINE / "data" / "images.json"
    images = json.loads(chemin_json.read_text(encoding="utf-8"))
    deja = set(re.findall(r'"src":\s*"([^"]+)"', chemin_json.read_text(encoding="utf-8")))
    modifie = False
    for dossier, cle in AJOUT_AUTOMATIQUE.items():
        web = sorted((CIBLE / dossier).glob("*.jpg")) if (CIBLE / dossier).is_dir() else []
        nouvelles = [f"/assets/images/{dossier}/{p.name}" for p in web if f"/assets/images/{dossier}/{p.name}" not in deja]
        if not nouvelles:
            continue
        page = images.setdefault(cle, {"principale": None, "galerie": []})
        galerie = page.get("galerie") or []
        # Texte provisoire tiré du nom du fichier d'origine (avec ses accents).
        originaux = {nom_web(p.stem): p.stem for p in (SOURCE / dossier).iterdir()} if (SOURCE / dossier).is_dir() else {}
        a_ajouter = []
        for src in nouvelles:
            texte = description(originaux.get(Path(src).stem, Path(src).stem))
            a_ajouter.append({"src": src, "alt": texte, "alt_nl": texte})
        page.pop("_a-faire", None)
        principale = page.get("principale")
        if not principale or not principale.get("src", "").startswith(f"/assets/images/{dossier}/"):
            # Première vraie photo de ce logement : elle devient la grande photo ; l'ancienne passe dans la galerie.
            if principale:
                galerie.append(principale)
            page["principale"] = a_ajouter.pop(0)
        # Les photos du logement d'abord, puis les autres (domaine, piscine...).
        propres = [g for g in galerie if g.get("src", "").startswith(f"/assets/images/{dossier}/")]
        autres = [g for g in galerie if g not in propres]
        page["galerie"] = propres + a_ajouter + autres
        modifie = True
        print(f"\nAjoutées à la page « {cle} » de data/images.json :")
        for src in nouvelles:
            print("  ", src)
        print("  -> Vérifier les textes « alt » (français) et « alt_nl » (néerlandais) de ces photos dans data/images.json.")
    if modifie:
        chemin_json.write_text(json.dumps(images, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def ko(octets: int) -> str:
    return f"{octets / 1024:,.0f} Ko".replace(",", " ") if octets < 1024 ** 2 else f"{octets / 1024 ** 2:.1f} Mo"


def main() -> None:
    parser = argparse.ArgumentParser(description="Prépare les photos pour le web.")
    parser.add_argument("--force", action="store_true", help="recalcule toutes les images")
    args = parser.parse_args()

    if not SOURCE.is_dir():
        sys.exit(f"Dossier introuvable : {SOURCE}")

    total_avant = total_apres = 0
    nb_traitees = nb_a_jour = 0
    attendues = set()

    for dossier in sorted(p for p in SOURCE.iterdir() if p.is_dir()):
        sortie = CIBLE / nom_web(dossier.name)
        sortie.mkdir(parents=True, exist_ok=True)
        for source in sorted(p for p in dossier.iterdir() if p.suffix.lower() in EXTENSIONS):
            est_logo = dossier.name == "logos"
            destination = sortie / (nom_web(source.stem) + (".png" if est_logo else ".jpg"))
            attendues.add(destination.resolve())

            if not args.force and destination.exists() and destination.stat().st_mtime >= source.stat().st_mtime:
                nb_a_jour += 1
                continue
            try:
                if est_logo:
                    traiter_logo(source, destination)
                elif dossier.name == "icones":
                    traiter_icone(source, destination)
                else:
                    traiter_photo(source, destination)
            except Exception as erreur:  # une photo illisible ne doit pas tout arrêter
                print(f"  ERREUR  {source.relative_to(RACINE)} : {erreur}")
                continue

            avant, apres = source.stat().st_size, destination.stat().st_size
            total_avant += avant
            total_apres += apres
            nb_traitees += 1
            print(f"  {ko(avant):>9} -> {ko(apres):>8}   {destination.relative_to(RACINE).as_posix()}")

    logo_favicon = SOURCE / "logos" / "logo-symbole.png"
    if logo_favicon.exists():
        creer_favicons(logo_favicon)

    print()
    if nb_traitees:
        gain = 100 - 100 * total_apres / total_avant if total_avant else 0
        print(f"{nb_traitees} image(s) préparée(s) : {ko(total_avant)} -> {ko(total_apres)} ({gain:.0f} % de moins).")
    print(f"{nb_a_jour} image(s) déjà à jour.")

    ajouter_aux_pages()

    orphelines = [p for p in CIBLE.rglob("*") if p.is_file() and p.resolve() not in attendues]
    if orphelines:
        print("\nCes fichiers de assets/images n'ont plus d'original (à supprimer s'ils ne servent plus) :")
        for p in orphelines:
            print("  ", p.relative_to(RACINE).as_posix())


if __name__ == "__main__":
    main()
