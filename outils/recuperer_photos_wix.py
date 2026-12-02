"""Récupère une seule fois les photos des pages « Vallée du Jabron » et « Randonnée »
de l'ancien site Wix, et les range dans originaux/photos/.

Utilisation, depuis le dossier du projet :
    python outils/recuperer_photos_wix.py
    python outils/optimiser_images.py

Les photos des pages Vélo et Auberge de l'ancien site ne sont pas reprises :
ce sont des photos de la banque d'images Wix, utilisables uniquement sur Wix.
"""

import sys
import urllib.request
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
ADRESSE = "https://static.wixstatic.com/media/{}~mv2.jpg"

PHOTOS = {
    "vallee-du-jabron": [
        "5ca90d_ca8a60d3fc4d4777ba84fc1e482e11c0",
        "5ca90d_1cf508282f19494abccf139de221b42b",
        "5ca90d_585ef15d0cf34923821736f8b7de815d",
        "5ca90d_d9bef8219bf045c2ac84c7020b4e9be9",
        "5ca90d_99a0b12e368747d98ae7b09dc355c997",
        "5ca90d_785f5bc82cb94570b4165809bed5c291",
    ],
    "randonnee": [
        "5ca90d_2cdc8215de064d0d896cc4f379074069",
        "5ca90d_134e7138b77240eebd51db08b1d9e7fe",
        "5ca90d_7e7d2441b9474bc9be9077e0cfddb482",
        "5ca90d_c45d310027b74212b26456f93d907ff4",
        "5ca90d_032fbc0a01ae40ed972af40fd3ef68f6",
        "5ca90d_ed413e16fca141a39db78bd200b09918",
        "5ca90d_a50200117b8248bfadd793d8fdf594c4",
    ],
}


def main() -> None:
    erreurs = 0
    for dossier, identifiants in PHOTOS.items():
        sortie = RACINE / "originaux" / "photos" / dossier
        sortie.mkdir(parents=True, exist_ok=True)
        for numero, identifiant in enumerate(identifiants, start=1):
            destination = sortie / f"{dossier}-{numero:02d}.jpg"
            if destination.exists():
                print(f"  déjà là   {destination.relative_to(RACINE).as_posix()}")
                continue
            try:
                requete = urllib.request.Request(ADRESSE.format(identifiant), headers={"User-Agent": "Mozilla/5.0"})
                with urllib.request.urlopen(requete, timeout=60) as reponse:
                    destination.write_bytes(reponse.read())
                print(f"  récupérée {destination.relative_to(RACINE).as_posix()}")
            except Exception as erreur:
                erreurs += 1
                print(f"  ERREUR    {destination.name} : {erreur}")
    if erreurs:
        sys.exit(f"\n{erreurs} photo(s) non récupérée(s). Relancer le script plus tard.")
    print("\nTerminé. Lancer maintenant : python outils/optimiser_images.py")


if __name__ == "__main__":
    main()
