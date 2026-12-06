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

## Browser and database evidence

### Chrome Network

From `http://localhost:5173`, reloading the protected page produced an `OPTIONS http://localhost:3000/api/me` request before the GET. Chrome sent `Access-Control-Request-Method: GET` and `Access-Control-Request-Headers: authorization`. The preflight had no bearer token. These were the CORS headers in the Network response.

```http
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: authorization
Access-Control-Expose-Headers: X-Total-Count,Location
```

Chrome then sent the GET with the bearer token. The same preflight worked for `/api/stats`. The browser checks also covered redirecting back to `/books?from=test#list`, a failed login, registration, an admin editing an author, hidden author controls for readers and an invalid stored token.

### MongoDB

The running Compose project was named `assignment-11`. These are the equivalent commands from the project root. The salt and digest are masked.

```sh
docker compose exec mongo mongosh readinglist11 --quiet --eval 'db.users.findOne()'
docker compose exec mongo mongosh readinglist11 --quiet --eval 'db.books.findOne()'
```

```js
// db.users.findOne()
{
  _id: ObjectId('6b17180ef5049460a2241e35'),
  email: 'ada@example.com',
  passwordHash: '$2b$12$[redacted]',
  role: 'user',
  createdAt: ISODate('2026-12-07T20:33:18.841Z'),
  updatedAt: ISODate('2026-12-07T20:33:18.841Z'),
  __v: 0
}

// db.books.findOne()
{
  _id: ObjectId('6b17180ff5049460a2241e3e'),
  owner: ObjectId('6b17180ef5049460a2241e35'),
  title: 'The Hobbit',
  author: ObjectId('6b17180ff5049460a2241e37'),
  year: 1937,
  genre: 'fantasy',
  read: true,
  rating: 5,
  tags: [
    'classic',
    'adventure',
    'dragons'
  ],
  __v: 0,
  createdAt: ISODate('2026-12-07T20:33:19.443Z'),
  updatedAt: ISODate('2026-12-07T20:33:19.443Z')
}
```

Ada's record contains a normalized email, a salted bcrypt hash with cost 12, a role and timestamps. There is no plaintext password or token. The book's `owner` matches Ada's `_id`. Its `author` is another ObjectId pointing to the shared author document. The API populates the author's name for display.

## HTTP evidence

The following 20 responses were captured with `curl --include` against the local API. The login token is redacted, so that example retains the original Content-Length and ETag. Requests with secrets used standard input. For example, with a valid token already in the shell variable `TOKEN`, a protected request can be repeated like this.

```sh
printf 'Authorization: Bearer %s\n' "$TOKEN" | curl --include -H @- http://localhost:3000/api/me
```

For the role test the JSON body included `"role":"admin"` alongside the email and password. For the owner test, Ali submitted the following body with his own token. Compare the returned owner with the two `/api/me` responses.

```json
{"title":"The Hobbit","year":1937,"author":"6b17180ff5049460a2241e37","owner":"6b17180ef5049460a2241e35"}
```

The tampering test changed only the payload's role and kept the original signature. The expiry test signed a separate HS256 token for Ada with `expiresIn: '1s'` and waited 1.6 seconds before the request. The temporary book was removed before comparing statistics. The successful admin deletion used a newly added author with no books.

### Register a reader

`POST /api/auth/register`

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 154
ETag: W/"9a-BgFzo4PstuyHrsjqlo5jDJ2w5uQ"
Date: Mon, 07 Dec 2026 20:35:50 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":"6b1718a6ad2f09b5bd1ba674","email":"reader@example.com","role":"user","createdAt":"2026-12-07T20:35:50.021Z","updatedAt":"2026-12-07T20:35:50.021Z"}
```

### Register with an extra `"role":"admin"` field

`POST /api/auth/register`

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 153
ETag: W/"99-ZF80tHUw+q4WcQpY4wEN4ad8HBU"
Date: Mon, 07 Dec 2026 20:35:50 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":"6b1718a6ad2f09b5bd1ba675","email":"extra@example.com","role":"user","createdAt":"2026-12-07T20:35:50.315Z","updatedAt":"2026-12-07T20:35:50.315Z"}
```

### Register the same email with spaces and different casing

`POST /api/auth/register`

```http
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 36
ETag: W/"24-5B56xuvmw3IrU+e3WAtyoxowjFk"
Date: Mon, 07 Dec 2026 20:35:50 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Email already registered"}
```

### Register with an invalid email

