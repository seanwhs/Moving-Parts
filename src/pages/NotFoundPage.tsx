import { Link } from 'react-router';
import { Home, MapPin } from 'lucide-react';
import { Button } from '../components/ui/primitives';

export function NotFoundCard({ title, message }: { title: string; message: string }) {
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
        <MapPin size={20} aria-hidden />
      </div>
      <h1 className="mt-4 text-lg font-semibold text-ink">{title}</h1>
      <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{message}</p>
      <Link to="/" className="mt-5 inline-block">
        <Button variant="outline">
          <Home size={15} aria-hidden /> Back to the catalog
        </Button>
      </Link>
    </div>
  );
}

export default function NotFoundPage() {
  return (
    <NotFoundCard
      title="404 — this node doesn't exist"
      message="The link pointed at a page that was never wired up. The catalog, however, is very real."
    />
  );
}
