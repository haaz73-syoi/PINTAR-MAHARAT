import type { SVGProps } from 'react'

/** Small line icons, drawn on a 24-unit grid with a 1.75 stroke. */
function Icon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    />
  )
}

export function PlayIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M8.9 6.6v10.8a.9.9 0 0 0 1.37.77l8.6-5.4a.9.9 0 0 0 0-1.54l-8.6-5.4a.9.9 0 0 0-1.37.77Z" fill="currentColor" stroke="none" />
    </Icon>
  )
}

export function ArrowIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M4.5 12h15M13.5 6l6 6-6 6" />
    </Icon>
  )
}

export function BookIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M12 6.5C10.3 5 7.8 4.5 4 4.6v13.2c3.8-.1 6.3.4 8 1.9 1.7-1.5 4.2-2 8-1.9V4.6c-3.8-.1-6.3.4-8 1.9Z" />
      <path d="M12 6.5v13.2" />
    </Icon>
  )
}
