import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'

interface Message { id: number; text: string; action?: { label: string; run: () => void } }
const Ctx = createContext<(text: string, action?: Message['action']) => void>(() => {})
export const useToast = () => useContext(Ctx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<Message | null>(null)
  const timer = useRef(0)
  const say = useCallback((text: string, action?: Message['action']) => {
    clearTimeout(timer.current)
    setMsg({ id: Date.now(), text, action })
    timer.current = window.setTimeout(() => setMsg(null), action ? 8000 : 3200)
  }, [])
  return (
    <Ctx value={say}>
      {children}
      <div className="toast-dock" role="status">
        {msg && (
          <div className="toast" key={msg.id}>
            <span>{msg.text}</span>
            {msg.action && <button type="button" onClick={() => { msg.action!.run(); setMsg(null) }}>{msg.action.label}</button>}
          </div>
        )}
      </div>
    </Ctx>
  )
}
