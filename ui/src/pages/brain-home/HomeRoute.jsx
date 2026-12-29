import { useBrainMode } from '../../context/BrainModeContext';
import { usePageSkin } from '../../skins/skin';
import BrainstormSearch from '../BrainstormSearch';
import BrainHome from './BrainHome';

export default function HomeRoute() {
  const { onBrain, checking } = useBrainMode();
  const brain = checking || onBrain;
  usePageSkin(brain);
  if (brain) return <BrainHome />;
  return <BrainstormSearch />;
}
