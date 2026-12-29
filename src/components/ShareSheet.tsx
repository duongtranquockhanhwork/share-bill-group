'use client'

import { Share2 } from 'lucide-react'
import { useMessages } from '@/client/i18n'
import type { Group } from '@/core/model'
import { Qr } from './Qr'
import { Button, CopyButton, Sheet } from './ui'

export function ShareSheet({ group, onClose }: { group: Group; onClose: () => void }) {
  const t = useMessages()
  const link = `${location.origin}/g/${group.token}`
  return (
    <Sheet title={t.shareTitle} onClose={onClose}>
      <div className="sheet-body pay">
        <Qr text={link} label={t.shareTitle} />
        <p className="share-link">
          <span>{link}</span>
          <CopyButton text={link} label={t.copyLink} />
        </p>
        <p className="fine">{t.shareText}</p>
        {'share' in navigator && (
          <Button kind="main" onClick={() => navigator.share({ title: group.name, url: link }).catch(() => {})}>
            <Share2 size={18} />
            {t.sendLink}
          </Button>
        )}
      </div>
    </Sheet>
  )
}
