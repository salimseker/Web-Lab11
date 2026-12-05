# Reading List · Web Lab 11

Each reader has a private list, ratings and statistics. Authors are shared. Everyone who signs in can add authors, and admins can also edit or delete them. An admin has the same book permissions as any other reader.

## Run locally

Use Node.js 26 LTS, npm and Docker Compose. The previous assignment is tagged `assignment10-final`. From the repository root, run these commands once on a fresh checkout.

```sh
docker compose up -d
cp server/.env.example server/.env
cp client/.env.example client/.env
cd server
npm ci
cd ../client
npm ci
cd ..
```

MongoDB listens on `127.0.0.1:27017`. If the original Compose project is already running on that port, reuse it. The example URI selects a separate database named `readinglist11`. Use `docker compose down` to stop the database and keep the volume.

Set the empty values in `server/.env` locally. This command generates a signing secret. Copy the result into `JWT_SECRET` and keep it private.

```sh
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(32).toString('hex'))"
```

| File | Variable | Purpose |
| --- | --- | --- |
| server/.env | PORT | API port, normally 3000 |
| server/.env | CLIENT_ORIGIN | Exact Vite origin, `http://localhost:5173` |
| server/.env | MONGODB_URI | `mongodb://127.0.0.1:27017/readinglist11` |
| server/.env | JWT_SECRET | At least 32 characters. A missing or short value stops startup. |
| server/.env | JWT_EXPIRES_IN | Token lifetime with units, default `1h` |
| server/.env | SEED_PASSWORD | Local password for all three sample accounts |
| server/.env | ADMIN_EMAIL, ADMIN_PASSWORD | Account to create or update with `seed-admin` |
| client/.env | VITE_API_URL | `http://localhost:3000` without `/api` |

Choose passwords with at least 8 characters and at most 72 UTF-8 bytes. Only the API URL belongs in Vite's environment. The server scripts use Node's `--env-file=.env` option.

**Check the database name before seeding.** Each `npm run seed` clears books, authors and users in that database. It creates Ada and Ali (`ada@example.com` and `ali@example.com`), `admin@example.com`, seven authors and nine books. All three accounts initially use `SEED_PASSWORD`. Run `seed-admin` afterwards to set a separate admin password. Using the same admin email preserves its id and replaces its credentials. You can also run `seed-admin` without loading sample data.

```sh
# Terminal 1, from the project root
cd server
npm run seed
npm run seed-admin
npm start
```

```sh
# Terminal 2, from the project root
cd client
npm run dev
```

Open [the books page](http://localhost:5173/books). Register a new account or log in with a sample email and the corresponding local password. For a production build and a lint check, run `npm run build` and `npm run lint` in `client`.

## Project layout

- `compose.yaml` runs MongoDB 8 with a named volume.
- `server/server.js` registers the routes directly on the Express 5 app. `server/routes/` contains plain handler functions, input checks and search, sorting and pagination helpers.
- `server/models/` defines the Mongoose 9 schemas. The shared JSON transform exposes a string id and strips the internal version and password hash. The user schema also excludes the hash from ordinary queries.
- `server/middleware/auth.js` verifies bearer tokens and checks roles. `server/passwords.js` holds the password rules and bcrypt cost. `server/admin.js` is shared by both seed commands.
- `client/src/api/` contains all network calls. `request.js` adds the token, handles empty responses and forwards server errors.
- `AuthContext.jsx` restores the session and checks `/api/me` before rendering protected content. `useAuth.js` exposes the context, `ProtectedRoute.jsx` remembers the destination, and `App.jsx` maps URLs to the login and books pages.
- `client/src/components/` contains the book and author forms, list, filters, rating controls and statistics. The hooks reload data after the server confirms a change.

## Middleware order

1. `logRequest` starts the timer first. On `finish` it records the method, URL path, status and elapsed milliseconds. It leaves out query strings, request bodies and headers.
2. `cors` handles browser preflights before a token can be required and exposes `Location` and `X-Total-Count`.
3. `express.json()` parses JSON so registration and login can read their fields.
4. Public `POST /api/auth/register` and `POST /api/auth/login` allow a visitor to obtain an account and a token.
5. `requireAuth` covers the `/api/me`, `/api/books`, `/api/stats` and `/api/authors` prefixes, including future routes there. It verifies HS256, checks expiry and loads the current user from MongoDB.
6. `validateId` rejects malformed route ids with 400 before a database lookup. Author PATCH and DELETE then call `requireRole('admin')` using the loaded user's current role.
7. Route handlers read only allowed fields. Book lookups include the owner, and each statistics pipeline starts with an owner match. The shared-author deletion check counts references across all users.
8. A JSON 404 catches unmatched API paths. The four-argument error handler runs last so malformed JSON gets a safe 400 and unexpected failures get a generic 500.

## Implementation challenges

The old unique index on author and title remained in MongoDB after the schema changed. Initialization creates the owner, author and title index and removes the old index by name. Existing books without owners stay invisible until assigned or replaced by a fresh seed.

On reload, the books, authors and stats requests could start together. The provider now sets the token before calling `/api/me` and waits for that check before mounting the books page. The request helper also ignores late 401 responses from a different session.
