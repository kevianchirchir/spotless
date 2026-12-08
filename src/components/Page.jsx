export default function Page({ children }) {
  return (
    <main className="main-surface min-w-0 flex-1 overflow-y-auto rounded-2xl p-7">
      {children}
    </main>
  )
}