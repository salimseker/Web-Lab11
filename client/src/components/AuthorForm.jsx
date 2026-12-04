import { useState } from 'react'
import ErrorMessage from './ErrorMessage.jsx'

const EMPTY_VALUES = Object.freeze({ name: '', born: '' })

// A blank year clears the old value when editing.
const toPayload = (values, editing) => ({
  name: values.name,
  ...(values.born ? { born: Number(values.born) } : editing ? { born: null } : {}),
})

/**
 * Small form to add an author. The server validates the values and its
 * unique index refuses a second author with the same name (409); that
 * message, or the `details` of a failed validation, is shown here.
 */
function AuthorForm({ author, onSubmit, onCancel }) {
  const [values, setValues] = useState(author ? { name: author.name, born: String(author.born ?? '') } : EMPTY_VALUES)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState(null)

  const setField = (field) => (event) => setValues((previous) => ({ ...previous, [field]: event.target.value }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (values.name.trim() === '') {
      setError({ message: 'Please enter the author’s name.' })
      return
    }

    setIsSubmitting(true)
    setError(null)
    try {
      await onSubmit(toPayload(values, Boolean(author)))
      setValues(EMPTY_VALUES)
    } catch (submitError) {
      setError(submitError)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form className="author-form" onSubmit={handleSubmit} noValidate aria-label={author ? 'Edit author' : 'Add an author'}>
      <div className="author-form__row">
        <div className="field">
          <label htmlFor="author-name">Name</label>
          <input id="author-name" value={values.name} onChange={setField('name')} maxLength={100} />
        </div>
        <div className="field">
          <label htmlFor="author-born">Born (optional)</label>
          <input id="author-born" type="number" inputMode="numeric" value={values.born} onChange={setField('born')} />
        </div>
      </div>

      <ErrorMessage error={error} />

      <button type="submit" className="button" disabled={isSubmitting}>
        {isSubmitting ? 'Saving…' : author ? 'Save author' : 'Add author'}
      </button>
      {author && <button type="button" className="button" disabled={isSubmitting} onClick={onCancel}>Cancel</button>}
    </form>
  )
}

export default AuthorForm
