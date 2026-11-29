import { useEffect, useState } from 'react'
import { useSyncStore } from '../../stores/syncStore'
import { createPairingCode, joinWithCode, leaveSync, refreshDeviceCount, syncNow } from '../../services/sync/syncEngine'
import { SyncStatusPill } from './SyncStatusPill'

const JOIN_MESSAGES: Record<string, string> = {
  invalid_code: 'Code galat hai ya expire ho gaya (10 minute). Naya code banwao.',
  throttled: 'Bahut galat tries. 15 minute baad try karo.',
  disabled: 'Sync is build mein set up nahi hai.',
}

const btn =
  'px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-semibold border border-[var(--border-subtle)] bg-[var(--bg-base)] text-[var(--text-primary)] hover:border-[var(--color-primary)] cursor-pointer disabled:opacity-50'

function useMinutesLeft(expiresAt: number | null): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!expiresAt) return
    const t = setInterval(() => setNow(Date.now()), 15_000)
    return () => clearInterval(t)
  }, [expiresAt])
  return expiresAt ? Math.max(0, Math.ceil((expiresAt - now) / 60_000)) : 0
}

/** Phase 7: pair devices with an XXXX-XXXX code; playlists and liked songs then sync between them. */
export function SettingsSyncSection() {
  const status = useSyncStore((s) => s.status)
  const code = useSyncStore((s) => s.pairingCode)
  const expiresAt = useSyncStore((s) => s.codeExpiresAt)
  const minutesLeft = useMinutesLeft(expiresAt)
  const deviceCount = useSyncStore((s) => s.deviceCount)
  const offError = useSyncStore((s) => (s.status === 'off' ? s.error : null))
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const on = status !== 'off' && status !== 'disabled'
  useEffect(() => {
    if (on) void refreshDeviceCount()
  }, [on])

  if (status === 'disabled') return null

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setMessage(null)
    try {
      await fn()
    } catch {
      if (!useSyncStore.getState().error) setMessage('Server se baat nahi ho payi. Internet check karke dobara try karo.')
    } finally {
      setBusy(false)
    }
  }

  const makeCode = () => run(async () => void (await createPairingCode()))
  const join = () =>
    run(async () => {
      const result = await joinWithCode(input)
      if (result === 'ok') setInput('')
      setMessage(result === 'ok' ? 'Pair ho gaya. Library sync ho rahi hai.' : JOIN_MESSAGES[result] ?? null)
    })

  return (
    <section className="p-5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-3" aria-label="Devices sync">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Devices sync</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Phone aur PC par same playlists aur liked songs. Local files ka audio sync nahi hota, sirf naam.
          </p>
        </div>
        <SyncStatusPill />
      </div>

      {on && deviceCount !== null && (
        <p data-testid="device-count" className="text-xs text-[var(--text-secondary)]">
          {deviceCount > 1 ? `Is group mein ${deviceCount} devices jude hain.` : 'Abhi sirf ye device juda hai. Doosre par code daalo.'}
        </p>
      )}
      {offError && (
        <p role="alert" className="text-xs text-[var(--text-secondary)]">
          {offError}
        </p>
      )}

      {code && minutesLeft > 0 && (
        <div className="p-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)]">
          <p className="text-[11px] text-[var(--text-muted)]">Doosre device par ye code daalo ({minutesLeft} min baaki):</p>
          <p data-testid="pairing-code" className="text-2xl font-mono font-bold tracking-widest text-[var(--text-primary)] mt-1">
            {code}
          </p>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" className={btn} disabled={busy} onClick={makeCode}>
          {on ? 'Naya device jodo (code banao)' : 'Sync on karo (code banao)'}
        </button>
        {on && (
          <>
            <button type="button" className={btn} disabled={busy} onClick={() => run(async () => { await syncNow(); await refreshDeviceCount() })}>
              Abhi sync karo
            </button>
            <button type="button" className={btn} disabled={busy} onClick={() => run(leaveSync)}>
              Is device par sync band karo
            </button>
          </>
        )}
      </div>

      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="XXXX-XXXX"
          aria-label="Pairing code"
          maxLength={9}
          autoCapitalize="characters"
          className="flex-1 min-h-[44px] px-3 rounded-xl bg-[var(--bg-base)] border border-[var(--border-subtle)] text-sm font-mono uppercase text-[var(--text-primary)]"
        />
        <button type="button" className={btn} disabled={busy || input.trim().length < 8} onClick={join}>
          Code se jodo
        </button>
      </div>

      {message && (
        <p role="alert" className="text-xs text-[var(--text-secondary)]">
          {message}
        </p>
      )}
    </section>
  )
}
