import { tracks } from '../data/catalog';
import { CatalogView } from '../components/feature/CourseCatalog';

export default function CoursesPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 pb-20">
      <CatalogView tracks={tracks} heading="All courses" />
    </div>
  );
}
