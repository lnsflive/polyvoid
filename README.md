<p align="center">
  <a href="docs/cover-art/polyvoid-cover.png"><img src="docs/cover-art/polyvoid-cover.png" width="320" alt="PolyVoid lettering over a teal tunnel and copper shutters"></a>
</p>

<h1 align="center">PolyVoid</h1>

<p align="center">Rotate a 3D tunnel to fly through gaps and collect signal cores.</p>

<p align="center"><a href="https://jaimegonzalezjr.com/games/polyvoid/">Play PolyVoid</a> · <a href="https://portfolio.jaimegonzalezjr.com/work/polyvoid/">Portfolio</a> · <a href="#run-locally">Run locally</a></p>

## Index

- [Screenshots](#screenshots)
- [Overview](#overview)
- [Features](#features)
- [Tools and environment](#tools-and-environment)
- [Process](#process)
- [Run locally](#run-locally)
- [Verification](#verification)

## Screenshots

<table>
  <tr>
    <td><a href="docs/screenshots/desktop.png"><img src="docs/readme/screenshots/desktop.png" width="240" alt="Desktop launch screen with the tunnel and steering controls"></a></td>
    <td><a href="docs/screenshots/flight.png"><img src="docs/readme/screenshots/flight.png" width="240" alt="In flight with two shields and a flame trail after the first hit"></a></td>
    <td><a href="docs/screenshots/phone.png"><img src="docs/readme/screenshots/phone.png" width="240" alt="Phone launch screen with on-screen steering buttons"></a></td>
  </tr>
</table>

Open any screenshot for the full-resolution capture.

## Overview

PolyVoid is a single-player arcade game for desktop and mobile browsers. The player flies forward while you rotate it and the tunnel in opposite directions to line up with openings. A clear gate earns one point, and collecting its signal core adds five. A barrier costs one shield. The run ends when you lose all three.

## Features

- Steer with the left and right arrow keys, **A** and **D**, or the on-screen buttons.
- Press **Space** to launch. Press **Esc** to pause or resume, or use the pause menu to restart or return home.
- Fly through progressively narrower gaps as the course speeds up.
- Sparks trail the player. Fire starts after the first hit and grows after the second.
- Keep your best score between visits in the same browser.
- Turn on optional sound from the game header.

## Tools and environment

| Purpose | Tools |
| --- | --- |
| Application | JavaScript, HTML, CSS, and Vite |
| 3D rendering | Babylon.js and WebGL |
| Best score | Browser local storage |
| Sound | Web Audio API |
| Verification | Playwright and Chromium |

## Process

The browser build imports the original player mesh from the Unity build. Babylon.js renders it with new lighting and runs the fire and sparks using the two Unity emitters as references. Collision checks use the imported mesh. A gate awards points after the player clears it without touching a shutter.

## Run locally

Use Node.js 20.19 or later in the 20.x line, or Node.js 22.12 or later. Open the game in a browser with WebGL enabled.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite.

## Verification

```sh
npm test
npm run build
npm run preview
```

The unit tests cover tight gaps, wall contact, and core scoring. Vite writes the static build to `dist/`. Playwright with Chromium verified keyboard steering, touch controls, core collection, shield loss, restart, pause and resume, and best-score persistence after reload.
