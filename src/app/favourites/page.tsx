import { FavouritesView } from "@/components/saved-views"
import { PageTitle } from "@/components/ui"

export default function FavouritesPage() {
  return <div className="shell page"><PageTitle title="Favourites">Keep promising PGs handy while you search.</PageTitle><FavouritesView /></div>
}
