export const stages = ['Saved', 'Applied', 'Interview', 'Offer', 'Closed']
export const limits = { company: 50, role: 70, action: 100 }

export function dateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function validate(data) {
  for (const [field, max] of Object.entries(limits)) {
    const value = data[field]
    if (typeof value !== 'string' || !value.trim() || value.length > max) {
      return `Enter a ${field} between 1 and ${max} characters.`
    }
  }
  if (!stages.includes(data.stage)) return 'Choose a valid stage.'
  const due = data.due
  if (typeof due !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(due)) {
    return 'Enter a date with a four-digit year.'
  }
  const date = new Date(due + 'T00:00:00Z')
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== due) {
    return 'Choose a valid calendar date.'
  }
}
