# 🎲 Spielchiste

*Handy füre, jetzt wird gspielt.*

**One room, everyone's phone, no app to install.**

**[▶ Open the games](https://brunnedu.github.io/party-games/)**\
*Hosting needs a password, so ask me for it. Guests just scan a QR code.*

## Why I built this

Ever been on a trip with friends and wished you had that one game with you? Or got together and
realised that nobody had brought it? That kept annoying me. I also thought some of our favourite
games could use a little twist now and then.

So I built this: for more good times with friends and family, and for never missing out on a game
again just because I forgot to bring it.

I built it in my free time, with the help of [Claude Code](https://claude.com/claude-code).

## The games

| Game | Players | The idea |
|---|---|---|
| **Wavelength** | 2–10 | Guess where a clue falls between two opposites, together or against each other |
| **Pi mal Duume** | 3–10 | Guess a number, then bet on who came closest without going over |
| **Eis bis Zäh** | 3–10 | Answer to match your secret number, so the captain can put everyone in order |
| **Just One** | 3–10 | Give one-word clues to help one player guess, but matching clues cancel out |
| **Dito!** | 3–10 | Write what the others write too, because only shared answers score |
| **Quizbrett** | 3–12 devices | A quiz board for two teams: a screen, an optional gamemaster and one phone per team that writes secret answers, uncovered together; questions come from a config file |
| **Werwolf** | 5–12 | The village sleeps and the wolves hunt: find the werewolves among you, with the app as narrator |
| **Flunker** | 3–12 | Invent a believable fake answer for a sentence with a blank, then spot the true one among everyone's fakes |
| **Der wahre Walter** | 3–10 | Fake your friend's answer so well that the others fall for it |
| **Liar's Dice** | 2–10 | Bluff about the dice, and know when to call someone else's bluff |
| **Imposter** | 3–10 | Everyone knows the secret word, except one of you |
| **Mal-Imposter** | 3–10 | Draw one picture together, a line at a time, while one of you doesn’t know what it is |
| **Wer bin ich?** | 2–12 | Everyone knows who you are, except you |
| **Schlossknacker** | 2–12 | Crack a secret colour code in as few guesses as you can; one of you, everyone or the app makes the codes |
| **Extreme Activity** | 4+ | Two teams explain, act, pose and make noises |
| **Decodo** | 4–8 | Two teams send secret codes with clues the other side shouldn't crack |
| **Gschmackssach** | 2 | Rank five things by your taste while the other one guesses your order |
| **Tüüfgang** | 2 | Get to know each other with questions that go from light to deep |
| **Doppelagent** | 2 | Find all the agents together with one-word clues, and steer clear of the assassins |
| **Gspängschtli** | 2 | Bluff with good and bad ghosts that only their owner can tell apart |

The games are in German (Swiss spelling).

## How to play

1. Someone picks a game and creates a room.
2. Friends scan the QR code and enter their names.
3. Start playing. You do the talking, and the phones handle the cards, dice and secrets.

For Extreme Activity, a single phone passed around is enough.

## Under the hood

React, TypeScript, Supabase and GitHub Pages.

- Live rooms keep everyone's phone in step.
- The game rules run in the database, so nobody can peek at hidden cards or dice.
- Automated tests check the game rules.

## Credits

- **Pi mal Duume:** inspired by Wits & Wagers by Dominic Crapuchettes (North Star Games). Questions
  and artwork here are our own; the answers were checked against the German Wikipedia.
- **Eis bis Zäh:** inspired by Top Ten by Aurélien Picolet (published by Cocktail Games). Questions
  and artwork here are our own.
- **Dito!:** the game idea is by Martin Ang (published as JinxO and, in German, by Game Factory).
  Categories and artwork here are our own.
- **Der wahre Walter:** the game idea is by Urs Hostettler (Fata Morgana Spiele). Sentences and
  artwork here are our own.
- **Mal-Imposter:** inspired by A Fake Artist Goes to New York by Jun Sasaki (Oink Games). Words and
  artwork here are our own.
- **Decodo:** game idea by Thomas Dagenais-Lespérance. Words and artwork here are our own.
- **Doppelagent:** inspired by Codenames: Duet by Vlaada Chvátil and Scot Eaton (Czech Games
  Edition). Words and artwork here are our own.
- **Gspängschtli:** inspired by Ghosts (Geister) by Alex Randolph. Artwork here is our own.

---

*A hobby project. Some of the games are my own take on published party games, and this project isn't
affiliated with their creators or publishers.*
