# Goose Grounds

**Small world. Big goose energy.**

A tiny interactive 3D island built with [three.js](https://threejs.org/), home to Gerald — a goose with no adult supervision and a strong opinion about traffic cones.

**▶ Play it live: https://saulyez.github.io/goose-3js/**

## What you can do

- **Explore the island** — orbit, zoom and roam around Wobbly Pond, Picnic Point, Honk Inn and the Wild Bit.
- **Meet Gerald** — click him to honk, or follow him around with the goose cam.
- **Cause chaos** — send Gerald on a mission to knock over cones, hay bales, buckets and signs, and watch the chaos meter climb.
- **Turn the sound on** — the honk is synthesised live with the Web Audio API; there are no audio files.
- **Read the field notes** — a very unscientific guide to the island's residents.

## Controls

| Input | Action |
| --- | --- |
| Drag | Orbit the camera |
| Scroll / pinch | Zoom in and out |
| `W` `A` `S` `D` / arrow keys | Roam the grounds |
| Click the grass | Wander to that spot |
| Click Gerald / `H` | Honk |
| Click a prop | Knock it over |
| `F` | Follow Gerald |
| `C` | Chaos mode |
| `R` | Reset the world |

## Getting started

Requires [Node.js](https://nodejs.org/) 18 or newer.

```bash
npm install
npm run dev       # start the dev server at http://localhost:5173
npm run build     # production build into dist/
npm run preview   # serve the production build locally
```

## Project structure

```
index.html        Page markup: UI overlay, dialogs and loading screen
src/main.js       Renderer, camera, lighting, input, audio and the animation loop
src/world.js      Builds the island: terrain, pond, cottage, picnic area, trees and props
src/goose.js      Gerald — his model, wandering behaviour, honks and chaos runs
src/style.css     Styles for the UI overlay
vite.config.js    Vite config (relative base path for GitHub Pages)
```

All geometry is built in code from three.js primitives — there are no model, texture or audio assets to load.

## Deployment

Every push to `main` builds the site and deploys it to GitHub Pages via the workflow in [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). It can also be run by hand from the **Actions** tab.

## Built with

- [three.js](https://threejs.org/) — rendering and `OrbitControls`
- [Vite](https://vitejs.dev/) — dev server and bundler
- Web Audio API — the honk
