import { Component, type ReactNode } from 'react'
import { useGLTF } from '@react-three/drei'
import { useWorld } from './madinah/worldStore'
import './cubaLagi'

/*
 * What happens when a file of the world cannot be fetched, even after asking again (cubaLagi.ts).
 * AssetBoundary: the city or the traveller is missing, so the player is told, with a button to try again.
 * Diam: something fetched while already walking is missing; the walk goes on without it.
 */

/** If the city or the character cannot load, say so plainly instead of a blank screen. */
export class AssetBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    useWorld.getState().setAssetError(String((error as Error)?.message ?? error))
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

/** Seconds before a file that would not come is asked for again. */
const NANTI = 15

/** Without this file the town still works; it is asked for again after a while. */
export class Diam extends Component<{ url?: string; onFail?: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  timer = 0
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    const { url, onFail } = this.props
    console.warn('Tidak dapat dimuat', url ?? '', error)
    onFail?.()
    if (!url) return
    this.timer = window.setTimeout(() => {
      // The loader remembers a failure for good unless told to forget it.
      useGLTF.clear(url)
      this.setState({ failed: false })
    }, NANTI * 1000)
  }
  componentWillUnmount() {
    window.clearTimeout(this.timer)
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}
