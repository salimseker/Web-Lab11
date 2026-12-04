import express from 'express';
import cors from 'cors';
import { connectToDatabase } from './db.js';
import { Author } from './models/Author.js';
import { initBooks } from './models/Book.js';
import { User } from './models/User.js';
import { sendError } from './errors.js';
import { requireAuth, requireRole } from './middleware/auth.js';
import { validateId } from './routes/common.js';
import { login, register } from './routes/auth.js';
import { listAuthors, getAuthor, addAuthor, editAuthor, deleteAuthor } from './routes/authors.js';
import { listBooks, getBook, addBook, replaceBook, editBook, deleteBook } from './routes/books.js';
import { getStats } from './routes/stats.js';

const port = Number(process.env.PORT) || 3000;
const origin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length < 32) {
  console.error('JWT_SECRET must contain at least 32 characters');
  process.exit(1);
}

const app = express();

function logRequest(req, res, next) {
  const start = Date.now();
  const path = req.path;
  res.on('finish', () => {
    console.log(req.method, path, res.statusCode, Date.now() - start + 'ms');
  });
  next();
}

app.use(logRequest);
app.use(cors({ origin, exposedHeaders: ['X-Total-Count', 'Location'] }));
app.use(express.json());

app.post('/api/auth/register', register);
app.post('/api/auth/login', login);

app.use(['/api/me', '/api/books', '/api/stats', '/api/authors'], requireAuth);
app.get('/api/me', (req, res) => res.json(req.user));
app.get('/api/stats', getStats);

app.get('/api/books', listBooks);
app.post('/api/books', addBook);
app.get('/api/books/:id', validateId, getBook);
app.put('/api/books/:id', validateId, replaceBook);
app.patch('/api/books/:id', validateId, editBook);
app.delete('/api/books/:id', validateId, deleteBook);

app.get('/api/authors', listAuthors);
app.post('/api/authors', addAuthor);
app.get('/api/authors/:id', validateId, getAuthor);
app.patch('/api/authors/:id', validateId, requireRole('admin'), editAuthor);
app.delete('/api/authors/:id', validateId, requireRole('admin'), deleteAuthor);

app.use('/api', (req, res) => sendError(res, 404, 'Not found'));

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed') return sendError(res, 400, 'Request body is not valid JSON');
  if (err.status >= 400 && err.status < 500) return sendError(res, err.status, 'Invalid request');
  sendError(res, 500, 'Something went wrong');
});

try {
  await connectToDatabase();
  await Promise.all([Author.init(), User.init(), initBooks()]);
  app.listen(port, () => console.log('Reading List API listening on port', port));
} catch {
  console.error('Cannot start API. Check MONGODB_URI, MongoDB and collection indexes.');
  process.exit(1);
}
