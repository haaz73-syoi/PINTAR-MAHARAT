import { Component, type ReactNode } from 'react'

interface Props {
  /** What to show when a part could not be fetched or drawn. */
  ganti: ReactNode
  onGagal?: () => void
  children: ReactNode
}

/** A net under a part that is fetched late: if it fails, only that part goes, never the whole game. */
export class Jaring extends Component<Props, { gagal: boolean }> {
  state = { gagal: false }
  static getDerivedStateFromError() {
    return { gagal: true }
  }
  componentDidCatch(error: unknown) {
    console.warn('Tidak dapat dimuat', error)
    this.props.onGagal?.()
  }
  render() {
    return this.state.gagal ? this.props.ganti : this.props.children
  }
}
