import { formatNumber } from '../lib/format';
import { Button } from './Button';

interface PaginationProps {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  label?: string;
}

export function Pagination({ page, totalPages, onChange, label = 'Страницы результатов' }: PaginationProps) {
  if (totalPages <= 1) return null;
  return (
    <nav className="pager" aria-label={label}>
      <Button
        variant="ghost"
        disabled={page <= 1}
        onClick={() => {
          onChange(page - 1);
        }}
      >
        ← Назад
      </Button>
      <p className="pager__info" aria-live="polite">
        Страница {formatNumber(page)} из {formatNumber(totalPages)}
      </p>
      <Button
        variant="ghost"
        disabled={page >= totalPages}
        onClick={() => {
          onChange(page + 1);
        }}
      >
        Вперёд →
      </Button>
    </nav>
  );
}
