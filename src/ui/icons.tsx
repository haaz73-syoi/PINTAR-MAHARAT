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

/** A turning arrow (anticlockwise; mirrored for the other way). */
export function TurnIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M4.5 9.5C6 6.4 9 4.6 12.2 4.6c4.300 0 7.800 3.300 7.800 7.400s-3.500 7.400-7.800 7.400c-2.600 0-4.900-1.200-6.300-3.100" />
      <path d="M4.200 4.600v5.200h5.200" />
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

export function GearIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M10.300 3.500h3.400l.5 2.500 1.700.7 2.100-1.400 2.400 2.400-1.400 2.100.7 1.700 2.500.5v3.400l-2.500.5-.7 1.700 1.400 2.100-2.400 2.400-2.100-1.400-1.700.7-.5 2.500h-3.400l-.5-2.500-1.700-.7L6 21.900l-2.400-2.400L5 17.400l-.7-1.700-2.500-.5v-3.400l2.500-.5L5 9.600 3.600 7.500 6 5.100l2.100 1.400 1.700-.7Z" transform="translate(1.200 .4) scale(.9)" />
      <circle cx="12" cy="12.500" r="3" />
    </Icon>
  )
}

export function UserIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="8.5" r="3.75" />
      <path d="M4.75 19.5c1.3-3.3 4-5 7.25-5s5.95 1.7 7.25 5" />
    </Icon>
  )
}

export function MailIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
      <path d="m4.5 7 7.5 6 7.5-6" />
    </Icon>
  )
}

/** Google's own "G", in its four colours, as Google asks sign-in buttons to show it. */
export function GoogleIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 48 48" width="1em" height="1em" aria-hidden="true" focusable="false" {...props}>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

export function BackIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M19.5 12h-15M10.5 6l-6 6 6 6" />
    </Icon>
  )
}

export function SunIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" />
    </Icon>
  )
}

export function MoonIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M19.5 14.6A7.9 7.9 0 0 1 9.4 4.5a7.9 7.9 0 1 0 10.1 10.1Z" />
    </Icon>
  )
}

export function SunsetIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M7.5 16a4.5 4.5 0 0 1 9 0M3 19.5h18M12 4.5v3.5M4.9 9.4l1.6 1.6M19.1 9.4l-1.6 1.6" />
    </Icon>
  )
}

export function ClockIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </Icon>
  )
}

export function GaugeIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M4 17a8 8 0 1 1 16 0" />
      <path d="M12 17l4-5" />
    </Icon>
  )
}

export function LockIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <rect x="5.5" y="10.5" width="13" height="9.5" rx="2" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </Icon>
  )
}

export function RunIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <circle cx="14.5" cy="4.8" r="1.8" />
      <path d="M9 20l3-5.5 3 2.5v4M7 11l3.5-3h4l2.5 3.5 2.5 1M12 14.5l1.5-6.5" />
    </Icon>
  )
}

export function DoorIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M5 21V5.5A2.5 2.5 0 0 1 7.5 3h7A2.5 2.5 0 0 1 17 5.5V21M3 21h18" />
      <path d="M17 7.5l3-1.5v15" />
      <circle cx="13.5" cy="12.5" r="0.9" />
    </Icon>
  )
}

export function PhoneRotateIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <rect x="3" y="7.5" width="18" height="10" rx="2" />
      <path d="M17 7.5V6a2 2 0 0 0-2-2h-1.5M7 4.5 5.5 3M5.5 6 7 4.5" />
    </Icon>
  )
}

export function MapIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M9 4.5 3.5 6.5v13L9 17.5l6 2 5.5-2v-13L15 6.5z" />
      <path d="M9 4.5v13M15 6.5v13" />
    </Icon>
  )
}

export function CloseIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Icon>
  )
}

export function ShoeIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M2.8 17.2c0-1 .7-1.7 1.7-1.7h14.2c1.6 0 2.7.8 2.7 2 0 .8-.6 1.3-1.4 1.3H4.4c-.9 0-1.6-.7-1.6-1.6z" />
      <path d="M12 15.5c.7-3 2.1-4.6 4-4.6 1.6 0 2.8 1.5 3.3 4.6" />
      <path d="M4.3 15.5C4 11.5 4.6 8 6.2 5.800" />
      <path d="M5 10.5c2.7.3 5.100 1.800 7 5" />
    </Icon>
  )
}

export function CamelIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M3.5 9.5l2-1.5 1.5 1.2 1 4.3c.6 1.4 1.8 2 3 2h4.5c1.6 0 2.8-1 3-2.6l.4-2.4" />
      <path d="M9 13.5c.6-3.6 2.4-6 4.6-6s3.8 2.2 4.8 4.5c.5 1 1 1.3 1.6 1" />
      <path d="M9.5 15.3V21M12 15.5V21M16 15.5V21M18.4 14.5V21" />
    </Icon>
  )
}

export function HorseIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M7 3.2l-.4 1.7-3.4 4.4c-.3.5 0 1.1.6 1.2l1.7.2 1-1.3c1 1.4 1.7 2.8 2.2 4.4" />
      <path d="M6.6 4.9c2.4 1 3.8 2.5 4.5 4.3h6.3c1.5 0 2.6 1.1 2.6 2.6v2" />
      <path d="M8.6 14h11.1" />
      <path d="M19.8 10.2c1.3.8 1.7 2.6 1.2 4.8" />
      <path d="M9.8 14v6.5M12.2 14v6.5M16.4 14v6.5M18.8 14v6.5" />
    </Icon>
  )
}
