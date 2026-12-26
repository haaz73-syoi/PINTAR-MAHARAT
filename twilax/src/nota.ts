/* A line at the foot of the screen, gone after a while: for what the player has to know about the saves. */
export async function nota(key: string) {
  const { default: i18n } = await import('../../src/i18n')
  document.querySelector('.twilax-nota')?.remove()
  const note = Object.assign(document.createElement('p'), { className: 'twilax-nota', textContent: i18n.t(key) })
  note.setAttribute('role', 'status')
  document.body.append(note)
  setTimeout(() => note.remove(), 9000)
}
