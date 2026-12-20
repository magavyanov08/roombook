import { Link } from 'react-router-dom';

interface NotFoundPageProps {
  title?: string;
  text?: string;
}

export function NotFoundPage({ title = 'Страница не найдена', text = 'Такого адреса в RoomBook нет.' }: NotFoundPageProps) {
  return (
    <main className="page__main not-found" id="content">
      <title>{`${title} — RoomBook`}</title>
      <p className="not-found__code" aria-hidden="true">
        404
      </p>
      <h1>{title}</h1>
      <p>{text}</p>
      <p>
        <Link className="button" to="/rooms">
          К списку аудиторий
        </Link>
      </p>
    </main>
  );
}
