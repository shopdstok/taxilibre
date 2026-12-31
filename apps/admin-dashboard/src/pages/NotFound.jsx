import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-gray-100 p-8 flex items-center justify-center">
      <div className="text-center">
        <h1 className="font-display text-3xl font-black text-ink-950 tracking-tight">404 – Page not found</h1>
        <p className="mt-4 text-gray-600">
          The page you are looking for does not exist.
        </p>
        <Link to="/dashboard" className="mt-6 px-4 py-2 bg-ink-950 text-white rounded hover:bg-ink-800">
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}
