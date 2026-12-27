# Strength

A timer for the Orange general strength set. It runs in the browser, works offline once opened, and can be added to a phone's Home Screen.

**Live page:** https://warpling.github.io/strength/

## Change something

Every change saved to the `main` branch goes live by itself, usually within a couple of minutes.

- **On github.com:** open a file, press the pencil, edit, then "Commit changes".
- **On a computer:** clone the repository, edit, commit and push.

If a change breaks the page, undo that commit and it goes back to how it was.

## Edit the workout

The exercises are in [`orange.js`](orange.js), in the order they run:

```js
{ name: "Flutter Kicks", seconds: 60, motion: "flutter-kicks",
  notes: "On your back, legs straight and 6 inches off the ground. Small alternating flutter kicks." },
```

- `seconds`: how long it lasts. The bars and the total time follow from it.
- `switchesSides: true`: says "Switch sides" halfway.
- `motion`: which figure to show. Leave it out if there isn't one. The names are at the bottom of `figure/motions.js`.

Keep the quotes, commas and brackets as they are, or the page won't load.

## Run it on a computer

There is nothing to install or build. In this folder, run:

```
python3 -m http.server 8765
```

Then open http://localhost:8765. Opening `index.html` directly doesn't work, because browsers block the scripts.

## Where things are

| File | What it does |
| --- | --- |
| `orange.js` | The workout |
| `style.css` | Colors, type and layout, including dark mode and landscape |
| `index.html` | The page's structure and icons |
| `app.js` | The list, the workout screen and its transitions |
| `clock.js` | The timer |
| `cues.js` | Beeps and spoken cues |
| `figure/motions.js` | How the figure moves in each exercise |
| `figure/skeleton.js` | The figure's body and joints |
| `figure/shader.js`, `figure/figure.js` | How the figure is drawn |
| `sw.js` | Offline copy. Add any new file to its list |
