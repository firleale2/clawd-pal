# clawd-pal

A small HD pixel-art Clawd who lives on the message box of the Claude desktop app and acts out what Claude is doing.

![Clawd losing his hat, being petted, floating down under an umbrella and working](docs/preview.gif)

Fan-made: not made or endorsed by Anthropic. Clawd belongs to Anthropic.

## Install

You need an up-to-date [Claude desktop app](https://claude.ai/download). Clawd shows up in the **Code** tab.

**Windows:** download `clawd-pal-setup.exe` from the [latest release](https://github.com/firleale2/clawd-pal/releases/latest), open it and press **Install**. Then start a new session in the Code tab.
The program isn't signed, so Windows may warn you about an unknown publisher. If you'd rather not run it, use one of the ways below. They install the same mod.

**In the app:** click **+** next to the message box, then **Plugins**, **Add marketplace** with `firleale2/clawd-pal`, then **Add plugin**.

**From a terminal** (needs Claude Code and git):

```
claude plugin install clawd-pal --marketplace firleale2/clawd-pal
```

**To remove him:** press **Remove** in the setup program, or run `claude plugin uninstall clawd-pal`.

## What he does

- **While Claude works** he thinks, runs commands, edits, reads, searches with a magnifying glass, surfs the web, types replies on a typewriter, conducts the subagents, and jumps on a suitcase when the conversation is compacted.
- **While he waits** he has 25 things to do, and falls asleep when it's quiet. If Claude's last words were a question he holds up a sign, and gets sad if you leave him on read.
- **With you:** rub the mouse over his head to pet him, or click him. Carry him anywhere in the chat: he has an umbrella, and he stays where you put him down. Or steal his hat and see what happens.
- **Right-click him**, or type `/clawd`, for his wardrobe: 21 hats, 11 accessories, 12 outfits and four sizes.

## Privacy

He looks at your messages for a kind word, at the end of Claude's replies for a question, and at commands for tests and pushes, to know how to react. All of it stays on your computer: he makes no network requests.

## For developers

| Folder | What's in it |
|---|---|
| `clawd-pal/` | the mod: `hooks/register.tsx` follows the session, `brain.ts` decides what he does, `rig.ts` and `look.ts` draw him |
| `installer/` | the source of the setup program, and `build.ps1`, which builds it |

```
claude plugin validate clawd-pal
claude plugin test clawd-pal
```

## Credits

Inspired by [busy-clawd](https://github.com/samyin999/busy-clawd) by samyin999. The part that follows the session is adapted from it, under the MIT license. The art and the animations are new. See [LICENSE](LICENSE).
