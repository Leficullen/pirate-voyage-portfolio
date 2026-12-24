# pirate-voyage-portfolio

A just-for-fun portfolio told as a sea voyage. Scroll to sail a fixed route past three islands, open the treasure chests on the way, and go ashore on Workshop Isle to let the crane unpack the projects.

Built with Three.js and Vite. All models are generated in code.

## Run

```bash
npm install
```

```bash
npm run dev
```

`npm run build` writes the static site to `dist/`.

## Controls

| Action | Input |
| --- | --- |
| Sail | Scroll, swipe or arrow keys |
| Open a chest | Click it |
| Go ashore | Button at Workshop Isle |
| Unpack a project | Click a crate |
| Leave an island or close a note | Esc |

## Editing the content

- `src/journey.js`: island text (`ISLANDS`), chest notes (`CHESTS`) and projects (`PROJECTS`)
- `public/`: images, including the jolly roger (`jolly.png`)

Add `?fps` to the address to show the frame rate.
