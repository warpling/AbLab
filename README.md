# AbLab

A timer for strength workouts. It runs in the browser, works offline once opened, and can be added to a phone's Home Screen.

**Live page:** https://warpling.github.io/strength/

## Change something

Every change saved to the `main` branch goes live by itself, usually within a couple of minutes.

- **On github.com:** open a file, press the pencil, edit, then "Commit changes".
- **On a computer:** clone the repository, edit, commit and push.

If a change breaks the page, undo that commit and it goes back to how it was.

## Change the passcode

The site opens when the pecs and abs on the lock screen are pressed in the right order. Whatever was pressed before doesn't matter.

1. Open https://warpling.github.io/strength/#new-code and press the new sequence.
2. Copy the line it shows.
3. Replace the `window.passcode` line in [`lock/passcode.js`](lock/passcode.js) with it and commit.

Everyone has to enter the new sequence from then on. Until it changes, a browser remembers that it was unlocked, though Safari may forget after a week without a visit unless the site is on the Home Screen.

This keeps casual visitors out, nothing more. This repository is public, and anyone who knows their way around a browser can get past it.

## Edit the workouts

They are in [`workouts.js`](workouts.js), with the exercises in the order they run:

```js
{ name: "Flutter Kicks", seconds: 60, motion: "flutter-kicks",
  notes: "On your back, legs straight and 6 inches off the ground. Small alternating flutter kicks." },
```

- `seconds`: how long it lasts. The bars and the total time follow from it.
- `goal`: use this instead of `seconds` for an exercise without a time, such as `goal: "20 reps"`. The timer waits until you press the check mark. Keep it short, because it is shown large.
- `switchesSides: true`: says "Switch sides" halfway. For more than one switch, give the number, such as `switchesSides: 3`.
- `motion`: which figure to show. Leave it out if there isn't one. The names are at the bottom of `figure/motions.js`.
- `added` and `source`: instructions that aren't on the original sheet, shown in [brackets], and where they come from.

A line of text on its own between two exercises, such as `"Calf Raises",`, is a heading in the list.

To add a workout, copy a whole block that starts with `id:` and change its `id`, `name`, `color` and exercises. `rounds: 2` repeats the whole list. Pick a light or medium color, because the text on it is black. The home screen finds a place for it by itself, in the order of the file.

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
| `workouts.js` | The workouts |
| `style.css` | Colors, type and layout, including dark mode and landscape |
| `index.html` | The page's structure and icons |
| `app.js` | The home screen, settings, lists, workout screen and transitions |
| `clock.js` | The timer |
| `cues.js` | Beeps and spoken cues |
| `figure/motions.js` | How the figure moves in each exercise |
| `figure/skeleton.js` | The figure's body and joints |
| `figure/shader.js`, `figure/figure.js` | How the figure is drawn |
| `lock/` | The lock screen: passcode, torso picture (AI-generated) and how it presses in |
| `sw.js` | Offline copy. Add any new file to its list |
