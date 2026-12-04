import { useState } from 'react'
import { useAuth } from '../useAuth.js'
import AuthorForm from './AuthorForm.jsx'
import AuthorList from './AuthorList.jsx'

export default function AuthorsPanel({ authors, status, error, onCreate, onEdit, onDelete }) {
  const { user } = useAuth()
  const [editing, setEditing] = useState(null)
  const isAdmin = user.role === 'admin'

  async function save(values) {
    if (editing) {
      await onEdit(editing.id, values)
      setEditing(null)
    } else {
      await onCreate(values)
    }
  }

  async function remove(author) {
    await onDelete(author)
    if (editing?.id === author.id) setEditing(null)
  }

  return (
    <section className="panel" aria-labelledby="authors-title">
      <h2 id="authors-title">{editing ? 'Edit author' : 'Authors'}</h2>
      <AuthorForm key={editing?.id ?? 'new'} author={editing} onSubmit={save} onCancel={() => setEditing(null)} />
      <AuthorList authors={authors} status={status} error={error}
        onEdit={isAdmin ? setEditing : null} onDelete={remove} />
    </section>
  )
}
