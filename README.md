# Sòng Phẳng: split group expenses in Vietnam

Friends travel together, different people pay for different things, and at the end somebody has to
work out who owes whom. This app keeps the list, splits every expense down to the last đồng, plans the
fewest transfers that settle the group, and makes a VietQR code for each one.

"Sòng phẳng" is Vietnamese for being square with each other. Next.js, TypeScript, SQLite. No accounts and
no outside services.

<!-- Screenshot: open the sample group, save a picture as docs/screenshot.jpg, then remove this comment's first and last line.
![A group's page: a banknote-style card with the total, the reader's balance, and the list of expenses](docs/screenshot.jpg)
-->

## Try it

Needs [Node.js](https://nodejs.org) 22.18 or newer. The database is a file that the app creates itself.

```sh
npm install
npm run build
npm start
```

Open <http://localhost:3000> and press **Xem thử nhóm mẫu** (open a sample group). The **English** button is
at the top. To try it from a phone on the same Wi-Fi, open `http://<your computer's IP>:3000`.

## What it does

- **Groups by link.** Create a group, send the link or show its QR code, and friends pick their name, or just look.
- **Three ways to split:** equally, by parts, or exact amounts with "split the rest equally".
- **Amounts the way people type them:** `120k`, `1tr2` (1.2 million), `35k+20k`, `250k-30k`, `45k x 3`. Phones get
  extra keys for this, because their number keypad has no letters.
- **Settling up** with the fewest transfers, and a VietQR code with account, amount and message filled in. Paying only
  part of it, or in cash, can be recorded too.
- **Closing the books** locks the expenses, so the amounts stay the same while people are paying.
- **Finding things:** search with or without Vietnamese marks, and spending by category that also works as a filter.
- **Results** as a text summary for the group chat, or as an Excel file.
- **People come and go.** Someone who is even can leave. Old expenses keep the name, new ones no longer include them.
- **History** of who changed what. Deleted expenses can be restored.
- **Live updates** between phones, installable, and readable offline.
- **One quick bill** can be split on the home page, without a group.
- Vietnamese and English, light and dark.

The app only draws QR codes. It never moves money and cannot tell whether a transfer arrived.

## How it works

```mermaid
flowchart LR
    subgraph Browser
        UI[React screens] --> Core1[core: split, balances, settle, VietQR]
        SW[Service worker<br/>offline copy]
    end
    subgraph Server
        API[Route handlers<br/>validate with zod] --> Groups[Groups<br/>one transaction per change]
        Groups --> Core2[core: split]
        Groups --> DB[(SQLite)]
    end
    UI -- "JSON, and a check every 4 s" --> API
```

| Folder                         | Contents                                                                                   |
| ------------------------------ | ------------------------------------------------------------------------------------------ |
| `src/core`                     | The money rules. Pure functions with no framework, used by both the browser and the server |
| `src/server`                   | Database schema, the `Groups` service, request validation                                  |
| `src/app`                      | Pages and API routes                                                                       |
| `src/components`, `src/client` | Screens, API client, polling, device storage, Excel export                                 |
| `src/effects`, `src/styles`    | Theme switch, delete animation, rolling digits, and the banknote look                      |

### Splitting without losing a đồng

Money is an integer number of đồng everywhere. 100.000 ₫ between three people is 33.333 each with 1 ₫ left
over. The largest remainder method gives the leftover đồng to those who lost the most in rounding, so the
shares always add up and nobody is a full đồng away from their exact share. Ties are broken by a hash of the
expense and member ids, so the extra đồng does not always hit the same person.

The browser runs the same function for its preview, so what you see before saving is what gets stored. The
resulting amounts are stored too, so changing the rule later cannot rewrite old expenses.

### The fewest transfers

A set of _k_ people whose balances add up to zero can settle with _k_ − 1 transfers. The minimum for _n_
people is therefore _n_ minus the largest number of zero-sum sets they can be divided into. Finding that
division is [NP-hard](https://arxiv.org/abs/1402.6556), so:

- **Up to 16 people with open balances:** exact, using dynamic programming over subsets. The app says "the
  fewest possible". People with exactly opposite balances are paired first, which is always safe, and do
  not count toward the 16.
- **Larger groups:** greedy, largest debtor pays largest creditor. The app says it is an estimate.

`npm run bench` compares the exact plan with greedy on 2,000 random groups per size. How much it helps depends
on the amounts. When shares are round, here multiples of 10.000 ₫, it often saves a transfer:

| People | Greedy, average | Exact, average | Groups with a shorter plan |
| -----: | --------------: | -------------: | -------------------------: |
|      4 |            2.75 |           2.75 |                       0.0% |
|      6 |            4.61 |           4.54 |                       7.1% |
|      8 |            6.45 |           6.14 |                      30.4% |
|     10 |            8.26 |           7.70 |                      52.5% |
|     12 |           10.04 |           9.20 |                      67.3% |

With shares down to the single đồng, zero-sum sets almost never occur by chance, and the same test found a shorter
plan in 0.0% of groups at every size. The exact search earns its place when costs are round, and otherwise only
proves that greedy was already optimal.

The exact search took 4 ms for 16 people and 67 ms for 20 on a 4-core cloud machine with Node 22. Time and memory
double with each person, which is why the limit is 16.

### VietQR

`src/core/vietqr.ts` writes the payload from the NAPAS format document (version 1.0, 09/2021) without a VietQR
library. The tests check the CRC against all four examples printed in that document, and an independent library
reads back randomly generated codes. The browser test takes a picture of the screen, scans it and compares the result with
the amount shown.

### Several people editing at once

- The browser chooses the id of a new expense, so a retry after a lost reply cannot add it twice.
- An edit names the version it started from. If someone else saved first, it is refused with a message
  instead of overwriting their change.
- A planned transfer is only accepted while the plan still needs it. When two people press "paid" for the same one, the
  second gets a message instead of a wrong balance.
- Every change writes its history line in the same transaction, and database triggers block changes to old lines.

### The Excel file

`src/core/xlsx.ts` writes the few XML parts a workbook needs, and [fflate](https://github.com/101arrowz/fflate) zips
them in the browser. CSV would be simpler, but Excel guesses its separator from the computer's region, and a Vietnamese
one expects `;` instead of `,`. Text is stored as text, so a title such as `=1+1` never runs as a formula.

## Tests

```sh
npm test             # money rules, VietQR, Excel, groups against a real in-memory database
npm run test:e2e     # builds the app and drives it in a phone-sized Chromium
npm run check        # lint and types
```

Run `npx playwright install chromium` once before the browser tests.

The money rules use property-based tests: instead of a few examples, [fast-check](https://fast-check.dev)
generates inputs and tries to break a rule. The main ones:

- shares always add up to the expense, whatever the amount, people and parts;
- a settlement brings every balance to zero, and for up to 8 people matches a separate brute force search;
- after any random mix of adding, editing, deleting, restoring and paying, balances sum to zero.

The browser tests cover two people sharing a group and settling it by QR, partial and repeated transfers, closing the
books on two phones, undo, conflicting edits, offline reading, long names on a 320 px screen, and an automated
accessibility check of every screen in both themes.

## Trade-offs and limits

- **The link is the key.** It holds 128 random bits, and anyone who has it can read and edit the group, including
  bank account numbers. The name in the history is whoever the person said they were. That suits friends on a
  trip. Anything more sensitive needs accounts.
- **Fewer transfers means paying people you never shared a bill with.** The plan only preserves how much each person
  pays or receives in total.
- **Polling, not WebSockets.** A change shows up within about four seconds. Most checks are a single indexed read
  with an empty reply, and there is no connection to keep alive.
- **Offline is read-only.** Queued offline edits would need rules for merging conflicts.
- **SQLite on one server.** It keeps setup to one command, but the app cannot run on several servers or on hosts
  that wipe the disk. `node:sqlite` needs no native build, though Node 22 still prints an "experimental" warning.
- **One payer per expense, đồng only,** up to 30 people per group.
- **Closing the books is a promise, not a lock.** Anyone in the group can open them again, and the history shows who did.
- **No rate limiting.** Add it in front of the app before putting it on the public internet, along with HTTPS,
  which installing and offline reading also require.
- **No code has been scanned with a real banking app** by the tests. They only prove the format is right.

## Settings

| Variable        | Default              |                               |
| --------------- | -------------------- | ----------------------------- |
| `DATABASE_PATH` | `data/song-phang.db` | Where the database file lives |
| `PORT`          | `3000`               |                               |

## License

[MIT](LICENSE). Fonts: Phudu and Be Vietnam Pro, both under the SIL Open Font License.
