import mongoose from 'mongoose';
import { schemaOptions, textRules, yearRules } from './shared.js';

export const GENRES = Object.freeze(['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other']);

const TITLE_MAX_LENGTH = 100;
const MIN_RATING = 1;
const MAX_RATING = 5;
const MAX_TAGS = 5;
const TAG_MAX_LENGTH = 20;

// Compare text ignoring upper/lower case: "Dune" and "dune" are equal.
// (strength 1 = base letters only, 2 = also accents, 3 = also case.)
export const CASE_INSENSITIVE = Object.freeze({ locale: 'en', strength: 2 });

// The defaults of the optional fields, written ONCE: used by the schema and
// by PUT, which puts every optional field that is left out back to these.
export const BOOK_DEFAULTS = Object.freeze({ genre: 'other', read: false, rating: null, tags: Object.freeze([]) });

const bookSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    title: textRules('Title', TITLE_MAX_LENGTH),

    // REFERENCE: only the author's ObjectId is stored in the book.
    // populate('author') replaces it with the author document when reading.
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Author',
      required: [true, 'Author is required'],
    },

    year: { ...yearRules('Year'), required: [true, 'Year is required'] },

    genre: {
      type: String,
      enum: { values: GENRES, message: `Genre must be one of: ${GENRES.join(', ')}` },
      default: BOOK_DEFAULTS.genre,
    },

    read: { type: Boolean, default: BOOK_DEFAULTS.read },

    rating: {
      type: Number,
      default: BOOK_DEFAULTS.rating,
      min: [MIN_RATING, `Rating must be between ${MIN_RATING} and ${MAX_RATING}`],
      max: [MAX_RATING, `Rating must be between ${MIN_RATING} and ${MAX_RATING}`],
      validate: [
        {
          validator: (rating) => rating === null || Number.isInteger(rating),
          message: 'Rating must be a whole number',
        },
        {
          // A regular function (not an arrow) so that `this` is the book
          // being saved: the rule compares two fields of the same document.
          validator: function onlyReadBooksAreRated(rating) {
            return rating === null || this.read === true;
          },
          message: 'Only a book that has been read can have a rating',
        },
      ],
    },

    // EMBEDDED: the tags are stored inside the book document itself.
    tags: {
      type: [
        {
          type: String,
          trim: true,
          lowercase: true,
          minLength: [1, 'A tag cannot be empty'],
          maxLength: [TAG_MAX_LENGTH, `A tag must be at most ${TAG_MAX_LENGTH} characters`],
        },
      ],
      validate: {
        validator: (tags) => tags.length <= MAX_TAGS,
        message: `A book can have at most ${MAX_TAGS} tags`,
      },
    },
  },
  schemaOptions,
);

// A title can appear in different users' lists.
bookSchema.index({ owner: 1, author: 1, title: 1 }, { unique: true, collation: CASE_INSENSITIVE });

export const Book = mongoose.model('Book', bookSchema);

// Assignment 10 used a global unique index. Adding a new index doesn't remove it.
export async function initBooks() {
  await Book.init();
  if (await Book.collection.indexExists('author_1_title_1')) {
    await Book.collection.dropIndex('author_1_title_1');
  }
}
