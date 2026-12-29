import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import RatingStars from '../components/Rating/RatingStars';
import TipSelection from '../components/Rating/TipSelection';
import { Button } from 'shared/src/components/Button';

// Missing stubs
const CommentInput = ({ value, onValueChange }: any) => (
  <textarea
    className="w-full p-3 border rounded-lg"
    value={value}
    onChange={(e) => onValueChange(e.target.value)}
    placeholder="Ajouter un commentaire..."
  />
);
const IssueSelection = ({ selectedIssues, onIssuesChange }: any) => (
  <div className="text-sm text-gray-500 italic">Signaler un problème (Prochainement disponible)</div>
);

const RideRating: React.FC = () => {
  const navigate = useNavigate();
  const { rideId } = useParams<{ rideId: string }>();

  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [tip, setTip] = useState(0);
  const [issues, setIssues] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (rating < 1) {
      setError('Please select a rating');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      // API call to submit rating would go here
      setSuccess(true);
      setTimeout(() => {
        navigate('/');
      }, 1500);
    } catch (err: any) {
      setError(err.message || 'Failed to submit rating');
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="flex items-center justify-center min-h-[80vh] px-4">
        <div className="text-center space-y-6">
          <div className="flex items-center justify-center w-20 h-20 bg-green-100 rounded-full">
            <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-900">Merci pour votre avis !</h2>
          <p className="text-gray-600">
            Votre évaluation aidera à améliorer notre service pour tous les utilisateurs.
          </p>
          <Button onClick={() => navigate('/')}>Retour à l'accueil</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] px-4 py-8">
      <div className="max-w-xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Évaluez votre course</h1>
          <p className="text-gray-600">
            Votre avis est précieux pour nous aider à améliorer notre service.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-4">
            <div className="flex items-center">
              <span className="mr-3 text-gray-600">Note : </span>
              <RatingStars
                rating={rating}
                onRatingSelect={setRating}
                readOnly={false}
              />
            </div>
          </div>

          <IssueSelection
            selectedIssues={issues}
            onIssuesChange={setIssues}
          />

          <TipSelection
            selectedTip={tip}
            onTipChange={setTip}
          />

          <CommentInput
            value={comment}
            onValueChange={setComment}
          />

          <div className="flex items-center justify-between">
            <Button
              variant="outline"
              onClick={() => navigate('/')}
              className="flex-1 mr-3"
            >
              Ignorer
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={submitting}
            >
              {submitting ? 'Envoi...' : 'Soumettre l\'avis'}
            </Button>
          </div>
        </form>

        {error && (
          <div className="mt-4 p-4 bg-red-50 border-l-4 border-red-500 text-red-700">
            {error}
          </div>
        )}
      </div>
    </div>
    );
};

export default RideRating;
