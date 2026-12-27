# ZeroFish

A 3D reef puzzle-defense game. Match numbered tiles using chess moves to defend the Oceanic Core, across 999 levels, a Daily Challenge and Endless Survival. Built with React, Three.js and Vite.

**Play it now: https://seehiong.github.io/zerofish/**

![Level 1: a board of numbered tiles in front of the Oceanic Core](assets/images/gameplay.png)

![Main menu](assets/images/menu.png)

![On a phone: the main menu, level 1, and the Trench Sovereign boss on level 30](assets/images/phone.png)

The game runs entirely in the browser. It needs no server and no API key, and progress is saved in the browser's local storage. It plays on computers and phones, in English and Chinese, and can be installed as an app.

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

## Check types

```sh
npm run lint
```
