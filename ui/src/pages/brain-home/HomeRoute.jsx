import { useEffect } from 'react';
import { WORDS } from '@tapestry/brainHomeWords';
import { useBrainMode } from '../../context/BrainModeContext';
import BrainTopBar from '../../components/BrainTopBar';
import BrainstormSearch from '../BrainstormSearch';
import BrainHome from './BrainHome';
import './brain.css';

export default function HomeRoute() {
  const { onBrain, checking } = useBrainMode();

  useEffect(() => {
    if (!checking || typeof document === 'undefined') return undefined;
    const prev = document.title;
    document.title = WORDS.homeHeading;
    return () => { document.title = prev; };
  }, [checking]);

  if (checking) {
    return (
      <div className="bsp-page brain-page">
        <BrainTopBar current="home" />
        <main className="brain-main">
          <h1 className="brain-heading">{WORDS.homeHeading}</h1>
          <p className="brain-status" role="status">{WORDS.loading}</p>
        </main>
      </div>
    );
  }
  if (onBrain) return <BrainHome />;
  return <BrainstormSearch />;
}
