> The site no longer uses these pictures. Since the December 2026 redesign `site/scene.js` draws the moving picture itself, so `site/img/` is gone; an older commit still has it.

# Background art

All original, made from code for this site.

- `palace.py` models and renders the palace, pagodas, gate and bagua disc with Blender (`pip install bpy==4.5.14`, Python 3.11).
- `elements.py` models and renders the carp, bamboo, peonies, vermilion bird and volcano, with the same Blender setup.
- `clouds.py` renders cloud strips that repeat sideways (`pip install numba numpy pillow`).
- `export.py` turns the renders, named `f_LAYER.png`, into `site/img`.
- `site/scene.js` joins the layers and moves them. The `still-*` pictures are frames of it, shown before it loads and for visitors whose device asks for less motion.
