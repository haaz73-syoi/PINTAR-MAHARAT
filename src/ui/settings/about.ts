import { createContext, useContext } from 'react'

/**
 * What the traveller is pointing at, as a key under `settings.` in the language files
 * ("volume.music"): the panel at the side explains it.
 */
export const About = createContext<{ about: string | null; tell: (key: string) => void }>({ about: null, tell: () => {} })

/** Spread over a row: pointing at it, touching it or reaching it with Tab brings its explanation. */
export function useAbout(key: string) {
  const { about, tell } = useContext(About)
  const say = () => {
    if (about !== key) tell(key)
  }
  return { 'data-on': about === key, onPointerEnter: say, onPointerDown: say, onFocus: say }
}
