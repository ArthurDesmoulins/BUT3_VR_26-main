# A-Frame 1.8.0

**A-Frame** est une couche déclarative basée sur le HTML, construite au-dessus de **three.js**, un moteur 3D pour navigateur. **three.js** s’appuie sur **WebGL** pour afficher les images grâce à la carte graphique et sur **WebXR** pour communiquer avec le casque.

```text
Votre HTML (<a-scene>, <a-entity>, attributs)
│
A-Frame gère les entités, les composants, les événements, le mode VR
│
three.js objets 3D, matériaux, lumières, caméra
│
WebGL / WebXR rendu sur écran ou dans le casque, suivi de la tête
```

[Documentation A-Frame 1.8.0](https://aframe.io/docs/1.8.0/introduction/)

[Page Web de vos démos A-Frame](https://denis-springinsfeld.github.io/BUT3_VR_26/)

# 1. Le projet Vite + A-Frame

## 1.1 Initialisation du projet

Ouvrez le terminal de VS Code dans le dossier où vous rangerez votre projet :

```bash
npm create vite@latest td-burton -- --template vanilla
cd td-burton
npm install
npm install aframe
```

```text
## Arborescence du projet Final
td-burton/
├── .github/workflows/deploy.yml
├── public/                  (modèles et sons : ajoutés plus tard dans le TD)
│   ├── models/modele.glb
│   └── sounds/son.mp3
├── src/
│   ├── main.js
│   └── style.css
├── index.html
├── package.json
├── vite.config.js
└── .gitignore
```

## 1.2 Nettoyer le modèle de départ

Le modèle de Vite contient une démonstration à effacer :

- supprimez les images de démonstration de `public/` (`vite.svg`, `javascript.svg`, `icons.svg`, selon la version) ;
- supprimez `src/counter.js` et `src/assets/` (images de démonstration) ;
- videz `src/style.css` et remplacez par :

```css
html,
body {
  margin: 0;
  height: 100%;
  background: #0c0d10;
}
```

- remplacez `src/main.js` par le code suivant :

```js
// src/main.js
import AFRAME from "aframe";
import "./style.css";

const THREE = AFRAME.THREE; // à utiliser dans vos composants
```

- remplacez `index.html` par le code suivant :

```html
<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>TD A-Frame</title>
    <script type="module" src="/src/main.js"></script>
  </head>
  <body>
    <a-scene>
      <a-box position="0 1.6 -3" color="#999"></a-box>
    </a-scene>
  </body>
</html>
```

## 1.3 Lancer le serveur

```bash
npm run dev
```

## 1.4 Git

Créer un **dépôt GitHub** pour votre projet sur votre GitHub. Dans le terminal de VS Code, tapez les commandes suivantes (remplacez `<USERNAME>` et `<REPO_NAME>` par vos identifiants) :

```bash
git init
git add .
git commit -m "Projet Vite + A-Frame 1.8.0"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<REPO_NAME>.git
git push -u origin main
```

Vérifier que le fichier `.gitignore` est bien configuré pour ignorer les dossiers suivants :

```
node_modules
dist
```

## 1.5 GitHub Pages

Créez `vite.config.js` à la racine de votre projet avec le contenu suivant :

```js
import { defineConfig } from "vite";

// base : préfixe des chemins du site. Sur GitHub Pages, le site est publié sous
// https://identifiant.github.io/nom-du-depot/ : base doit donc valoir "/nom-du-depot/"
// (avec les deux « / »). Une valeur incorrecte donne une page blanche en production.
export default defineConfig({
  base: "/<REPO_NAME>/", // remplacez <REPO_NAME> par le nom exact de votre dépôt
});
```

Créez `.github/workflows/deploy.yml` :

```yaml
name: Deploy
on:
  push:
    branches: [main] # se déclenche à chaque push sur main
permissions:
  contents: read # lire le code
  pages: write # publier sur Pages
  id-token: write # authentification du déploiement
concurrency:
  group: pages
  cancel-in-progress: true # un nouveau déploiement annule l’ancien
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/checkout@v4 # récupère le dépôt
      - uses: actions/setup-node@v4 # installe Node
        with:
          node-version: 22 # Vite récent exige Node ≥ 20.19 ou ≥ 22.12
      - run: npm ci # installe les dépendances exactes
      - run: npm run build # fabrique le dossier dist/
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist # ce dossier sera publié
      - id: deployment
        uses: actions/deploy-pages@v4
```

> **Sur GitHub** : Settings → Pages → Build and deployment → Source : GitHub Actions.

Poussez (`git push`). Dans l’onglet Actions, le workflow tourne une minute environ ; l’adresse du site apparaît à la fin. Testez le site en production : `https://<USERNAME>.github.io/<REPO_NAME>/`

---

# 2. A-Frame - Éléments de base

**A-Frame** permet de créer des mondes 3D/VR directement en HTML grâce à une architecture **ECS (Entity-Component-System)**.

## 2.1 Architecture ECS et primitives

Dans **A-Frame**, tout objet dans l'espace est une **Entité** (`<a-entity>` ou une **primitive** comme `<a-box>`). Une entité seule est une coquille vide : on lui ajoute des **Composants** sous forme **d'attributs HTML** pour lui donner une forme, une matière, une lumière ou un comportement.

**ECS** signifie _Entity, Component, System_.

| Élément       | Définition                                                             | Exemple                                                  |
| ------------- | ---------------------------------------------------------------------- | -------------------------------------------------------- |
| **Entity**    | un objet vide dans la scène, identifié par rien d’autre que sa place   | `<a-entity>`                                             |
| **Component** | un morceau de comportement ou d’apparence qu’on branche sur une entité | `position`, `geometry`, `material`, `light`, `animation` |
| **System**    | la logique commune à tous les composants d’un même type                | le système qui gère l’audio ou le rendu                  |

Une **primitive** est une entité avec des **composants déjà choisis** :

```html
<!-- Forme courte : la primitive -->
<a-box position="0 1 -4" width="2" color="#c33"></a-box>

<!-- Forme équivalente : entité + composants -->
<a-entity
  position="0 1 -4"
  geometry="primitive: box; width: 2"
  material="color: #c33"
></a-entity>
```

Vous pouvez ajouter des **composants supplémentaires** comme `material="shader: flat; color: …"` sur une primitive.

## 2.2 Le repère 3D

```
         y (haut)
         │
         │
         ●───── x (droite)
        ╱
       ╱
      z (vers vous)
```

- **x** : droite (+) / gauche (−).
- **y** : haut (+) / bas (−). Le sol est à `y = 0`.
- **z** : vers le visiteur (+) / vers l’horizon (−). « Devant soi » correspond donc à un `z` négatif.
- **Unité** : le mètre. Un couloir de 4 m se déclare avec des valeurs autour de 4.
- **Rotations** : en degrés, autour des axes x, y, z. Une valeur positive tourne dans le sens **anti-horaire** quand on regarde l’origine depuis l’extrémité positive de l’axe (règle de la main droite : pouce dans le sens de l’axe, les doigts indiquent le sens de rotation).
- **Hauteur des yeux** : `y = 1.6`, soit la taille moyenne d’un adulte. Un objet à hauteur de regard se place à environ 1,6.

> **Pourquoi l’échelle humaine compte.** En RV, le cerveau sait mesurer. Un couloir à 2 m de large paraît oppressant, un plafond à 8 m paraît une cathédrale. Une erreur d’échelle donne une sensation de malaise ou de « jouet ».

## 2.3 Les primitives

`A-Frame` propose un ensemble de **primitives** prédéfinies qui peuvent être utilisées pour créer des objets 3D de base. Ces primitives sont des éléments HTML personnalisés qui peuvent être ajoutés à la scène en tant qu'entités.

```html
<a-box></a-box>
<a-sphere></a-sphere>
<a-cylinder></a-cylinder>
<a-plane></a-plane>
<a-sky></a-sky>
<a-camera></a-camera>
...
```

### Primitives géométriques

Les primitives géométriques sont des formes de base qui peuvent être utilisées pour créer des objets 3D simples. Elles sont définies par des attributs spécifiques qui permettent de contrôler leur apparence.

Voici quelques exemples de primitives géométriques et leurs propriétés principales :

| Primitive      | Propriétés principales                  | À savoir                                                                       |
| -------------- | --------------------------------------- | ------------------------------------------------------------------------------ |
| `<a-box>`      | `width` (x), `height` (y), `depth` (z)  | centrée sur sa position                                                        |
| `<a-plane>`    | `width`, `height`                       | une seule face visible, orientée vers +z : un sol demande `rotation="-90 0 0"` |
| `<a-cylinder>` | `radius`, `height`                      | centré en hauteur ; axe vertical par défaut                                    |
| `<a-cone>`     | `radius-bottom`, `radius-top`, `height` | pointe vers le haut ; `rotation="180 0 0"` pour pointer vers le bas            |
| `<a-sphere>`   | `radius`                                | centrée sur sa position                                                        |

**Règle de placement.** La position est celle du **centre** de l’objet. Pour poser un cube de 1 m de haut sur le sol, il faut `y = 0.5` (la moitié de la hauteur).

## 2.4 L’Inspecteur visuel 3D

Sur Firefox ou Chrome, ouvrez votre scène dans le navigateur.
Appuyez sur **Ctrl + Alt + I** dans la page. L’Inspecteur s’ouvre (il se charge depuis Internet : il faut une connexion).

| Zone   | Contenu                                                                                      |
| ------ | -------------------------------------------------------------------------------------------- |
| Gauche | l’**arbre de la scène** : toutes les entités                                                 |
| Centre | la vue 3D, avec une caméra d’inspection libre (clic droit pour tourner, molette pour zoomer) |
| Droite | les **composants** de l’entité sélectionnée, modifiables en direct                           |

Gestes utiles :

- cliquez une entité (dans l’arbre ou dans la vue) pour la sélectionner ;
- raccourcis de manipulation : **W** déplace, **E** fait tourner, **R** change l’échelle, **F** centre la vue sur la sélection ;
- le panneau d’aide de l’Inspecteur liste les autres raccourcis ;
- un bouton de copie dans le panneau de droite place le **HTML de l’entité** dans le presse-papiers.

> **Piège.** L’Inspecteur modifie la page **en mémoire**. Au rechargement, tout disparaît. Prenez l’habitude : _régler dans l’Inspecteur, copier les valeurs, les coller dans le code._

**Expérience.** Sélectionnez la boîte, appuyez sur W, déplacez-la avec les flèches colorées, puis comparez la valeur de `position` à droite avec votre HTML. Les trois nombres sont dans l’ordre x, y, z.

[Documentation Inspecteur A-Frame](https://aframe.io/docs/1.8.0/introduction/inspector.html)

### 💻 Exercice 1 : la Scène de base

Remplacez le contenu de `<body>` dans `index.html` par :

```html
<a-scene>
  <!-- Cube de 1 m de côté posé sur le sol (y = 0.5, la moitié de sa hauteur) et éloigné de 4 mètres de la caméra -->
  <a-box
    width="1"
    height="1"
    depth="1"
    position="0 0.5 -4"
    color="#62003A"
  ></a-box>
  <!-- Sol : 60 m × 60 m, tourné de -90° autour de x pour que sa face visible regarde vers le haut -->
  <a-plane
    position="0 0 -15"
    rotation="-90 0 0"
    width="60"
    height="60"
    color="#62003A"
  ></a-plane>
</a-scene>
```

`<a-scene>` est la **racine de la scène 3D**. Tout ce qui se trouve à l’intérieur est rendu par A-Frame.

`<a-box>` est une primitive qui crée un cube de 1 m de côté (valeurs par défaut). Son centre est à `y = 0.5` : il est donc posé sur le sol. Il se trouve à 4 mètres devant le visiteur (z négatif) et sa couleur est un violet foncé.

`<a-plane>` crée le sol. Un plan est vertical par défaut : une **rotation** de -90° autour de l’axe x est nécessaire pour que sa face visible soit orientée vers le haut.

Testez la scène dans le navigateur, modifiez les valeurs de position et de rotation dans l’Inspecteur, copiez-les dans votre code et observez le résultat.
Ajoutez d'autres cubes.

> Par défaut, A-Frame crée 3 primitives "invisibles" : une **caméra** et deux **lumières** (une ambiante et une directionnelle). La caméra est placée à 1,6 mètre du sol (hauteur des yeux) et regarde vers l’horizon (z négatif). Ouvrez l’Inspecteur pour vérifier la position de la caméra et des lumières.

## 2.5 Transformations géométriques

Les **composants** `position`, `rotation` et `scale` permettent respectivement de modifier la position, l'**orientation** et la **taille d'une primitive**.

### Position

Les 3 valeurs du composant position correspondent aux déplacements selon les axes X, Y et Z.

```html
<a-box position="2 1 -5"></a-box>
```

### Rotation

Les 3 valeurs du composant rotation représentent les angles de rotation (exprimés en degrés) autour des axes X, Y et Z.

```html
<a-box rotation="0 45 0"></a-box>
```

### Scale

Les 3 valeurs du composant scale correspondent aux facteurs d'échelle selon les axes X, Y et Z. La valeur par défaut est `1 1 1` (taille normale). Une valeur de `2 2 2` double la taille dans toutes les directions.

```html
<a-box scale="2 1 0.5"></a-box>
<!-- Box 2x plus large, hauteur normale, moitié moins profonde -->
```

## 2.6 Hiérarchie d'objets

En modélisation 3D, il peut être commode de placer un objet relativement à un autre. Lorsque l'élément parent dans la hiérarchie est deplacé, tous les éléments enfants sont automatiquement affectés par cette transformation géométrique.

```html
<a-sphere position="0 2 -5">
  <a-box position="-1 2 0"></a-box>
  <a-box position="1 2 0"></a-box>
</a-sphere>
```

La position relative de la première primitive `<a-box>` par rapport à la primitive `<a-sphere>` est de "-1 2 0" mais sa position absolue est égale à "-1 4 -5"

---

# 3. L'entité `<a-scene>` - L’atmosphère Burton : le fond et le brouillard

**Objectif.** Donner à la scène son ambiance en réglant le **fond** et le **brouillard** à partir des couleurs définies.

| Réglage      | Rôle                                                                             | Où l’écrire             |
| ------------ | -------------------------------------------------------------------------------- | ----------------------- |
| `background` | couleur de fond de la scène (le « ciel », ce qu’on voit où il n’y a aucun objet) | attribut de `<a-scene>` |
| `fog`        | fait fondre les objets lointains dans une couleur                                | attribut de `<a-scene>` |

```html
<a-scene
  background="color: #A61730"
  fog="type: exponential; color: #A61730; density: 0.2"
></a-scene>
```

### 3.1 Comment fonctionne le brouillard

Dans **A-Frame** (et Three.js), le composant fog permet de masquer l'horizon et de donner de la profondeur à la scène en fondant progressivement les objets dans une couleur donnée selon leur distance par rapport à la caméra.
Le brouillard est un **effet gratuit** : il ne coûte presque rien au processeur graphique.

Il existe deux types de brouillard : linear (linéaire) et exponential (exponentiel).

La différence entre linear (linéaire) et exponential (exponentiel) réside dans la courbe mathématique qui calcule l'opacité du brouillard en fonction de la distance :

- **Brouillard linéaire** (`type: linear`) : il commence à la distance `near` et devient total à `far`.

```html
fog="type: linear; color: #16181d; near: 2; far: 14"
```

- **Brouillard exponentiel** (`type: exponential`) : un seul réglage, `density`.
  Plus density est élevé (ex: 0.1), plus le brouillard est épais près du joueur.

```html
fog="type: exponential; color: #16181d; density: 0.1"
```

### 💻 Exercice 2 : fond et brouillard

Ajouter une couleur de fond et un brouillard à votre scène, testez les deux types et comparez les effets. N'oubliez pas de régler les couleurs du brouillard et de la scène pour qu’elle corresponde à l’ambiance recherchée.
Ajoutez plusieurs cubes sur le sol pour mieux visualiser l’effet du brouillard sur la profondeur de la scène.

---

# 4. Les entités lumière et matériaux

L'ajout de **lumières** permet d'améliorer le réalisme d'une scène 3D. A-Frame propose plusieurs types de lumières, que l'on déclare soit avec la primitive `<a-light>`, soit avec le composant `light` sur une `<a-entity>` (les deux formes sont équivalentes, comme au chapitre 2.1).

> [!WARNING]
> Tant que vous n'ajoutez aucune lumière, A-Frame en crée deux par défaut (une ambiante `#BBB` et une directionnelle). **Dès que vous ajoutez votre première lumière, ces deux lumières disparaissent** : la scène peut donc paraître soudain plus sombre.

## 4.1. Types de lumières

| Type          | Image mentale                                          | Réglages clés                                                   |
| ------------- | ------------------------------------------------------ | --------------------------------------------------------------- |
| `ambient`     | le « jour » qui éclaire tout, sans direction ni ombre  | `color`, `intensity`                                            |
| `directional` | le soleil : rayons parallèles venant d'une direction   | `color`, `intensity`, `castShadow`                              |
| `point`       | une ampoule nue qui rayonne dans toutes les directions | `intensity`, `distance`, `decay`                                |
| `spot`        | un projecteur à cône                                   | `intensity`, `distance`, `decay`, `angle`, `penumbra`, `target` |

> **Intensité.** Dans A-Frame 1.8, l'`intensity` par défaut vaut **3.14** pour tous les types. Les valeurs des exemples ci-dessous sont des points de départ : réglez-les à l'œil dans l'Inspecteur.

### Lumière ambiante

```html
<a-light type="ambient" color="#FFF" intensity="3.14"></a-light>
```

```html
<!-- Autre manière de définir une lumière ambiante -->
<a-entity light="type: ambient; color: #FFF; intensity: 3.14"></a-entity>
```

La **lumière ambiante** éclaire uniformément tous les objets de la scène, sans direction ni ombre. Elle est utile pour éviter que certaines zones soient complètement noires. Sa `position` n'a aucun effet.

### Lumière directionnelle

```html
<a-light
  type="directional"
  color="white"
  intensity="1"
  position="1 2 1"
></a-light>
```

La **lumière directionnelle** simule une source très lointaine (le soleil) : tous les rayons sont parallèles. Seule la **direction** compte : les rayons vont de `position` vers l'origine (`0 0 0`), donc `1 2 1` ou `10 20 10` donnent le même éclairage, mais la distance de la lumière influe sur les ombres portées.

### Lumière ponctuelle

```html
<a-light
  type="point"
  color="white"
  intensity="3"
  distance="8"
  decay="2"
  position="0 2 0"
></a-light>
```

La **lumière ponctuelle** émet des rayons dans toutes les directions à partir d'un point donné. L'attribut `position` permet de définir la position de la lumière dans la scène.

Deux réglages contrôlent son atténuation :

- `distance` : distance à partir de laquelle la lumière devient nulle (`0` = portée infinie, valeur par défaut) ;
- `decay` : vitesse à laquelle la lumière s'affaiblit avec la distance (1 par défaut ; `2` correspond à une atténuation réaliste, mais la lumière paraît alors plus faible : augmentez `intensity`).

### Lumière projecteur

```html
<a-light
  type="spot"
  color="white"
  intensity="3"
  angle="30"
  penumbra="0.2"
  position="0 2 0"
  rotation="-90 0 0"
></a-light>
```

La **lumière projecteur** s'apparente à une lumière ponctuelle mais n'émet qu'un cône de lumière dans une direction donnée. `position` place la lampe, `angle` règle l'ouverture du cône (en degrés) et `penumbra` (0 à 1) adoucit le bord du cône.

**Direction.** Sans `target`, le spot éclaire selon son axe **-Z**. Avec `rotation="-90 0 0"` (règle de la main droite autour de x), cet axe pointe vers le bas : le spot éclaire le sol. Vous pouvez aussi viser un objet avec `target="#mon-objet"`.

### 💻 Exercice 3 : ajouter des lumières

Testez les quatre types de lumière dans votre scène. Commencez par une lumière ambiante, puis ajoutez une directionnelle, une ponctuelle et un spot. Ajustez les paramètres pour obtenir l'effet souhaité.

## 4.2. Ombres portées

Pour ajouter encore plus de réalisme, une lumière peut générer des ombres portées. Trois conditions sont nécessaires :

1. la lumière active les ombres avec `castShadow: true` ;
2. un objet **produit** une ombre avec `shadow="cast: true"` ;
3. un objet **reçoit** l'ombre (sol, mur) avec `shadow="receive: true"`.

```html
<a-light
  type="directional"
  intensity="1"
  position="1 3 1"
  light="castShadow: true"
></a-light>

<a-plane
  rotation="-90 0 0"
  width="10"
  height="10"
  color="#62003A"
  shadow="receive: true"
></a-plane>

<a-box
  position="0 0.5 -2"
  rotation="0 45 0"
  color="#4CC3D9"
  shadow="cast: true"
></a-box>
```

> **Budget casque.** Les ombres sont utiles sur ordinateur, mais à éviter sur un casque autonome. Restez alors à 4 lumières max (1 ambient, 2 points, 1 spot) : chaque lumière dynamique et chaque ombre coûtent cher.

## 4.3. Matériaux

Donner de la matière aux surfaces (sol mouillé, murs mats, néon) et les éclairer avec des lumières qui s'atténuent avec la distance.

### `standard` et `flat`

Le composant `material` choisit un **shader** (le petit programme qui calcule la couleur d’un pixel).

| Shader                  | Réaction à la lumière                       | Réglages                                                  | Usage                                      |
| ----------------------- | ------------------------------------------- | --------------------------------------------------------- | ------------------------------------------ |
| `standard` (par défaut) | **oui** : modèle physique (PBR)             | `color`, `roughness`, `metalness`, `emissive`, `opacity`… | sol, murs, objets                          |
| `flat`                  | **non** : la couleur s’affiche telle quelle | `color`, `opacity`                                        | néon, écran, ce qui « brille de lui-même » |

> Une primitive avec seulement `color="#…"` utilise `standard`.

### Comparaison guidée

**Expérience.** Placez côte à côte deux sphères de même couleur :

```html
<a-sphere
  position="-0.5 1.2 -1"
  radius="0.2"
  material="shader: standard; color: #dff1ff"
></a-sphere>
<a-sphere
  position="0.5 1.2 -1"
  radius="0.2"
  material="shader: flat; color: #dff1ff"
></a-sphere>
```

Mettez **toutes** les lumières de la scène à `intensity: 0` (y compris l'ambiante) : la sphère `standard` devient noire, la `flat` reste claire. Rallumez : la `standard` retrouve du volume (ombrage), la `flat` reste un disque plat.

**Alternative.** Un matériau `standard` avec `emissive: #dff1ff; emissiveIntensity: 1` brille aussi, tout en gardant son ombrage.

**Comparaison**

|                      | `flat`                                 | `emissive` + `standard`                 |
| -------------------- | -------------------------------------- | --------------------------------------- |
| Réagit à la lumière  | non                                    | oui                                     |
| Relief / ombrage     | aucun (aplat)                          | oui                                     |
| Brille dans le noir  | oui (toujours à pleine couleur)        | oui, selon `emissiveIntensity`          |
| Contrôle de la lueur | non (soit la couleur, soit rien)       | oui (`emissiveIntensity`)               |
| Coût                 | le plus léger                          | un peu plus lourd (calculs PBR)         |
| Usage                | lampes, néons, écrans, style « aplat » | objet qui brille **et** garde du volume |

> Avec `emissive`, pensez à définir aussi une `color` de base : sans elle, le matériau est blanc.

### 💻 Exercice 4 : éclairer la scène et jouez avec les effets lumineux

1. Ajoutez une lumière **ambiante** faible et colorée pour l'ambiance Burton.
2. Ajoutez des sphères ou des cubes avec un matériau `standard` ou `flat` pour voir l'effet de la lumière.

---

# 5. Importer un modèle 3D

**Objectif.** Afficher un modèle 3D téléchargé.

## 5.1 Le format glTF / GLB

**glTF** est le format 3D standard du web, surnommé « le JPEG de la 3D ».

| Extension | Contenu                                                              | À utiliser                                          |
| --------- | -------------------------------------------------------------------- | --------------------------------------------------- |
| `.gltf`   | un fichier texte (JSON) plus des fichiers séparés (`.bin`, textures) | rarement, à cause des fichiers multiples            |
| `.glb`    | tout dans **un seul** fichier binaire                                | **oui** : un fichier à copier, un fichier à charger |

Un fichier glTF contient : des maillages (_meshes_), des matériaux PBR (couleur, rugosité, métal, textures), une hiérarchie de nœuds nommés, parfois des animations.

## 5.2 Choisir un modèle sur Poly Pizza

[Poly Pizza](https://poly.pizza) propose des modèles **low-poly** (peu de triangles), parfaits pour un casque autonome.

Téléchargez au format **GLB** et rangez le fichier dans `public/models/plant.glb`.

**Inspecter le fichier avant de coder.** Un visualiseur glTF en ligne (par exemple celui de Don McCurdy) affiche l’arbre des nœuds, les matériaux et les dimensions. Vous y verrez comment le modèle est découpé.

Avec Blender, vous pouvez aussi ouvrir le fichier `.glb` pour vérifier l’échelle et l’orientation. Le modèle peut être trop grand ou trop petit, ou mal orienté : vous pourrez le corriger dans Blender avant de l’exporter.
Pour chaque modèle :

- réglez le Base Color du matériau (ex #62003A) ;
- mettez Roughness à 1 et Metallic à 0 ;
- exportez en .glb avec les matériaux activés, sous le même nom, dans public/models/.

## 5.3 Précharger avec `<a-assets>`

```html
<a-scene>
  <a-assets timeout="10000">
    <a-asset-item id="plant-glb" src="models/plant.glb"></a-asset-item>
  </a-assets>
  ...
</a-scene>
```

Le fonctionnement :

1. A-Frame **attend** que tous les éléments de `<a-assets>` soient chargés avant de démarrer la scène : le visiteur n’assiste pas à une apparition tardive des objets ;
2. `timeout="10000"` laisse 10 secondes ; par défaut, c’est 3 secondes, ce qui est court pour un modèle lourd ;
3. chaque `<a-asset-item>` reçoit un `id` : on le désigne ensuite par `#id`.

> `<a-assets>` doit être **le premier enfant** de `<a-scene>` (avant les entités qui s’en servent).

## 5.4 Afficher le modèle

```html
<a-entity position="0 0 -9">
  <a-gltf-model src="#plant-glb"></a-gltf-model>
</a-entity>
```

Le modèle n’a pas votre échelle : les créateurs travaillent chacun avec leur unité. Vérifiez :

- ouvrez l’Inspecteur (Ctrl + Alt + I) et ajustez `scale` jusqu’à obtenir une hauteur d’environ 2,2 m ;
- si nécessaire, ajustez `position` pour que le modèle soit bien placé dans la scène.

### 💻 Exercice 5 : importer un modèle 3D

Importez un modèle 3D de votre choix dans la scène. Vérifiez l’échelle et l’orientation dans l’Inspecteur, puis ajustez les valeurs de `scale` et `rotation` pour qu’il s’intègre correctement dans votre environnement.

---

# 6. Animation

**A-Frame** propose un système d'animation simple : le composant `animation` anime n'importe quelle propriété d'une entité (position, rotation, échelle, couleur, intensité d'une lumière…). Il ne fait pas de simulation physique, ni ne joue les animations d'un fichier GLB.

## 6.1. Une première animation

```html
<a-box
  position="0 1 -3"
  animation="property: rotation; from: 0 0 0; to: 0 360 0; loop: true; dur: 3000; easing: linear"
></a-box>
```

- `from` / `to` : valeurs de départ et d'arrivée. Précisez toujours `from` : sinon A-Frame lit la valeur courante de l'entité, ce qui peut donner des résultats instables.
- `loop: true` répète l'animation à l'infini.
- `easing: linear` : vitesse constante. **Sans lui**, le défaut est `easeInQuad` : le mouvement accélère à chaque tour puis repart brusquement, ce qui paraît saccadé pour une rotation continue.

## 6.2. Paramètres principaux

| Paramètre     | Description                                                             | Défaut          |
| ------------- | ----------------------------------------------------------------------- | --------------- |
| `property`    | Propriété à animer (`position`, `rotation`, `scale`, `material.color`…) | —               |
| `from`        | Valeur de départ                                                        | valeur courante |
| `to`          | Valeur d'arrivée                                                        | —               |
| `dur`         | Durée d'un cycle, en millisecondes                                      | `1000`          |
| `delay`       | Attente avant le départ, en millisecondes                               | `0`             |
| `loop`        | Nombre de répétitions (`true` = infini ; `0` = une seule fois)          | `0`             |
| `dir`         | Sens : `normal`, `reverse` ou `alternate` (aller-retour)                | `normal`        |
| `easing`      | Courbe de vitesse (`linear`, `easeInOutSine`, `easeInOutQuad`…)         | `easeInQuad`    |
| `startEvents` | Événements qui lancent (ou relancent) l'animation                       | —               |
| `pauseEvents` | Événements qui mettent l'animation en pause                             | —               |

> [Documentation animation](https://aframe.io/docs/1.8.0/components/animation.html)

## 6.3. Aller-retour, couleur et animations multiples

`dir: alternate` fait aller-retour entre `from` et `to` : idéal pour un balancement, un pouls ou un néon qui respire.

```html
<!-- Une lampe qui pulse doucement -->
<a-light
  type="point"
  color="#F2754A"
  position="0 2 -4"
  animation="property: light.intensity; from: 2; to: 8; dir: alternate; loop: true; dur: 1500; easing: easeInOutSine"
></a-light>
```

On peut animer une sous-propriété avec un point, par exemple la couleur d'un matériau :

```html
<a-sphere
  position="0 1.2 -4"
  radius="0.3"
  animation="property: material.color; from: #62003A; to: #F2754A; dir: alternate; loop: true; dur: 2000"
></a-sphere>
```

Pour animer **plusieurs propriétés** de la même entité, donnez un nom à chaque animation avec la syntaxe `animation__nom` :

```html
<a-box
  position="0 1 -3"
  animation__spin="property: rotation; from: 0 0 0; to: 0 360 0; loop: true; dur: 4000; easing: linear"
  animation__pulse="property: scale; from: 1 1 1; to: 1.2 1.2 1.2; dir: alternate; loop: true; dur: 800"
></a-box>
```

## 6.4. Exemple : faire osciller le ventilateur

Un ventilateur de plafond est accroché à un point fixe : s'il se balance, il tourne autour de **son point d'attache** (le plafond), pas de son centre. Il faut donc un **pivot** : une entité vide placée au point d'attache, qui contient le ventilateur.

```html
<a-assets>
  <a-asset-item
    id="ventilateur-glb"
    src="models/ventilateurc.glb"
  ></a-asset-item>
</a-assets>

<!-- Pivot au point d'attache (plafond) : c'est lui qui oscille -->
<a-entity
  position="0 5 -7.5"
  animation="property: rotation; from: 0 0 -5; to: 0 0 5; dir: alternate; loop: true; dur: 3000; easing: easeInOutSine"
>
  <!-- Le ventilateur, descendu sous le pivot, qui tourne sur lui-même -->
  <a-entity
    position="0 -3.2 0"
    scale="0.03 0.03 0.03"
    animation="property: rotation; from: 0 0 0; to: 0 360 0; loop: true; dur: 1500; easing: linear"
  >
    <a-gltf-model src="#ventilateur-glb"></a-gltf-model>
  </a-entity>
</a-entity>
```

- Le **pivot** oscille autour de l'axe z (de -5° à 5°) : le ventilateur se balance comme un pendule. `dir: alternate` fait l'aller-retour et `easeInOutSine` ralentit aux extrémités, comme un vrai balancement.
- L'entité **intérieure** tourne autour de l'axe vertical (`easing: linear`, rotation régulière).
- Chaque entité n'a qu'**une** animation par propriété : les deux mouvements se combinent grâce à la hiérarchie (voir 2.6).
- `position="0 -3.2 0"` : le ventilateur mesure environ 3,2 m une fois mis à l'échelle (0,03), son sommet est donc au niveau du pivot. Ajustez si votre modèle est différent.

> [!WARNING]
> Le composant `animation` anime une **entité**, pas un nœud interne du modèle.

### 💻 Exercice 6 : animer la scène

Ajoutez des animations à votre scène : un ventilateur qui tourne, une lumière qui pulse, un objet qui se balance. Testez différents réglages de vitesse et d'amplitude pour obtenir l'effet souhaité.

---

# 7. Le son spatialisé

**Objectif.** Donner une présence physique au lieu (ronronnement d’un néon ou d’un réfrigérateur au loin, grincement d’une porte) et guider le visiteur dans le brouillard grâce à l’audio 3D.

Dans l’œuvre de Carl Burton, le son joue un rôle d’orientation : dans un espace plongé dans la brume, **l’oreille perçoit le lieu avant l’œil**. En réalité virtuelle, le moteur audio d’A-Frame simule la perception humaine (rendu binaural HRTF) : si une source sonore est devant vous et que vous tournez la tête à gauche, le son bascule automatiquement dans l’oreille droite.

## 7.1. Audio 3D (`positional`) et ambiance globale

Le composant `sound` permet d’attacher une source sonore à n’importe quelle entité de la scène. Deux modes existent selon le rôle du son :

| Mode                    | Réglage                           | Image mentale                                                                                                | Usage dans le projet                                                               |
| ----------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| **Son spatialisé (3D)** | `positional: true` _(par défaut)_ | Un haut-parleur posé sur l’objet dans la pièce : le volume baisse quand on s’éloigne et tourne avec la tête. | Compresseur du frigo, grésillement d’un néon, ouverture d’une porte, goutte d’eau. |
| **Son ambiant (2D)**    | `positional: false`               | Un casque audio diffusant une musique de fond uniforme partout dans l’espace.                                | Nappe musicale qui envahit la scène lors de la mutation.                           |

## 7.2. Précharger et placer un son

Comme pour les modèles `.glb` (chapitre 5.3), les fichiers audio (`.mp3`, `.ogg` ou `.wav`) se rangent dans le dossier `public/sounds/` et se préchargent dans `<a-assets>` avec la balise HTML `<audio>`.

```html
<a-scene>
  <a-assets timeout="10000">
    <audio id="son-drone" src="sounds/drone-a.mp3" preload="auto"></audio>
  </a-assets>

  <!-- Source sonore 3D attachée à la position du premier cube -->
  <a-entity
    position="0 .5 -4"
    sound="src: #son-drone; autoplay: true; loop: true; volume: 1.5; refDistance: 1.5; rolloffFactor: 1.5"
  ></a-entity>
</a-scene>
```

### Réglages principaux du composant `sound`

| Propriété       | Défaut  | Description                                                                                                                                                                                                                      |
| --------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src`           | —       | Identifiant de la balise `<audio>` (`#mon-son`) ou chemin direct du fichier.                                                                                                                                                     |
| `autoplay`      | `false` | Démarre la lecture dès le chargement de la scène (soumis au blocage des navigateurs, voir 7.5).                                                                                                                                  |
| `loop`          | `false` | Joue le son en boucle infinie (indispensable pour un bourdonnement électrique ou une ambiance).                                                                                                                                  |
| `volume`        | `1`     | Puissance sonore de base (peut dépasser `1` pour amplifier un fichier faible).                                                                                                                                                   |
| `positional`    | `true`  | Active (`true`) ou désactive (`false`) la spatialisation 3D.                                                                                                                                                                     |
| `refDistance`   | `1`     | Distance en mètres autour de l’objet où le son est entendu à 100 % de son volume.                                                                                                                                                |
| `rolloffFactor` | `1`     | Vitesse à laquelle le volume diminue quand le visiteur s’éloigne.                                                                                                                                                                |
| `on`            | —       | Nom de l’événement qui déclenche la lecture du son (ex. : `click` ou `ouvrir`). Dans une seconde partie du TD, nous verrons comment utiliser cette propriété pour déclencher des sons en réponse à des actions de l’utilisateur. |

## 7.3. Régler la portée dans le brouillard (`refDistance` et `rolloffFactor`)

Lorsque `positional: true` est actif, deux paramètres permettent de sculpter l’espace sonore comme on règle la portée d’une lumière :

- **Pour un point d’appel au fond de la scène** (ex. : le bourdonnement d'un objet à 9 mètres) : utilisez `refDistance: 1.5` et `rolloffFactor: 1.2`. Le visiteur l’entend faiblement dès son arrivée, ce qui l’incite à avancer dans la brume.

- **Pour un détail très localisé** (ex. : le grésillement d’un néon au plafond) : utilisez `refDistance: 0.6` et `rolloffFactor: 3`. Le son n’apparaît que lorsque le visiteur passe juste sous le tube, puis s’efface derrière lui.

```html
<!-- Néon au plafond : son très localisé au passage du visiteur -->
<a-cylinder
  position="0 3.05 -3"
  rotation="0 0 90"
  radius="0.035"
  height="2.6"
  material="shader: flat; color: #dff1ff"
  sound="src: #son-neon; autoplay: true; loop: true; volume: 0.8; refDistance: 0.6; rolloffFactor: 3"
></a-cylinder>
```

## 7.4. Débloquer le son dans le navigateur (Écran d’entrée)

> [!WARNING]
> Par mesure de sécurité, tous les navigateurs modernes (ainsi que le navigateur du casque Meta Quest) **bloquent la lecture automatique du son (`autoplay: true`)** tant que l’utilisateur n’a pas effectué au moins un clic sur la page. Sans interaction initiale, la scène reste muette.

La solution la plus propre consiste à placer un écran d’accueil minimaliste par-dessus la scène dans `index.html`. Au clic, il disparaît en fondu et réveille le moteur audio d’A-Frame.

### 1. Dans `index.html` (juste avant `<a-scene>`)

```html
<div id="ecran-entree">
  <p>METTEZ UN CASQUE AUDIO</p>
  <button id="btn-entrer">ENTRER DANS LE LIEU</button>
</div>
```

### 2. Dans `src/style.css`

```css
#ecran-entree {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: #0c0d10;
  color: #dff1ff;
  font-family: monospace;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1.5rem;
  transition: opacity 1s ease;
}

#btn-entrer {
  background: transparent;
  color: #dff1ff;
  border: 1px solid #dff1ff;
  padding: 0.8rem 1.6rem;
  font-family: inherit;
  cursor: pointer;
}
```

### 3. Dans `src/main.js`

```js
window.addEventListener("DOMContentLoaded", () => {
  const ecran = document.getElementById("ecran-entree");
  const bouton = document.getElementById("btn-entrer");

  bouton.addEventListener("click", () => {
    // 1. Masquer l'écran d'accueil
    ecran.style.opacity = "0";
    setTimeout(() => ecran.remove(), 1000);

    // 2. Réveiller le contexte audio et lancer les sons en autoplay
    const scene = document.querySelector("a-scene");
    if (
      scene.audioListener &&
      scene.audioListener.context.state === "suspended"
    ) {
      scene.audioListener.context.resume();
    }

    document.querySelectorAll("[sound]").forEach((el) => {
      const comp = el.components.sound;
      if (comp && comp.data.autoplay && !comp.isPlaying) {
        comp.playSound();
      }
    });
  });
});
```

### 💻 Exercice 7 : Habiller votre scène avec du son

1. Téléchargez 3 fichiers courts (`.mp3` ou `.ogg`) sur [Freesound](https://freesound.org) (ou enregistrez-les vous-même) : un bourdonnement électrique, un bruit d’ouverture (porte/casier) et une nappe sonore calme. Placez-les dans `public/sounds/`.

2. Ajoutez l’écran d’entrée pour débloquer l’audio au clic.

3. Placez le bourdonnement en boucle (`positional: true`) sur l’objet au fond de la scène et ajustez `refDistance` et `rolloffFactor` pour qu’il s’intensifie à mesure que vous marchez vers lui.

> [!NOTE]
> **Format des fichiers audio.** Privilégiez le format **`.mp3`** (universel) ou **`.ogg`** (très léger et idéal pour les boucles sans micro-blanc à la reprise). Évitez les fichiers `.wav` non compressés de plusieurs dizaines de mégaoctets qui ralentissent le chargement sur casque VR.

---
