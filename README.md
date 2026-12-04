# Monster Mayhem — The Midnight Arena

**Version 3.0 — Battle Report**

A turn-based strategy game for two to four players. The assessment focuses on a Node.js REST API and persistent MySQL game state. The browser interface is optional and communicates with the API in online mode. Local practice is an offline preview, not a demonstration of server persistence.

## Game features

- A 10 × 10 board for two to four players, with vampires, werewolves and ghosts.
- Online lobby with registration, login, logout, public games and private games (depending on the user role).
- Free, paid and moderator accounts with different server-side permissions.
- Game history, player statistics and game state stored in MySQL in online mode.
- Local practice for two to four players and a separate single-player mode against the computer (Nightshade AI).
- A six-step tutorial, legal-move indicators, turn instructions, combat animations and optional sound effects.
- A responsive browser interface for desktop and mobile screens, including Android and iPhone. No native app is required.
- Version 3 adds a battle report with victory, defeat, draw and elimination messages, round and monster counts, and options to play again or return to the lobby.

The practice and computer modes run in the browser. They do not update online statistics or demonstrate server-side persistence. The online mode uses the REST API and MySQL.

## Setup (Windows / VS Code)

Requirements: Node.js 20+ (prefer an actively supported LTS release), npm, MySQL 8+, Git and a browser. Install MySQL Server, not only Workbench. Open this folder in VS Code and use the integrated PowerShell terminal.

1. Run `npm install`.
2. In MySQL Workbench, connect as an administrator and run the following statements. Replace `choose_a_local_password` with your own password before running.

```sql
CREATE DATABASE monster_mayhem CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'monster_app'@'localhost' IDENTIFIED BY 'choose_a_local_password';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
ON monster_mayhem.* TO 'monster_app'@'localhost';
```

3. Run `Copy-Item .env.example .env` (macOS/Linux: `cp .env.example .env`). Edit `.env` to match MySQL. Set a unique `SEED_PASSWORD` of at least eight characters. Do not commit `.env`.
4. Run `npm run migrate`, then `npm run seed`, then `npm start`.
5. Open `http://localhost:3000`. To use the real API, select **Online lobby**. Open a second browser tab or private window, log in with a different seed user, and join the same game ID. Each browser tab holds its token only in memory. Refreshing the page requires login again. To play alone, select **Vs computer**. Select **How to play** to open the tutorial.
6. Run `npm test` in another terminal. These unit tests do not require MySQL. Run the manual integration checklist below on your own database.

Seed accounts: `free_demo`, `free_friend` (free), `paid_demo` (paid), `moderator_demo` (moderator). Each initially uses the password you set in `.env`; seeding again does not reset existing users. Use only in a local test database.

## API summary

Base URL: `http://localhost:3000/api`. Protected calls require `Authorization: Bearer <token>` from login. JSON requests use `Content-Type: application/json`.

| Method | Path | JSON body / purpose |
|---|---|---|
| POST | /register | `{ "username":"student1", "password":"example-only" }` |
| POST | /login | same credentials; returns token and user |
| POST | /logout | revoke current token |
| GET | /me | own profile |
| GET | /stats | own games played, wins, losses |
| GET | /games | member games, public waiting lobby metadata; all for moderator |
| POST | /games | `{"maxPlayers":2,"isPrivate":false}` |
| POST | /games/:id/join | `{}` or `{"inviteCode":"..."}` |
| GET | /games/:id | current game state (member or moderator) |
| GET | /games/:id/moves | ordered history including state snapshots |
| POST | /games/:id/moves | `{"action":"place","type":"vampire","x":2,"y":0}` |
| POST | /games/:id/moves | `{"action":"move","pieceId":1,"x":2,"y":7}` |
| POST | /games/:id/moves | `{"action":"end"}` |
| POST | /games/:id/end | moderator ends a game early |
| GET | /users | moderator only |
| PATCH | /users/:id/role | `{"role":"paid"}` moderator only |
| PATCH | /users/:id/suspension | `{"suspended":true}` moderator only |

Coordinates are zero-based: A1 = (0,0), J10 = (9,9). Monster types are `vampire`, `werewolf`, `ghost`. Example moves depend on the current turn, edge and existing pieces. Errors are JSON with HTTP 400, 401, 403, 404, 409 or 422; successful creation returns 201.

## Structure and design

- `src/server.js`: Express routes, authentication, role checks and request validation.
- `src/security.js`: password hashing with salted scrypt; timing-safe comparison; random opaque session tokens stored as SHA-256 digests in MySQL.
- `src/db.js`: MySQL pool and transactions. A database row lock serialises all writes to avoid simultaneous turns and free-role limit races. This is intentionally simple, not high-throughput.
- `src/store.js`: parameterised SQL, persistent game state, move history, statistics and access helpers.
- `public/engine.js`: game rules, used by the server to authoritatively validate every move. It also powers the separate offline practice preview.
- `public/index.html`, `style.css`, `app.js`: browser interface, tutorial, sound, animations, battle report, local practice and online lobby.
- `public/bot.js`: computer opponent for local practice. It does not control online games.
- `migrations/001_initial.sql`: relational schema and migration tracking via `src/migrate.js`.
- `src/seed.js`: demo users and empty statistics.
- `tests/engine.test.js`: unit tests of the game engine.

