# Atelier de découpe

Web app en français pour préparer des fichiers de découpe Cricut **sans compte** : texte, formes, images tracées et dessins SVG, placés sur le tapis à la bonne taille, puis exportés en SVG pour Design Space.

**En ligne : https://decoupe.recitfp.qc.ca**

## Pourquoi

Design Space exige un compte Cricut par utilisateur. Dans les écoles, créer des comptes pour les élèves pose problème (Loi 25). Ici, les élèves créent leurs fichiers sans compte ; seul le poste de découpe utilise Design Space, avec un compte de l’établissement.

- Aucune donnée recueillie. Appels réseau permis (politique de sécurité du contenu) : les fichiers de la page, le relais `simfp-relais` pour « Envoyer à l’enseignant » (rien n’y est enregistré) et le fichier du mot de passe commun sur simfp.recitfp.qc.ca.
- **Salle enseignant** : protégée par le mot de passe commun des enseignants RÉCIT FP (le même que SimFP VR, lu dans `https://simfp.recitfp.qc.ca/acces-enseignant.json`). Le relais vérifie lui-même le rôle enseignant ; les élèves envoient sans mot de passe.
- Le projet reste dans le navigateur (localStorage) ; Enregistrer / Ouvrir utilisent un fichier .json.
- L’outil ne commande pas la machine et ne contourne aucune protection de Cricut.

## Fonctions

- Texte converti en tracés (12 polices libres incluses, accents français, alignement, espacement, interligne).
- 15 formes, import SVG (nettoyé : seules les formes géométriques sont gardées), tracé automatique des images PNG/JPEG (seuil, détails, inversion).
- Déplacer, redimensionner, tourner, miroir, dupliquer, ordre, annuler/rétablir, flèches du clavier.
- Tapis Explore/Maker 12 × 12 et 12 × 24, Joy et Joy Xtra, zone de coupe, unités cm ou po.
- Une couleur par matériau : le nombre de couleurs = le nombre de tapis dans Design Space.
- Export SVG ajusté au contenu, en pouces (largeur/hauteur en `in`, viewBox à 72 unités par pouce).
- Plusieurs fichiers d’élèves peuvent être importés sur un même tapis au poste de découpe.

## Développement

Aucune compilation : fichiers statiques. `npm start` puis http://127.0.0.1:8771 ; `npm test` (Node 20+).

Bibliothèques et polices : `vendor/opentype.min.js` (opentype.js 1.3.4, MIT) ; polices Google Fonts (OFL / Apache 2.0), voir `fonts/LISEZMOI.txt`.

Cricut et Design Space sont des marques de Cricut, Inc. Projet non affilié à Cricut.
