# Helldivers 2 Random Loadout

Just an AI generated random loadout generator.

A small static page that rolls a random four-stratagem loadout for Helldivers 2.

- **Restricted mode**: at most one vehicle, one backpack and one support weapon. Support weapons that come with a backpack (Recoilless Rifle, Autocannon, Spear, Airburst, W.A.S.P., Apex, Cremator, C4 Pack, Belt-Fed GL, Maxigun) use up the backpack slot too.
- **Pure random**: any four distinct stratagems from the pool.
- **Pool**: turn whole warbonds or single stratagems on and off. Choices are saved in the browser.
- Tap a rolled stratagem to reroll only that slot.

No build step and no dependencies: `index.html`, `style.css`, `app.js`, `data.js` and `icons/`.

## Run locally

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

## Host on GitHub Pages (free)

1. Push this folder to a GitHub repository (it must be public on a free account).
2. In the repository: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch `main`, folder `/ (root)`, then **Save**.
3. After a minute the site is at `https://<your-username>.github.io/<repository-name>/`.

## Update the stratagem list

When a new warbond adds stratagems, run:

```sh
python3 tools/update_data.py
```

It reads the wiki's stratagem table, rewrites `data.js` and downloads any new icons. Add new warbond names to `WARBOND_ORDER` in the script to keep them in release order.

## Credits

Stratagem data and icons come from the [Helldivers Wiki](https://helldivers.wiki.gg/wiki/Stratagems). Fan-made; not affiliated with Arrowhead Game Studios or Sony Interactive Entertainment.
