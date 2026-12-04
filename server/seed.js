import { User } from './models/User.js';
import { hashPassword, validPassword } from './passwords.js';
import { saveAdmin } from './admin.js';
import mongoose from 'mongoose';
import { connectToDatabase } from './db.js';
import { Author } from './models/Author.js';
import { Book, initBooks } from './models/Book.js';

const SEED_AUTHORS = [
  { name: 'J.R.R. Tolkien', born: 1892 },
  { name: 'George Orwell', born: 1903 },
  { name: 'Frank Herbert', born: 1920 },
  { name: 'Stephen Hawking', born: 1942 },
  { name: 'Yuval Noah Harari', born: 1976 },
  { name: 'Ursula K. Le Guin', born: 1929 },
  // No books on purpose: shows that an author without books can be deleted.
  { name: 'Isaac Asimov' },
];

// `author` is the author's NAME here; it is replaced by the real ObjectId
// once the authors have been inserted.
const SEED_BOOKS = [
  { title: 'The Hobbit', author: 'J.R.R. Tolkien', year: 1937, genre: 'fantasy', read: true, rating: 5, tags: ['classic', 'adventure', 'dragons'] },
  { title: 'The Fellowship of the Ring', author: 'J.R.R. Tolkien', year: 1954, genre: 'fantasy', read: true, rating: 4, tags: ['classic', 'epic'] },
  { title: '1984', author: 'George Orwell', year: 1949, genre: 'fiction', read: true, rating: 5, tags: ['classic', 'dystopia'] },
  { title: 'Animal Farm', author: 'George Orwell', year: 1945, genre: 'fiction', read: false },
  { title: 'Dune', author: 'Frank Herbert', year: 1965, genre: 'fiction', read: true, rating: 4, tags: ['space', 'desert'] },
  { title: 'A Brief History of Time', author: 'Stephen Hawking', year: 1988, genre: 'science', read: true, rating: 3, tags: ['physics', 'cosmology'] },
  { title: 'Sapiens', author: 'Yuval Noah Harari', year: 2011, genre: 'history', read: false, tags: ['humanity'] },
  { title: 'A Wizard of Earthsea', author: 'Ursula K. Le Guin', year: 1968, genre: 'fantasy', read: true },
  { title: 'The Left Hand of Darkness', author: 'Ursula K. Le Guin', year: 1969, genre: 'science', read: false },
];

const password = process.env.SEED_PASSWORD;
if (!validPassword(password)) {
  console.error('Set SEED_PASSWORD (at least 8 characters and at most 72 bytes)');
  process.exit(1);
}

try {
  await connectToDatabase();
  await Promise.all([Author.init(), User.init(), initBooks()]);
  await Book.deleteMany({});
  await Author.deleteMany({});
  await User.deleteMany({});

  const readers = [];
  for (const email of ['ada@example.com', 'ali@example.com']) {
    readers.push(await User.create({ email, passwordHash: await hashPassword(password) }));
  }
  await saveAdmin('admin@example.com', password);

  const authors = await Author.insertMany(SEED_AUTHORS);
  const idByName = new Map(authors.map((author) => [author.name, author._id]));
  const books = await Book.insertMany(
    SEED_BOOKS.map((book, index) => ({
      ...book,
      author: idByName.get(book.author),
      owner: readers[index % 2]._id,
    })),
  );
  console.log(`Inserted 2 readers, 1 admin, ${authors.length} authors and ${books.length} books`);
} catch {
  console.error('Could not seed the database. Check MONGODB_URI, MongoDB and the indexes.');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
