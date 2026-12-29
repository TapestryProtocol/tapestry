import { useBrainMode } from '../../context/BrainModeContext';
import BrainstormSearch from '../BrainstormSearch';
import BrainHome from './BrainHome';

export default function HomeRoute() {
  const { onBrain, checking } = useBrainMode();
  if (checking || onBrain) return <BrainHome />;
  return <BrainstormSearch />;
}
