
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';

const NotFoundPage = () => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4 text-center">
      <h1 className="text-9xl font-black text-gray-200">404</h1>
      <p className="text-2xl font-bold text-gray-900 mt-4">Oups ! Page introuvable</p>
      <p className="text-gray-600 mt-2 max-w-md">La page que vous recherchez n'existe pas ou a été déplacée.</p>
      <Link to="/dashboard" className="mt-8">
        <Button>Retour au tableau de bord</Button>
      </Link>
    </div>
  );
};

export default NotFoundPage;
