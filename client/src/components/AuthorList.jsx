import { useState } from 'react'
import ErrorMessage from './ErrorMessage.jsx'

function AuthorList({ authors, status, error, onEdit, onDelete }) {
  const [deletingId, setDeletingId] = useState(null)
  const [deleteError, setDeleteError] = useState(null)

  const handleDelete = async (author) => {
    if (!window.confirm(`Delete the author “${author.name}”?`)) {
      return
    }
    setDeletingId(author.id)
    setDeleteError(null)
    try {
      await onDelete(author)
    } catch (error) {
      setDeleteError(error)
    } finally {
      setDeletingId(null)
    }
  }

  if (status === 'error') {
    return (
      <p className="form-error" role="alert">
        Could not load the authors: {error}
      </p>
    )
  }

  if (status === 'loading' && authors.length === 0) {
    return (
      <p className="hint" role="status">
        Loading authors…
      </p>
    )
  }

  return (
    <>
      {authors.length === 0 ? (
        <p className="hint">No authors yet.</p>
      ) : (
        <ul className="authors" aria-label="Authors">
          {authors.map((author) => (
            <li key={author.id} className="authors__item">
              <span>
                {author.name}
                {author.born != null && <span className="hint"> (born {author.born})</span>}
              </span>
              {onEdit && (
                <div className="author-actions">
                  <button className="button button--small" disabled={deletingId !== null}
                    onClick={() => onEdit(author)} aria-label={`Edit ${author.name}`}>Edit</button>
                  <button className="button button--danger button--small" disabled={deletingId !== null}
                    onClick={() => handleDelete(author)} aria-label={`Delete ${author.name}`}>
                    {deletingId === author.id ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <ErrorMessage error={deleteError} />
    </>
  )
}

export default AuthorList
