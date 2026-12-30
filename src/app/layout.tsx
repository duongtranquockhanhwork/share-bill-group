import '@fontsource-variable/phudu'
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import type { Metadata, Viewport } from 'next'
import { headers } from 'next/headers'
import type { ReactNode } from 'react'
import { LangProvider } from '@/client/i18n'
import { ServiceWorker } from '@/components/ServiceWorker'
import { THEME_COLOR } from '@/effects/theme-color'
import { toLang } from '@/i18n'
import { choice, chosenMessages } from '@/server/choices'
import '@/styles/base.css'
import '@/styles/note.css'
import '@/styles/home.css'
import '@/styles/group.css'
import '@/styles/sheet.css'
import '@/styles/effects.css'

async function chosenTheme() {
  const theme = await choice('theme')
  return theme === 'dark' || theme === 'light' ? theme : undefined
}

/** The address the reader used. Link previews need complete picture addresses, and the app can run on any host. */
async function origin(): Promise<URL | null> {
  const sent = await headers()
  const first = (name: string) => sent.get(name)?.split(',')[0]?.trim()
  const url = `${first('x-forwarded-proto') ?? 'http'}://${first('x-forwarded-host') ?? first('host')}`
  return URL.parse(url)
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await chosenMessages()
  return {
    metadataBase: await origin(),
    title: { default: `${t.appName}: ${t.tagline}`, template: `%s | ${t.appName}` },
    description: t.intro,
    icons: { icon: '/icon/192', apple: '/icon/180' },
    appleWebApp: { title: t.appName, capable: true, statusBarStyle: 'default' },
    openGraph: { type: 'website', siteName: t.appName, images: { url: '/icon/512', width: 512, height: 512 } },
  }
}

export async function generateViewport(): Promise<Viewport> {
  const theme = await chosenTheme()
  return {
    viewportFit: 'cover',
    themeColor: theme
      ? THEME_COLOR[theme]
      : [
          { media: '(prefers-color-scheme: light)', color: THEME_COLOR.light },
          { media: '(prefers-color-scheme: dark)', color: THEME_COLOR.dark },
        ],
  }
}

export default async function Layout({ children }: { children: ReactNode }) {
  const lang = toLang(await choice('lang'))
  return (
    <html lang={lang} data-theme={await chosenTheme()}>
      <body>
        <LangProvider lang={lang}>{children}</LangProvider>
        <ServiceWorker />
      </body>
    </html>
  )
}
