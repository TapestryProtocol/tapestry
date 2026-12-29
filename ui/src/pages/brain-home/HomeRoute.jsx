import { WORDS } from '@tapestry/brainHomeWords';
import { useBrainMode } from '../../context/BrainModeContext';
import BrainstormSearch from '../BrainstormSearch';
import BrainHome from './BrainHome';
import './brain.css';

export default function HomeRoute() {
  const { onBrain, checking } = useBrainMode();
  if (checking) {
    return (
      <main className="bsp-page brain-page brain-loading">
        <p className="brain-status" role="status">{WORDS.loading}</p>
      </main>
    );
  }
  if (onBrain) return <BrainHome />;
  return <BrainstormSearch />;
}
