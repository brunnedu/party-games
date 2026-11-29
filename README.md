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
| **Der wahre Walter** | 3–10 | Fake your friend's answer so well that the others fall for it |
| **Liar's Dice** | 2–10 | Bluff about the dice, and know when to call someone else's bluff |
| **Imposter** | 3–10 | Everyone knows the secret word, except one of you |
| **Extreme Activity** | 4+ | Two teams explain, act, pose and make noises |
| **Decodo** | 4–8 | Two teams send secret codes with clues the other side shouldn't crack |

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

## Rules

<details>
<summary><b>Wavelength</b></summary>

- 2–10 players, **cooperative** or **competitive** (at least 3). The host chooses in the lobby, and
  the choice is fixed once the game starts.
- Everyone gives the same number of clues: 3 each with 2–3 players, 2 with 4–6, 1 with 7–10. The
  number of rounds is fixed when the game starts.
- The clue-giver holds a button to see the target. Typing the clue is optional.
- Cooperative: for each round, the clue-giver picks **shared** (one dial; all must confirm, moving it
  resets confirmations) or **individual** (secret guesses; the round is worth the average of their
  points).
- Competitive: everyone guesses secretly and keeps the points of their guess. The clue-giver gets the
  average of the guesses that are in, to one decimal. Most points win. People who are skipped
  because they are offline get nothing; late joiners give fewer clues.
- Distance from the target on a scale of 0–100: up to 4 earns 4 points, up to 11 earns 3, up to 18
  earns 2.
