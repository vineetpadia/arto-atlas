# Arto · Mechanism Atlas

[Open the interactive atlas](https://vineetpadia.github.io/arto-atlas/)

Explore 972 animated CAD studies based on I. I. Artobolevsky’s *Mechanisms in Modern Engineering Design*. Volume I includes entries 1–912. Volume II includes entries 913–918 and 930–977. Volume III includes entries 2289–2294. The models are illustrative drafts with estimated dimensions and sampled motion. They are unsuitable for fabrication or engineering analysis.

Choose **Show me a random one** (or **Random** on mobile) to open a different mechanism. The pick follows the current search, volume and Saved filters.

Search by name or number, filter by volume, select parts to hide, or switch to a wireframe view. Drag to rotate, scroll or pinch to zoom, and use the playback slider to inspect the motion. Bookmarks are stored locally in your browser. Share a model with **Copy link**.

| Key | Action |
| --- | --- |
| Space | Play or pause |
| Left / right | Previous or next result |
| S | Random result |
| R | Reset orientation and zoom |
| / | Focus search |

## Local preview

Run `python3 -m http.server 8000` from the repository root, then open [localhost](http://localhost:8000/). The viewer loads one compressed model at a time. A WebGL-capable browser is required for interactive 3D.

The model geometry was generated with build123d. The viewer uses [Three.js](vendor/three.LICENSE.txt) and [fflate](vendor/fflate.LICENSE.txt).
