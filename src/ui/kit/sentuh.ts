import { useState } from 'react'

/** Whether this device is held and touched rather than typed on. */
export const useTouch = () => useState(() => window.matchMedia('(pointer: coarse)').matches)[0]