### Decisions where the assignment leaves room for interpretation

- Square grid, fixed side assignment in join order (north, south, west, east); a game starts once the requested number of players joins.
- One move per existing piece per turn; summon first if desired, because a turn automatically advances when no pieces remain eligible after an action. A new piece cannot move until the next round. End turn can skip actions.
- Occupied destinations resolve combat even for friendly monsters, as the specification does not exclude them. Friendly pieces can be crossed, opposing pieces cannot be crossed. A corner is part of both adjoining edges.
- Elimination removes any remaining pieces of that player without adding extra losses. If all remaining players are eliminated simultaneously, the result is a draw. Statistics count completed competitive games; a draw increments games played but neither wins nor losses. Moderator-ended games do not count toward statistics.
- Waiting games count toward the two-active-game limit. Public waiting games expose lobby metadata, not their complete state, to nonmembers. Private invitation codes are returned once to the creator and stored only as a hash.
- A moderator may not demote or suspend their own account, or downgrade someone to free if they currently have more than two active games.
- The database is the source of truth. Clients may highlight legal squares, but every online action is revalidated by the server in a transaction. The game state and history are saved together. No WebSockets are necessary: the UI polls every 1.8 seconds.

## Manual integration checklist (run and record yourself)

- Register; log in; log out and verify a revoked token returns 401.
- Log in as free_demo. Try creating a 3-player game: expect 403. Create a 2-player game. Join using free_friend in another tab; verify a third active game is refused.
- Try a move as the wrong player (409), a summon outside the player's edge (422), and moving an opponent's piece (403).
- Place monsters on the same column over different turns and move a vampire onto a werewolf; verify combat and `/moves` history.
- Restart Node (Ctrl+C, `npm start`), log in again and reopen the same game. Verify positions and turn state survive.
- Test private invite, moderation, suspension/reinstatement, role changes and moderator view of a nonmember game. Verify regular users receive 403.
- Finish a competitive game; compare `/stats` before and after. Confirm statistics are not double-counted if another move is attempted after completion.

Optional local near-finish demo fixture: add `ALLOW_DEMO_FIXTURE=yes` to your local `.env`, run `npm run demo:fixture`, and remove that variable. Open the printed game ID as `paid_demo`. Select the vampire at C3 and attack the werewolf at C8. The engine executes a real combat and records a win because the opponent's fixture loss counter was already nine. State clearly in the video that the preceding rounds are synthetic test data; the final move and stats update are real. Do not use this script in production.

## Security

Scrypt is a slow, salted password KDF. SQL parameters prevent values from becoming executable SQL. The API validates coordinates, game membership, ownership, role and turn. The server stores hashed session tokens and revokes sessions on logout or suspension. Database credentials live in `.env`. For production, use HTTPS, a shared rate limiter, expired-session cleanup, stronger operational monitoring and backups. Never seed shared demo credentials on a public server.

## Testing status

Nine game-engine unit tests passed during local development before the V3 update. Local browser checks also confirmed login with a free account, viewing statistics, rejection of four-player and private game creation with HTTP 403, creation of a public two-player game, and a second account joining that game. The full integration checklist above is not yet verified. Final V3 online battle results, statistics, paid and moderator permissions, and persistence after a server restart should not be treated as confirmed test results.

## Hosting status

The game can run locally with Node.js and MySQL. A public cloud deployment has not been confirmed. GitHub stores the source code; it does not run the Node.js server or MySQL. Cloud hosting is optional for the assessment. If a cloud deployment is completed, document its setup, secure environment variables, migration command and public URL here. Do not publish shared demo passwords or run the demo fixture in production.

## AI assistance and submission notes

ChatGPT was used to generate and assist with the development of the interface, server code, debugging and documentation. AI-assisted work must be declared in the assessment cover sheet appendix. This README was also updated with AI assistance. This project is a generated learning scaffold, not evidence that the student independently wrote or tested the assignment. Review each file, implement your own changes, run the integration checks, and follow your college's rules on AI assistance and disclosure. Use your actual Classroom50 repository and make meaningful commits as you work; do not invent a commit history. Add the official CCT assessment cover page and your own references/acknowledgements. Exclude `node_modules`, `.env`, `.git` and old update ZIP files from the submission ZIP. Record your own voice and show your face at the start of both videos. See the hosting status above.

The student must provide their own code explanation, design reflection and AI discernment reflection, following the assessment instructions.

### Documentation to consult and reference (Harvard style)

These are suggested primary references; verify the pages yourself and add your actual access date if you use them.

- Express (n.d.) *Express documentation*. Available at: https://expressjs.com/
- Node.js (n.d.) *Crypto: scrypt*. Available at: https://nodejs.org/api/crypto.html
- MySQL (n.d.) *MySQL 8.4 Reference Manual*. Available at: https://dev.mysql.com/doc/refman/8.4/en/
- MySQL2 (n.d.) *MySQL2 documentation*. Available at: https://sidorares.github.io/node-mysql2/docs
- OWASP (n.d.) *Password Storage Cheat Sheet*. Available at: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
