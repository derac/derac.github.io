# derac.org

The sibling Gibson project supplies the home page, assets and tracked dist
mirror. Run `npm run build:pages` there after changing the flight or menu.
That command keeps these pages intact. It does not publish the site.

Serve the checkout root over localhost for the root-relative links and
WebGPU. Run `node --test checks/*.test.mjs` for the offline timing checks.

## Pages

- /visual-art shares the card template, business card, cloud program, sound
  and bell game with /mtgindex. Herd the bell to the hand or press M.
- /cell uses WebGL 2 with renderable half-float textures. The older WebGPU
  and CPU experiments and their .cell file tools live at /cell/studio.html.
  Use the help link to open that separate studio. The new painting saves PNGs.
- /loom retains the WebGPU node editor, presets, history, audio and export.
  Tune opens the graph generation controls. On small screens use Menu.
- /data-viz currently lists San Marcos Parking. The cover illustration uses
  the local City parking, zone, lot and pedestrian snapshots. Add a poster
  anchor inside main for each new project.

## Cell

[Jonathan McCabe's interview](https://www.katevassgalerie.com/emergence-mccabe-interview)
describes four diffusing numbers and history-dependent polynomial reactions.
The new shader explores that principle with original coefficients. Two
excitable pairs interact through a four-by-four matrix. A lagged, slightly
magnified sample changes the rates locally. The display pass maps the
field and its slope to bands of pigment and highlights. The card image
comes from simulation step 150 of the default seed at 640 × 480.

The default target is 30 fps. A frame gate aims for 60 chemical updates
per second. Sustained missed frames or outstanding GPU work reduce pixel
count. Stable delivery raises it gradually to the display and memory caps.
Resizing resamples all time slices together. Device limits can prevent a
requested frame rate. Reduced motion starts paused.
