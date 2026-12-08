import { useApp } from '../AppContext'
import Icon from './Icon'

export default function SearchBar() {
  const { page, searchQuery, setSearchQuery, goRoot } = useApp()

  const updateQuery = (value) => {
    setSearchQuery(value)
    if (value.trim()) {
      if (page.view !== 'search') goRoot('search')
    } else if (page.view === 'search') {
      goRoot('home')
    }
  }

  return (
    <label className="search-input global-search relative flex h-11 justify-center w-full max-w-md items-center rounded-full">
      <Icon name="search" className="pointer-events-none absolute left-4 size-[18px] text-neutral-400" />
      <input
        aria-label="Search songs"
        value={searchQuery}
        onChange={(event) => updateQuery(event.target.value)}
        placeholder="Search songs"
        className="h-full min-w-0 flex-1 bg-transparent pl-11 pr-4 text-sm outline-none placeholder:text-neutral-400"
      />
      {searchQuery && (
        <button
          type="button"
          onClick={() => updateQuery('')}
          aria-label="Clear search"
          className="mr-2 grid size-8 shrink-0 place-items-center rounded-full text-neutral-400 transition hover:bg-white/10 hover:text-white"
        >
          <Icon name="close" className="size-4" />
        </button>
      )}
    </label>
  )
}
