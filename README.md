# Themes for the Claude desktop app

Calm, moving backgrounds for the Code tab of the Claude desktop app, each with matching colours for light and dark mode. Every theme is its own plugin, so you install only the ones you want.

| Theme | What it looks like |
|---|---|
| **binary-field** | A quiet field of 0s and 1s behind the conversation. Near your pointer the digits brighten a little and drift aside, then ease back. Near-black at night, soft grey by day, with a faint blue-violet accent. |
| **rain-on-glass** | A mountain lake at night seen through a misty window: a lit cabin, pines, snowy peaks and the moon. Now and then a drop slides down the glass and leaves a clear streak. Your pointer gently wipes the mist away, and it slowly fogs back. |
| **stardust** | A deep night sky with faint violet and teal nebula clouds. Three layers of stars drift slowly at different speeds and twinkle gently. Move your pointer and it leaves a soft trail of sparkles that fades away. By day, a pale lavender dawn sky. |
| **aurora** | Northern lights over a snowy mountain valley with a pine forest and a frozen lake that mirrors their glow. The lights shimmer slowly, stars twinkle, and the glow grows a little brighter near your pointer. |
| **koi-pond** | A lotus pond seen from above: lily pads, two pink lotus flowers and mossy stones around dark teal water. Four koi glide slowly through it in long loops, tails swaying, passing under the pads. Move your pointer and the water ripples softly, then settles. |

## See them

These previews are drawn from each theme's own code: its picture plus one frame of its animation, with a sample conversation on top. In the app the conversation and controls look a little different, and everything moves.

### binary-field
The pointer rests on the right, so the digits there glow and drift aside.

![binary-field: a dim field of 0s and 1s behind a conversation](docs/binary-field.jpg)

### rain-on-glass
The pointer has just wiped a clear streak across the misty glass, over the cabin.

![rain-on-glass: a misty view of a lake, a cabin and the moon through a rainy window](docs/rain-on-glass.jpg)

### stardust
A soft trail of sparkles follows the pointer's path at the right.

![stardust: drifting stars and faint nebula clouds behind a conversation](docs/stardust.jpg)

### aurora
The glow is a little brighter near the pointer, and the area behind the message box is shaded so it stays easy to read.

![aurora: northern lights over snowy mountains and a frozen lake](docs/aurora.jpg)

### koi-pond
Four koi swim slow loops under lily pads and lotus flowers.

![koi-pond: koi swimming in a teal lotus pond](docs/koi-pond.jpg)

## Install

In the Claude desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `rasu1654/mod-themes`, then add the theme you want.

In a Claude Code terminal session:

```
/plugin install binary-field --marketplace rasu1654/mod-themes
```

From a shell:

```
claude plugin install binary-field --marketplace rasu1654/mod-themes
```

Open a new session after installing. The theme appears once you send the first message.

Use one theme at a time: each one sets the whole look, so the last one to load wins.

## Turn a theme off

- **For a while:** disable it with `claude plugin disable binary-field` (or switch it off under **+**, then **Plugins**, in the desktop app). Turn it back on with `claude plugin enable binary-field`.
- **For good:** `claude plugin uninstall binary-field`.

## Good to know

- The moving background shows in the desktop and mobile apps. The terminal keeps its own look.
- The blank new-session screen stays plain until you send your first message. This is how the app works today, not something a theme can change ([anthropics/claude-code#109838](https://github.com/anthropics/claude-code/issues/109838)).
- If your computer has **Reduce Motion** turned on, you see the still background instead of the animation.
- Motion is kept slow and soft on purpose, so it doesn't pull your eye while you read.

## Needs some graphics power and memory

The moving backgrounds are drawn by your graphics card and use some memory (RAM). On a computer with a weak graphics card or little free memory, they can get too heavy:

- **Too slow:** the app stops the animation and shows the still picture instead. It tries again after about 5 minutes.
- **Graphics crash:** after long use, the app's graphics process can crash. The theme then disappears, and the bar under the prompt box says *"no attached desktop or mobile client draws themes yet"*. Nothing is wrong with the theme. The app window just can't draw after the crash.

**If the theme disappears or that message shows, close the app fully and open it again:**

1. Quit Claude completely. Closing the window isn't enough. On Windows, right-click the Claude icon in the tray near the clock and choose **Quit**, or press **Ctrl+Q** in the app. On a Mac, press **Cmd+Q**.
2. Open Claude again.
3. Open a session and send a message. The theme comes back.

To make a crash less likely, close other heavy programs (games, video editors, lots of browser tabs) while you work. If one theme keeps crashing, try another one.

## Privacy

The themes only draw. They read no files, run no programs and make no network requests.

## License

[MIT](LICENSE)
