import { Link } from 'react-router-dom';
import { House, SearchX } from 'lucide-react';
import { EmptyState } from '../components/ui';

// Сторінка 404
function NotFoundPage() {
  return (
    <div className="page page-narrow not-found">
      <div className="not-found-code">404</div>
      <EmptyState
        icon={SearchX}
        title="Сторінку не знайдено"
        text="Можливо, посилання застаріло або акція вже закінчилась. Поверніться на головну — там багато свіжих пропозицій."
      >
        <Link to="/" className="btn btn-primary">
          <House size={16} /> На головну
        </Link>
      </EmptyState>
    </div>
  );
}

export default NotFoundPage;
