import '@fontsource-variable/phudu'
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import type { Metadata, Viewport } from 'next'
import { cookies } from 'next/headers'
import type { ReactNode } from 'react'
import { LangProvider } from '@/client/i18n'
import { ServiceWorker } from '@/components/ServiceWorker'
import { LANG_COOKIE, messages, toLang } from '@/i18n'
import './globals.css'
import './effects.css'

async function currentLang() {
  return toLang((await cookies()).get(LANG_COOKIE)?.value)
}

export async function generateMetadata(): Promise<Metadata> {
  const t = messages(await currentLang())
  return {
    title: { default: `${t.appName}: ${t.tagline}`, template: `%s | ${t.appName}` },
    description: t.intro,
    icons: { icon: '/icon/192', apple: '/icon/180' },
    appleWebApp: { title: t.appName, capable: true, statusBarStyle: 'default' },
  }
}

export const viewport: Viewport = {
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f3eef2' },
    { media: '(prefers-color-scheme: dark)', color: '#181118' },
  ],
}

export default async function Layout({ children }: { children: ReactNode }) {
  const lang = await currentLang()
  const theme = (await cookies()).get('theme')?.value
  return (
    <html lang={lang} data-theme={theme === 'dark' || theme === 'light' ? theme : undefined}>
      <body>
        <LangProvider lang={lang}>{children}</LangProvider>
        <ServiceWorker />
      </body>
    </html>
  )
}
