# Monster Mayhem — The Midnight Arena

Version 3.0

This is a game project for my Server Side Web Development module at CCT College Dublin. Monster Mayhem is a turn-based game for two to four players. It uses JavaScript, Node.js, Express and MySQL.

## Game features

- A 10 x 10 board with vampires, werewolves and ghosts.
- Online games, local practice and a mode against the computer.
- User registration, login and logout.
- Free, paid and moderator accounts.
- A tutorial, sound effects and a game over screen.
- Game history and player statistics saved in MySQL in online mode.
- A layout for computers and mobile phones.

Practice mode and the computer opponent run in the browser. They do not save online statistics.

## How to run the project

You need Node.js 20 or later, MySQL Server 8 or later, npm and a browser. Open the project folder in VS Code.

1. Install the packages:

   ```bash
   npm install
   ```

2. Open MySQL Workbench, connect as an administrator and run the SQL below. Replace the example password with your own password.

   ```sql
   CREATE DATABASE monster_mayhem CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'monster_app'@'localhost' IDENTIFIED BY 'choose_a_local_password';
   GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
   ON monster_mayhem.* TO 'monster_app'@'localhost';
   ```

3. Create the local environment file in PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

   On macOS or Linux, use `cp .env.example .env`. Update the database details in `.env` and set your own `SEED_PASSWORD` (at least eight characters). Do not upload `.env` to GitHub.

4. Run these commands in order:

   ```bash
   npm run migrate
   npm run seed
   npm start
   ```

