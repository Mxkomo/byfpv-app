# Sources au texte anormalement court — diagnostic (2026-10-05)

Point de départ : dans le lot `pilote-moteurs-2026-10`, le texte enregistré des
deux pages Hamo (rushfpv.net) fait 70 et 91 caractères (titre + variantes).

## Diagnostic : ce n'est pas du JavaScript, c'est une image

- La collecte lit les pages Shopify par `/products/<handle>.json` (titre +
  `body_html` + options). Pour les deux Hamo, `body_html` vaut, en entier :
  `<p><img src=".../files/2207_-Y.jpg"></p><p> </p>`. Le texte de
  description est vide.
- La page HTML complète (141 Ko, récupérée en respectant robots.txt) ne
  contient ni « stator », ni « shaft », ni « weight » : son contenu principal
  fait 267 caractères (titre, variantes, prix). La description de Shopify est
  rendue côté serveur ; il n'y a rien à exécuter. **Un navigateur sans tête
  n'apporterait aucun texte de plus.**
- L'image de description (750 × 7 496 px, `cdn.shopify.com`, autorisée par
  son robots.txt) contient bien toute la fiche : tableau « Appearance
  Parameters » (diamètre et longueur du moteur, `Shaft Diameter (mm): Φ5mm`,
  poids), courbes de charge, cotes. Les spécifications n'existent **qu'en
  image**.
- Conséquence pour le pilote : la valeur saisie « shaft diameter: 5 » pour le
  Hamo 2207 venait très probablement de cette image. Elle est sans doute juste,
  mais rien dans le texte ne la prouve. Elle reste donc « Inconnu »
  (`pilot-corrections.ts`).

## Les sources courtes du lot

`experiments/densification-extraction/short-sources.ts --batch <lot>` (lecture
seule : base locale + cache de collecte, sans réseau). Médiane du lot : 1 141
caractères.

| Texte | Source | Fiche | Cause |
|---:|---|---|---|
| 56 | N27 rushfpv.net | RushFPV Rush Racing V2 | description en image seulement |
| 63 | H53 hglrc.com | HGLRC MY 3115 900KV | description en image seulement |
| 70 | N26 rushfpv.net | Hamo Hobby 2306 | description en image seulement |
| 91 | N25 rushfpv.net | Hamo Hobby 2207 | description en image seulement |

Les quatre ont le même profil : `body_html` sans texte et une seule `<img>`.
J'ai vérifié la page HTML de N27 et H53 comme celle des Hamo : rien de plus que
l'habillage du site (panier, livraison, liste d'envies). Les sources suivantes
(432 à 509 caractères : N29, N24, N28) sont courtes mais ont un vrai texte de
spécifications.

Le problème dépasse les pages courtes : plusieurs pages longues portent aussi
une partie de leurs spécifications en image (T-Motor : 10 à 13 `<img>` ;
GEPRC : 16). C'est probablement l'origine des autres corrections « sans
citation » du pilote (arbre de l'EMAX, du Flywoo…). Je ne l'ai pas vérifié
image par image.

## Proposition

1. **Détecter à la collecte** (peu coûteux) : marquer le document « description
   en image » quand le texte de `body_html` est vide et qu'il contient une
   `<img>` (la règle de `short-sources.ts`), et garder les URL de ces images.
   Le relecteur voit alors « spécifications en image » sur la fiche, plutôt
   qu'un texte de 70 caractères sans explication.
2. **Lire l'image comme une source dérivée** : télécharger l'image de
   description avec les mêmes règles que les pages (robots.txt de
   `cdn.shopify.com`, 10 s par hôte, User-Agent identifiable), en extraire le
   texte par OCR (tesseract en local, absent de la machine aujourd'hui ; ou un
   modèle de vision), et l'enregistrer comme un document à part : texte OCR,
   URL et sha256 de l'image, `kind = image-ocr`. Les citations se vérifient
   alors avec les mêmes parseurs. Garde-fous :
   - l'OCR se trompe (`Φ5mm` peut devenir `05mm`) : une valeur issue d'une
     image n'est jamais « prouvée » seule. Elle arrive en candidat, et le
     relecteur la confirme avec le morceau d'image affiché à côté de la
     citation ;
   - la citation affichée doit montrer qu'elle vient d'une image.
3. **Sinon, une seconde source textuelle** : la page du fabricant ou d'un autre
   revendeur. Pendant la revue, c'est maintenant possible avec « nouvelle
   source : URL » (téléchargée en respectant robots.txt, enregistrée et
   vérifiée comme les autres).

Ordre conseillé : (1) tout de suite, (3) déjà disponible en revue, (2) à
mesurer sur un petit échantillon avant de l'industrialiser : taux d'erreur de
l'OCR sur les tableaux de spécifications et temps de confirmation en revue.