- The host can reveal without people who are offline, or replace a round (it doesn't count). New
  players can join between rounds.
- If the clue-giver leaves, the round is replaced. The game ends below 2 players, or below 3 in a
  competitive game.

</details>

<details>
<summary><b>Pi mal Duume</b></summary>

- 3–10 players. The host chooses 5, 7 (default) or 10 questions in the lobby. All questions have a
  number of 0 or more as their answer. There is one mixed set of 300.
- **Guessing:** every phone shows the question. Guesses are secret and can be changed until the last
  one is in.
- **Board:** the guesses are lined up with their authors; equal guesses share a place. The middle one
  pays 2 to 1, then 3, 4 and at most 5 to 1 outwards. With an even number of different guesses, the
  middle stays empty and the two middle ones pay 3 to 1. "All guesses too high" pays 6 to 1.
- **Betting:** everyone places two chips, on one place or two, also on their own guess. Each chip is
  worth 1 and always comes back. Any number of your points can ride on a chip. Chips are visible at
  once and can be moved until you tap "Fertig".
- **Winner:** the closest guess that isn't too high (an exact one counts). Each of its authors gets 3
  points. A winning chip gains its whole stake times the odds, and you keep the stake: a chip with 4
  points at 3 to 1 gains 15. A losing chip loses only the points on it.
- After the last question, the highest score wins; ties are shared.
- The app shows the answer with its source. A 60-second timer only warns. The host can go on without
  people who are offline (unfinished bets don't count), replace a question, or cancel it after the
  result, which takes back its points. A new one follows.
- New players can join after a result, with 0 points. A leaver's guess stays on the board. Below 3
  players the game ends. A room doesn't repeat a question until it has seen them all.

Inspired by Wits & Wagers by Dominic Crapuchettes (North Star Games). Questions and artwork here are
our own; the answers were checked against the German Wikipedia.

</details>

<details>
<summary><b>Eis bis Zäh</b></summary>

- 3–10 players. The host sets the seating order in the lobby and picks the questions: classic, 18+
  or both (also between rounds). There are 150 of each.
- Everyone can browse the questions at any time, draw a random one and keep favourites on their own
  phone. Played ones are marked.
- **Captain:** between rounds, anyone can pick a question and become captain; the first tap wins.
  "Eigene Frage" works for your own, typed or read aloud. Everyone, the captain included, then gets
  a different secret number from 1 to 10.
- **Answers:** the captain starts, then the others in seating order. Each answer matches its number
  on the question's scale. Say it, act it out or type it; speaking needs no tap. Don't name or hint
  at your number. Typed answers can be corrected until the first reveal.
- **Reveal:** the captain reveals the numbers one at a time by holding "Aufdecken" briefly, aiming
  from lowest to highest. Each one adds a unicorn, or a poop if it is lower than the one just before.
- There is no fixed end. The app adds up unicorns and poops, and the host can finish at any time.
- The captain can cancel a round until the first reveal, the host at any time. It doesn't count.
- New players can join between rounds. If the captain leaves, the round is cancelled. Below 3
  players the game ends.

Inspired by Top Ten by Aurélien Picolet (published by Cocktail Games). Questions and artwork here
are our own.

</details>

<details>
<summary><b>Just One</b> (with house rules)</summary>

- 3–10 players. Players can only join in the lobby.
- Skipping an unknown word (before any clues) costs no card.
- Identical clues and the mystery word itself are cancelled automatically. Clue-givers can cancel
  more; the host (if giving clues) or a majority confirms.
- A wrong guess also loses the next card. On the last card, it costs one point instead.
- If the guesser leaves, the round is replayed with the next player. Below 3 players the game ends.

</details>

<details>
<summary><b>Dito!</b></summary>

- 3–10 players. Players can only join in the lobby, where the host sets the seating order.
- **Writing:** three rounds with three categories each. Players take turns picking one of two
  categories on a card. Everyone writes three answers into free cells of their 3×3 grid; answers
  can be changed until everyone is done, then they stay put. At most two words, except names, fixed
  terms and sayings. No answer twice in a round. Standard German, no dialect.
- **Reveal:** one at a time, a player reads one of their open answers. Everyone else with the same
  answer, from any category, circles it, and so does the reader. If exactly one other has it, both
  also get a BFF star. If nobody has it, the reader's answer is crossed out.
- **What counts as the same:** plurals, capitals and typos do, and so do synonyms. A broader or
  narrower term doesn't, nor does the other language (English or German). The app preselects
  answers that differ only in capitals, punctuation, spaces, or "ß" for "ss". It highlights likely
  plurals and typos; you tap them yourself.
- **Two fitting answers:** circle one; the other is crossed out.
- **Objections:** you can object to what another player changed. Everyone but that player votes,
  and it is rejected only by a majority. "Weiter" accepts everything else. It unlocks 5 seconds
  after the last change.
- A round ends as soon as someone has no open answer left. Open answers score nothing.
- **Points:** 1 per circled answer, 2 per BFF star (1 if three players start the round). Full rows
  give 3, 2 and 1 bonus points from the top, full columns 1, 2 and 3 from the left.
- The player with the lowest total reads first (at random in round 1). Most points after three
  rounds wins; a tie goes to the best single round.
- The host can go on without people who are offline. Below 3 players the game ends.

The game idea is by Martin Ang (published as JinxO and, in German, by Game Factory). Categories and
artwork here are our own.

</details>

<details>
<summary><b>Der wahre Walter</b></summary>

- 3–10 players. Everyone is the Sphinx equally often: twice with 3–5 players, once with 6–10.
- The Sphinx picks one of three sentences and answers truthfully. The others write fakes. Answers stay
  as typed.
- The Sphinx's answer is then locked. Only the Sphinx sees all answers, can practise and shuffle
  them, and reads them aloud with their numbers. Others vote by number.
- You can't vote for your own answer, unless somebody wrote the same.
- Answers match if they differ only in capitals, punctuation, spaces, or "ß" for "ss".
- Points: 1 for picking the truth; 1 per vote on your fake; the Sphinx gets 1 per correct vote.
  Everyone who wrote one of several matching answers gets nothing for it (the truth included).
- With 4 or more players, the Sphinx gets nothing if every vote finds the truth, provided at least
  two votes are in. (The original rulebook has this for any number of players; it also penalizes
  revealing reading, which is left to the group.) After each round, the app shows where every point
  came from.
- Reveal order: fakes with votes (fewest first), the truth, then fakes without votes.
- The host can go on without people who are offline, or replace a round before the reveal. New players
  can join between rounds. If the Sphinx leaves before the reveal, the round is replaced. Below 3
  players the game ends.

The game idea is by Urs Hostettler (Fata Morgana Spiele). Sentences and artwork here are our own.

</details>

<details>
<summary><b>Liar's Dice</b></summary>

- 2–10 players. The host sets the seating order and 1–6 starting dice (default 5) in the lobby.
- Bids are spoken: "at least N of a number". Each bid needs more dice, or the same count of a higher
  number. Ones are not wild. There is no "exactly" call.
- On your turn, you may instead doubt the previous bid (you're asked to confirm; the first doubt
  counts). All dice are then revealed, with a count per number. Until then, your dice are only yours
  to see.
- The doubter (or the host) picks who loses a die and can change it until the next round starts.
- The loser starts the next round; if out, the next player does. The last player with dice wins.
- The host can reroll a round without penalty. Leaving removes your dice and rerolls the round. Nobody
  can join a running game.

</details>

<details>
<summary><b>Imposter</b></summary>

- 3–10 players (best with 4 or more), always one imposter.
- Everyone sees 16 words of one category. All but the imposter know the secret one. Hold the card to
  see your role.
- Hints are said out loud, in the order shown. The host opens the vote.
- Everyone votes for someone else. A tie leads to one run-off; another tie lets the imposter escape.
- Points: escaped, the imposter gets 2. Caught but guessing the word, the imposter gets 1. Caught and
  guessing wrong, everyone else gets 1.
- The host ends the game. New players can join between rounds.
- If the imposter leaves, the round is cancelled. Below 3 players the game ends.

</details>

<details>
<summary><b>Extreme Activity</b></summary>

- At least 4 people in two teams, sitting alternately. The app knows only "Rot" and "Blau", not who
  is in which team.
- **Words:** everyone writes 1–3 words (the host can allow up to 6); about 20–30 in total work well.
  People can write on their own phone or borrow one and enter a name. Saved words aren't shown again
  until the end. One joined phone is enough; the host checks that everyone is done.
- **Playing:** one *game phone* is passed around (the host's, unless the host picks another). Only it
  shows the current word. A turn lasts 60 seconds; each guessed word is a point for the team. Words
  can't be skipped. The word left when time runs out goes back into the bucket.
- **Five modes**, each with all words once: explain (not the word or parts of it), one word,
  pantomime, statue (a single pose), sound. If the words of a mode run out during a turn, the same
  player continues in the next mode with the time left.
- After each turn, the words guessed in the last mode played can be corrected, and the open word can
  still be counted. Correct before tapping "Weitergeben".
- The host can change the game phone at any time (this pauses the clock). If the host's phone fails,
  another player can take over as host and continue.

</details>

<details>
<summary><b>Decodo</b></summary>

- 4–8 players in two teams, Rot and Blau, with at least two each and sizes at most one apart. People
  can only join in the lobby, where the host can move them or mix the teams.
- Each team has four secret words, numbered 1–4, shown while you hold a card.
- **A round:** one player per team (the role rotates) gets a code of three different numbers and
  types a clue for each word. Once one has submitted, a 30-second timer runs for the other; it only
  warns and cuts nobody off. For humming or miming, type a short label and perform it.
- **Clues** are about meaning, not spelling, sound or position, and nothing private. No clue twice
  per team in a game, and never one of the keywords. The app checks your own four words and your
  team's earlier clues; the rest is up to you.
- **Guessing:** Rot's code first, then Blau's. The team works out its own code, without the
  clue-giver. From round 2, the other team tries to intercept it. One person locks in the team's
  guess; both guesses are shown together with the code. The host or that clue-giver moves on.
- **Tokens:** an interception earns one; a team that gets its own code wrong gets a
  miscommunication. After a full round, two interceptions win and two miscommunications lose.
- **Ties** (a team does both, both teams get there at once, or nobody has after round 8): +1 per
  interception, −1 per miscommunication. If still tied, each team names the other's four words and
  marks the other team's hits. Still tied: shared win.
- The note sheet keeps every clue, sorted by number.
- The host can pass an offline clue-giver's role to a teammate (with a new code, if the clues aren't
  shown yet), or go on without a team's guess if nobody is there to make it. The game ends without a
  winner if a team drops below two.

Game idea by Thomas Dagenais-Lespérance. Words and artwork here are our own.

</details>

---

*A hobby project. Some of the games are my own take on published party games, and this project isn't
affiliated with their creators or publishers.*