`POST /api/auth/register`

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 39
ETag: W/"27-7wBqbEJA8Gs1lohhZDpHVb4Lplw"
Date: Mon, 07 Dec 2026 20:35:50 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Enter a valid email address"}
```

### Log in as Ada with uppercase email

`POST /api/auth/login`

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 339
ETag: W/"153-JPDcADQXbC9HASaMm1oFs1HKspc"
Date: Mon, 07 Dec 2026 20:35:51 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"token":"[redacted]","user":{"id":"6b17180ef5049460a2241e35","email":"ada@example.com","role":"user","createdAt":"2026-12-07T20:33:18.841Z","updatedAt":"2026-12-07T20:33:18.841Z"}}
```

### Wrong password

`POST /api/auth/login`

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 37
ETag: W/"25-3YG4LRpklFolV4uVOnUIRm2hZA0"
Date: Mon, 07 Dec 2026 20:35:52 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid email or password"}
```

### Unknown email

`POST /api/auth/login`

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 37
ETag: W/"25-3YG4LRpklFolV4uVOnUIRm2hZA0"
Date: Mon, 07 Dec 2026 20:35:52 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid email or password"}
```

### Ada’s account

`GET /api/me`

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 151
ETag: W/"97-EI8urGWyVmMCNj1ELparXG0LvF8"
Date: Mon, 07 Dec 2026 20:35:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":"6b17180ef5049460a2241e35","email":"ada@example.com","role":"user","createdAt":"2026-12-07T20:33:18.841Z","updatedAt":"2026-12-07T20:33:18.841Z"}
```

### No token

`GET /api/me`

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 20:35:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

### Edited role, original signature

`GET /api/me`

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 20:35:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

### Expired token

`GET /api/me`

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 20:35:56 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

### Ali requests Ada’s book

`GET /api/books/6b17180ff5049460a2241e3e`

```http
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 59
ETag: W/"3b-p+xan1djJeKkALiqzJPHJcH87uQ"
Date: Mon, 07 Dec 2026 20:35:56 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book with id 6b17180ff5049460a2241e3e not found"}
```

### Ali’s account before the ownership test

`GET /api/me`

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 151
ETag: W/"97-B9tLiAOfH8uHS7hOJSRRgIoKdc8"
Date: Mon, 07 Dec 2026 20:35:56 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":"6b17180ff5049460a2241e36","email":"ali@example.com","role":"user","createdAt":"2026-12-07T20:33:19.118Z","updatedAt":"2026-12-07T20:33:19.118Z"}
```

### Ali sends Ada’s owner id and copies her title

`POST /api/books`

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Location: /api/books/6b1718acad2f09b5bd1ba678
Content-Type: application/json; charset=utf-8
Content-Length: 299
ETag: W/"12b-7vFPQct2oW1KmNSVVCQOAz6jfxY"
Date: Mon, 07 Dec 2026 20:35:56 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":"6b1718acad2f09b5bd1ba678","owner":"6b17180ff5049460a2241e36","title":"The Hobbit","author":{"id":"6b17180ff5049460a2241e37","name":"J.R.R. Tolkien"},"year":1937,"genre":"other","read":false,"rating":null,"tags":[],"createdAt":"2026-12-07T20:35:56.793Z","updatedAt":"2026-12-07T20:35:56.793Z"}
```

### Remove the test copy before checking totals

`DELETE /api/books/6b1718acad2f09b5bd1ba678`

```http
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Date: Mon, 07 Dec 2026 20:35:56 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

### Reader tries to delete a shared author

`DELETE /api/authors/6b17180ff5049460a2241e37`

```http
HTTP/1.1 403 Forbidden
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 41
ETag: W/"29-ggeyS0112wjoG6AaIc31KQpcR/Y"
Date: Mon, 07 Dec 2026 20:35:56 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Administrator access required"}
```

### Admin passes the role check but the author still has books

`DELETE /api/authors/6b17180ff5049460a2241e37`

```http
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 77
ETag: W/"4d-AptUaI5nD2sMbQLlyk2Q435rBuc"
Date: Mon, 07 Dec 2026 20:35:56 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Cannot delete J.R.R. Tolkien: they still have 2 books in the list"}
```

### Admin deletes an unused author

`DELETE /api/authors/6b1718acad2f09b5bd1ba67a`

```http
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Date: Mon, 07 Dec 2026 20:35:56 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

### Ada’s statistics

`GET /api/stats`

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 111
ETag: W/"6f-GZ6bNbcmfQdA8OV/Lk4XJYdY3cU"
Date: Mon, 07 Dec 2026 20:35:57 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":5,"read":3,"unread":2,"averageRating":4.7,"byGenre":{"fiction":2,"fantasy":1,"history":1,"science":1}}
```

### Ali’s statistics

