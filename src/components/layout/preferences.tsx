import { Languages, Monitor, Moon, Sun } from "lucide-react"
import { THEMES, useTheme } from "./theme"
import type { Theme } from "./theme"
import { Button } from "@/components/ui/button"
import { saveProfile } from "@/features/profile/functions"
import * as m from "@/paraglide/messages"
import { getLocale, setLocale } from "@/paraglide/runtime"

const THEME_ICONS = { system: Monitor, light: Sun, dark: Moon }

export function themeLabel(theme: Theme) {
  return { system: m.theme_system, light: m.theme_light, dark: m.theme_dark }[
    theme
  ]()
}

export function ThemeButton() {
  const { theme, setTheme } = useTheme()
  const Icon = THEME_ICONS[theme]
  const next = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length]
  const label = `${m.theme_label()}: ${themeLabel(theme)}`
  return (
    <Button
      variant="ghost"
      size="icon-lg"
      aria-label={label}
      title={label}
      onClick={() => setTheme(next)}
    >
      <Icon className="size-[18px] text-muted-foreground" strokeWidth={1.5} />
    </Button>
  )
}

export async function switchLocale(signedIn: boolean) {
  const next = getLocale() === "ko" ? "en" : "ko"
  if (signedIn) {
    await saveProfile({ data: { locale: next } }).catch(() => undefined)
  }
  setLocale(next)
}

export function LocaleButton({ signedIn }: { signedIn: boolean }) {
  return (
    <Button
      variant="ghost"
      className="h-9 gap-2 px-2 text-dim"
      aria-label={m.language_label()}
      onClick={() => switchLocale(signedIn)}
    >
      <Languages
        className="size-[18px] text-muted-foreground"
        strokeWidth={1.5}
      />
      <span lang={getLocale() === "ko" ? "en" : "ko"}>
        {m.language_switch()}
      </span>
    </Button>
  )
}
