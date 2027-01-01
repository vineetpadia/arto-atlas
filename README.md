# Arto · Mechanism Atlas

[Open the interactive atlas](https://vineetpadia.github.io/arto-atlas/)

Explore 4,355 animated CAD studies based on I. I. Artobolevsky’s *Mechanisms in Modern Engineering Design*, across Volumes I–V. Volume I contains 912 studies, Volume II 1,166, Volume III 605, Volume IV 565 and Volume V 1,107. Coverage of Volumes II–V is partial. The gallery contains rendered models and animation data, not book scans or private review notes. The models are illustrative drafts with estimated dimensions and sampled motion. They are unsuitable for fabrication or engineering analysis.

Some studies illustrate a possible reconstruction rather than the printed dimensions. In particular, 747 and 748 use adjusted rocker lengths to demonstrate approximate dwell, and 3306 uses an inferred reversing input to show oscillation. Hydraulic motions illustrate valve sequences, not simulated pressure responses.

Choose **Show me a random one** (or **Random** on mobile) to open a different mechanism. The pick follows the current search, volume and Saved filters.

**Display** opens live settings: visual style (edge lines, hidden lines, wireframe, X-ray), automatic part colouring, materials, section view, backgrounds and projection. Choices stay in your browser.

Search by name or number, filter by volume, select parts to hide, or switch to a wireframe view. Drag to rotate, scroll or pinch to zoom, and use the playback slider to inspect the motion. Bookmarks are stored locally in your browser. Share a model with **Copy link**.

| Key | Action |
| --- | --- |
| Space | Play or pause |
| Left / right | Previous or next result |
| S | Random result |
| R | Reset orientation and zoom |
| D / E / X | Display settings / edge lines / section view |
| / | Focus search |

## Starting views

Each study has a recommended angle based on component visibility, motion and comparison with the printed diagram. **Other angle** (V) offers another perspective. **Recommended** (R) restores the starting camera. Front, side, top and isometric views remain available.

Where a casing obscures the mechanism, **See inside** makes selected parts translucent. Switch it off to see their solid surfaces; this preference carries over to other models. Manual sections and line-drawing modes override this effect. No geometry is removed.

`catalog.json` stores `home` as three XYZ Euler angles in radians relative to the drawing basis, followed by any translucent part indices. `alternate` contains just the other three angles. Recheck both views and the indices when replacing a model, especially if part order changes.

## Playback

Some bearings and indexing mechanisms need several shaft turns to repeat. Their time slider follows the current revolution; use **Restart** in Display to return to the first turn. No. 15 settles once after starting. No. 537 shows the feed strip through a fixed window so the recycled ends stay out of sight. The stock is pre-slotted; the animation does not simulate fracture.

Rigid parts follow a screw motion between poses so a rotating shaft stays on its axis. Some assemblies use extra samples near rapid changes. On cropped chain runs, a link leaving one end reappears at the other without crossing through the wheel. A cycle may still restart from a different end pose. These animations do not simulate contact forces.

## Local preview

Run `python3 -m http.server 8000` from the repository root, then open [localhost](http://localhost:8000/). The viewer loads one compressed model at a time. A WebGL-capable browser is required for interactive 3D.

The model geometry was generated with build123d. The viewer uses [Three.js](vendor/three.LICENSE.txt) and [fflate](vendor/fflate.LICENSE.txt).
