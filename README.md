# Paw

[Explore the wallpaper gallery](https://junglebadger.github.io/paw-gallery/)

Pick a scene and a style, then drag the divider between day and night. Copy the address to share the exact view.

Use the left and right arrow keys to change scenes. Press **1** for Ghibli, **2** for Realistic, **3** for Cyberpunk, **4** for [Tarsila do Amaral](https://junglebadger.github.io/paw-gallery/#the-clover-curl/tarsila/split/48) or **5** for [Pop Art](https://junglebadger.github.io/paw-gallery/#karsu/pop/split/50). Press **D** or **N** for day or night, **S** for the split view and **F** for full screen.

## Publishing

GitHub Pages serves `docs/` on `main`. The viewer reads `scenes.json` when opened and loads only the artwork needed for the selected scene. Each style has a day and night WebP pair. The publishing tool adds the catalog entry and its preview files in one commit. Existing links use the scene ID and stay valid when the order changes.