`GET /api/stats`

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 99
ETag: W/"63-Y5rL1d6LooX0Bb13Qu5ThMqspCg"
Date: Mon, 07 Dec 2026 20:35:57 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":4,"read":3,"unread":1,"averageRating":3.5,"byGenre":{"fantasy":2,"fiction":1,"science":1}}
```

## Reasoning and experiments

### 1. Why does middleware order matter?

A second copy of the server on port 3099 ran `cors` after `requireAuth`. Chrome reported “Response to preflight request doesn't pass access control check” and a missing `Access-Control-Allow-Origin` header. The first failure was `OPTIONS /api/me` with 401 because the browser asks for permission to send the Authorization header before it sends the token. Chrome stopped there, so the GET never reached the server.

### 2. Why bcrypt?

SHA-256 is designed to be fast, which lets someone with a stolen database test many guesses per second. Bcrypt adds a random salt and an adjustable amount of work per guess. Three local `performance.now()` measurements around awaited hashes took 67.7, 68.1 and 67.7 ms at cost 10, then 1339.7, 1119.0 and 1180.3 ms at cost 14. Four more rounds of doubling mean about 16 times the work, which slows both attackers and real logins, so the application uses cost 12.

### 3. What happens when the role changes inside the token?

The test decoded Ada's middle JWT segment from base64url, changed `user` to `admin` and encoded it again with the original header and signature. The server returned 401 because the signature no longer matched the signed data. Calling `jwt.decode` on that same token returned the edited admin role without checking its signature, so trusting it would let the caller choose permissions.

### 4. When should the API use 401, 403 and 404?

A missing token on `/api/me` gets 401 because there is no verified identity yet, so a role denial or a missing account would be misleading. Ada's attempt to delete Tolkien gets 403 because the user is authenticated and can see the author but lacks the required role. Ali's request for Ada's book gets 404 because it is absent from his list, and a 403 would reveal that the book exists while a 401 would reject a valid session.

### 5. Can login errors reveal whether an account exists?

Five alternating curl measurements in milliseconds gave **276.2, 275.5, 276.4, 277.5, 272.4** for a wrong password and **276.9, 273.9, 277.9, 275.2, 273.4** for an unknown address. Both returned the same 401, Bearer challenge and JSON error, with overlapping timings. An early return for unknown emails would skip bcrypt and make them much faster. A dummy comparison reduces that signal, though database caching and document loading could still produce small differences across many trials.

### 6. Does logging out invalidate the token?

After clicking Log out in Chrome, the session disappeared from localStorage. Replaying the old bearer token with curl against `/api/me` still returned 200 because the signature and expiry remained valid and the account still existed. Immediate revocation would require server-side state, such as a list of revoked token identifiers checked on each request until expiry.

### 7. What are the risks of browser storage?

The client keeps only the token and user in localStorage under `reading-list-session`. An XSS vulnerability could run JavaScript in the application's origin and steal that token. An HttpOnly cookie would prevent direct JavaScript access, but browsers attach cookies automatically, so the application would need CSRF protection.

## Self-study notes

- [bcrypt input limits](https://github.com/kelektiv/node.bcrypt.js#security-issues-and-concerns) explain that bcrypt processes only the first 72 bytes. Different suffixes could otherwise match the same hash. The minimum counts Unicode code points and `Buffer.byteLength` measures UTF-8 bytes. Tests accepted 18 four-byte emoji and rejected 19, and login also rejected an extra suffix beyond 72 bytes.
- [OWASP authentication guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html#authentication-responses) shows how an early exit can reveal an unknown username. The server generates a dummy cost-12 hash once at startup and uses it when the database has no match.
- [Node crypto](https://nodejs.org/api/crypto.html#cryptorandombytessize-callback) provides cryptographically strong random bytes. The setup command converts 32 random bytes to 64 hex characters, which are easy to put in a local environment file.
- [jsonwebtoken](https://github.com/auth0/node-jsonwebtoken#jwtverifytoken-secretorpublickey-options-callback) supports an explicit list of allowed algorithms. Verification allows only HS256. Expiry raises `TokenExpiredError`, a subclass of `JsonWebTokenError`, which also covers invalid signatures. Both get a generic 401. Database exceptions go to Express separately. A test with a failing user lookup returned 500.
- [HTTP semantics, section 15.5.2](https://www.rfc-editor.org/rfc/rfc9110.html#section-15.5.2) requires a challenge on a 401 response. The shared helper sets `WWW-Authenticate: Bearer` so the client knows the accepted scheme.
- [Token expiry options](https://github.com/auth0/node-jsonwebtoken#jwtsignpayload-secretorprivatekey-options-callback) allow a time string with units. A one-second lifetime makes the expiry test repeatable without editing a signed payload or changing the computer clock.
- [OAuth 2.0, section 1.5](https://www.rfc-editor.org/rfc/rfc6749.html#section-1.5) describes refresh tokens. A client can exchange one at the authorization server for a new access token. This project issues only an access token and requires login again after expiry.
