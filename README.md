# Monster Mayhem — The Midnight Arena

**Version 3.0 — Battle Report**

Monster Mayhem is a turn-based strategy game for two to four players. The project uses Node.js, Express and MySQL. Players can compete online or practise in the browser.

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
6. Run `npm test` in another terminal. These unit tests do not require MySQL. The integration checklist below requires MySQL.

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

## Integration test checklist

- Register; log in; log out and verify a revoked token returns 401.
- Log in as free_demo. Try creating a 3-player game: expect 403. Create a 2-player game. Join using free_friend in another tab; verify a third active game is refused.
- Try a move as the wrong player (409), a summon outside the player's edge (422), and moving an opponent's piece (403).
- Place monsters on the same column over different turns and move a vampire onto a werewolf; verify combat and `/moves` history.
- Restart Node (Ctrl+C, `npm start`), log in again and reopen the same game. Verify positions and turn state survive.
- Test private invite, moderation, suspension/reinstatement, role changes and moderator view of a nonmember game. Verify regular users receive 403.
- Finish a competitive game; compare `/stats` before and after. Confirm statistics are not double-counted if another move is attempted after completion.

For a local demo of the final turn, add `ALLOW_DEMO_FIXTURE=yes` to your local `.env`, run `npm run demo:fixture`, and remove that variable. Open the printed game ID as `paid_demo`. Select the vampire at C3 and attack the werewolf at C8. The engine executes a real combat and records a win because the opponent's fixture loss counter was already nine. Earlier rounds in this fixture are simulated test data. The final attack and statistics update use the real API. Do not use this script in production.

## Security

Scrypt is a slow, salted password KDF. SQL parameters prevent values from becoming executable SQL. The API validates coordinates, game membership, ownership, role and turn. The server stores hashed session tokens and revokes sessions on logout or suspension. Database credentials live in `.env`. For production, use HTTPS, a shared rate limiter, expired-session cleanup, stronger operational monitoring and backups. Never seed shared demo credentials on a public server.

## Testing status

Nine game-engine unit tests passed before the V3 update. Local checks also confirmed free-user login, access to statistics, HTTP 403 when a free user tried to create a four-player or private game, and creation and joining of a public two-player game. Full integration testing, including final V3 results, statistics, paid and moderator permissions and persistence after a restart, has not been confirmed.

## Hosting status

The project runs locally with Node.js and MySQL. The source code is stored on GitHub. Cloud hosting is optional and a public deployment has not been confirmed. Demo accounts and the demo fixture are for local testing only.

## AI acknowledgement

ChatGPT (OpenAI) was used to generate code for the initial project and frontend updates, assist with the server implementation, troubleshoot setup and prepare documentation. The assessment AI declaration contains further details and records the assistance used.

## Reference resources

Suggested technical documentation:

- Express (n.d.) *Express documentation*. Available at: https://expressjs.com/
- Node.js (n.d.) *Crypto: scrypt*. Available at: https://nodejs.org/api/crypto.html
- MySQL (n.d.) *MySQL 8.4 Reference Manual*. Available at: https://dev.mysql.com/doc/refman/8.4/en/
- MySQL2 (n.d.) *MySQL2 documentation*. Available at: https://sidorares.github.io/node-mysql2/docs
- OWASP (n.d.) *Password Storage Cheat Sheet*. Available at: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
