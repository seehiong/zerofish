# ZeroFish

A 3D reef puzzle-defense game. Match numbered tiles using chess moves to defend the Oceanic Core, across 999 levels, a Daily Challenge and Endless Survival. Built with React, Seahill Engine, Three.js and Vite.

![Level 1: a board of numbered tiles in front of the Oceanic Core](assets/images/gameplay.png)

![Main menu](assets/images/menu.png)

The game runs entirely in the browser. It needs no server and no API key, and progress is saved in the browser's local storage.

## Run locally

You need [Node.js](https://nodejs.org/) 22.12 or newer.

```sh
npm install
npm run dev
```

Open http://localhost:3000/. The dev server also listens on your network, so a phone on the same Wi-Fi can open `http://<your-computer's-IP>:3000/`.

## Build the static site

```sh
npm run build
npm run preview
```

The build goes to `dist/`, and the preview is at http://localhost:4173/. `dist/` can be hosted on any static web host, at the domain root or in a subfolder. Opening `dist/index.html` directly from disk does not work, because browsers block JavaScript modules on `file://` pages.

## Deploy to GitHub Pages

1. Push the repository to GitHub.
2. In the repository, go to **Settings > Pages** and set **Source** to **GitHub Actions**.
3. Push to `main`, or run **Deploy to GitHub Pages** from the **Actions** tab.

The game is then at `https://<user>.github.io/<repo>/`. The workflow is [.github/workflows/deploy.yml](.github/workflows/deploy.yml).

## Check types

```sh
npm run lint
```

## Updating Seahill Engine

The bundled runtime in `vendor/seahill-engine/` was built from Seahill Engine commit `190079bc291d7e132fd65b22fa2ec0729a5c9bed`. Vite bundles it with the same Three.js installation used by the game.

In a `seahill-engine` checkout, run `npm ci` and `npm run build:runtime`. Copy `dist/runtime/index.js` and `dist/runtime/index.d.ts` into `vendor/seahill-engine/` here, update the commit above, then run `npm run lint` and `npm run build` in ZeroFish.
