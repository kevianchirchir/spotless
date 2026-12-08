import Icon from './Icon'

const win = (m) => () => window.pywebview?.api?.[m]?.()

export default function TitleBar({ canBack, onBack, onSignOut }) {
  const btn = 'grid h-9 w-12 place-items-center text-neutral-400 transition hover:bg-white/10 hover:text-white'
  return (
    <div className="app-titlebar flex h-10 shrink-0 select-none items-center">
      <button onClick={onBack} disabled={!canBack} aria-label="Back"
        className={`${btn} disabled:opacity-30 disabled:hover:bg-transparent`}>
        <Icon name="back" />
      </button>
      <div className="pywebview-drag-region h-full flex-1 px-3 text-xs leading-10 text-neutral-400"
        onDoubleClick={win('toggle_maximize')}>
        <span className="flex h-full items-center gap-2 font-semibold tracking-wide text-neutral-300">
          <img src="/spotless_icon.png" alt="" className="size-6 shrink-0 object-contain" />
          Spotless
        </span>
      </div>
      {onSignOut && (
        <button onClick={onSignOut} className="h-9 px-3 text-xs text-neutral-300 hover:bg-white/10 hover:text-white">
          Sign out
        </button>
      )}
      <button onClick={win('minimize')} aria-label="Minimize" className={btn}><Icon name="min" className="size-4" /></button>
      <button onClick={win('toggle_maximize')} aria-label="Maximize" className={btn}><Icon name="max" className="size-4" /></button>
      <button onClick={win('close')} aria-label="Close" className={`${btn} hover:!bg-red-600`}><Icon name="close" className="size-4" /></button>
    </div>
  )
}