5. Open [http://localhost:3000](http://localhost:3000).

## How to play

Choose **Online lobby** to log in and create a game. Open another browser tab, log in with a different account and join using the game ID. If you refresh the page, you need to log in again. You can also select **Vs computer** or **How to play**.

The local test accounts are:

| Username | Role |
| --- | --- |
| `free_demo` | Free |
| `free_friend` | Free |
| `paid_demo` | Paid |
| `moderator_demo` | Moderator |

New seed accounts use the password set in `SEED_PASSWORD`. Running the seed again does not change existing passwords. These accounts are for local testing only.

## Game rules and user roles

- A vampire beats a werewolf, a werewolf beats a ghost, and a ghost beats a vampire. If both monsters have the same type, both are removed.
- Players can place one monster on their own edge per turn. New monsters cannot move until the next round.
- Existing monsters can move once per turn, in a straight line or up to two squares diagonally. They can pass friendly monsters but cannot pass enemy monsters.
- Turn order depends on the number of monsters each player has, with random order for ties. A player is eliminated after losing ten monsters.
- Free accounts can play public two-player games and have up to two active games, including waiting games.
- Paid accounts can play games with up to four players and create private games, with no active game limit.
- Moderators can manage users, change roles, suspend accounts and end games.

The server checks moves and permissions, not just the game interface.

## API routes

The API base URL is `http://localhost:3000/api`. Protected routes need the token from login in the `Authorization: Bearer <token>` header. Requests with a JSON body use `Content-Type: application/json`.

| Method | Route | What it does |
| --- | --- | --- |
| POST | `/register` | Create an account |
| POST | `/login` | Log in and get a token |
| POST | `/logout` | Log out |
| GET | `/me` | Get user details |
| GET | `/stats` | Get player statistics |
| GET | `/games` | List available games |
| POST | `/games` | Create a game |
| POST | `/games/:id/join` | Join a game |
| GET | `/games/:id` | Get game information |
| GET | `/games/:id/moves` | Get move history |
| POST | `/games/:id/moves` | Place or move a monster, or end a turn |
| POST | `/games/:id/end` | End a game as moderator |
| GET | `/users` | List users as moderator |
| PATCH | `/users/:id/role` | Change a user's role as moderator |
| PATCH | `/users/:id/suspension` | Suspend or reinstate a user as moderator |

Example JSON for creating a game:

```json
{"maxPlayers": 2, "isPrivate": false}
```

Example JSON for placing a monster:

```json
{"action": "place", "type": "vampire", "x": 2, "y": 0}
```

Example JSON for moving a monster:

```json
{"action": "move", "pieceId": 1, "x": 2, "y": 7}
```

To end a turn, send `{"action":"end"}`. Coordinates start at zero. A1 is (0,0) and J10 is (9,9). Moves depend on the current game state. The API returns JSON errors, including 401 for an invalid session and 403 for missing permissions.

## Project files

| File or folder | Purpose |
| --- | --- |
| `public/app.js` | Connects the interface to the server |
| `public/engine.js` | Game rules and move checks |
| `public/bot.js` | Computer opponent in practice mode |
| `public/index.html`, `public/style.css` | Game layout and style |
| `src/server.js` | API routes and user permissions |
| `src/security.js` | Password and token protection |
| `src/db.js` | Database connection and transactions |
| `src/store.js` | Saves game data and history |
| `src/migrate.js`, `migrations/` | Creates the database tables |
| `src/seed.js` | Creates the test accounts |
| `src/demo-fixture.js` | Prepares a local test game |
| `tests/engine.test.js` | Tests the game rules |

## Design notes

Players get a side of the board in the order they join. A game starts when all places are filled. A corner belongs to both sides that meet there. Moving onto an occupied square starts combat, even if the monster is friendly. Players can skip actions with End turn. The turn also ends automatically when no eligible monsters remain after an action.

When a player is eliminated, their remaining monsters are removed without adding more losses. A draw counts as a game played but not as a win or loss. Games ended by a moderator do not count in player statistics. Public waiting games show basic lobby information. Private invite codes are stored as hashes and shown to the creator only once. Moderators cannot suspend or demote themselves, or change a user to free if that user has more than two active games.

Online games use MySQL as the main source of game information. The server checks every action and saves the game state and move history together. A database lock prevents two updates from changing the game at the same time. The browser checks for updates regularly.

## Security

- Passwords are hashed using scrypt and a random salt.
- SQL queries use parameters to help prevent SQL injection.
- The server checks login sessions, roles, turns, ownership and moves.
- Session tokens are stored as hashes in the database. Sessions are revoked on logout or suspension.
- Database passwords are kept in `.env`, which is not included in the repository.

A public deployment would need HTTPS and additional security and maintenance measures.

## Testing

Run the unit tests with:

```bash
npm test
```

Nine game engine tests passed before the V3 update. Local checks also confirmed free-user login, access to statistics, permission errors for four-player and private games, and creating and joining a public two-player game.

Further integration checks include logging out, game limits, invalid moves, combat history, private games, moderator actions, saving a game after a server restart and final player statistics. Full integration testing has not been confirmed.

### Final battle demo

For local testing, a prepared game can be created with these PowerShell commands:

```powershell
$env:ALLOW_DEMO_FIXTURE = "yes"
npm run demo:fixture
Remove-Item Env:ALLOW_DEMO_FIXTURE
```

Log in as `paid_demo` and open the game ID shown in the terminal. Move the vampire from C3 to C8. The earlier rounds are simulated test data, with the opponent already at nine losses. The final attack and statistics update use the real API. Do not use this script on a public server.

## Hosting

The game runs locally with Node.js and MySQL. The source code is on GitHub. A public deployment has not been confirmed.

## AI acknowledgement

ChatGPT was used to refine the English and make it sound more professional; it provided basic explanations of how things work and how to integrate each piece of code, and it was also used to check the code structure.

## References

Technical resources for this project:

- Express (n.d.). [Express documentation](https://expressjs.com/).
- Node.js (n.d.). [Crypto documentation](https://nodejs.org/api/crypto.html).
- MySQL (n.d.). [MySQL 8.4 Reference Manual](https://dev.mysql.com/doc/refman/8.4/en/).
- MySQL2 (n.d.). [MySQL2 documentation](https://sidorares.github.io/node-mysql2/docs).
- OWASP (n.d.). [Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
