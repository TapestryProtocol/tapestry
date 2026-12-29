import { WORDS } from '@tapestry/brainHomeWords';
import { useAdvancedTools } from '../context/AdvancedToolsContext';
import '../pages/brain-home/brain.css';

export default function AdvancedToolsSection() {
  const { showAdvanced, setShowAdvanced, saveError } = useAdvancedTools();

  return (
    <section className="bss-card brain-advanced-tools">
      <h2 className="bss-card-header">{WORDS.advancedTools.heading}</h2>
      <p className="bss-card-body">{WORDS.advancedTools.sentence}</p>
      <div className="brain-advanced-tools-row">
        <label className="brain-advanced-tools-label">
          <input
            type="checkbox"
            role="switch"
            aria-checked={showAdvanced}
            checked={showAdvanced}
            onChange={(e) => setShowAdvanced(e.target.checked)}
          />
          <span>{WORDS.advancedTools.switchLabel}</span>
        </label>
        {saveError && (
          <span className="brain-inline-error" role="alert">{WORDS.advancedTools.saveFailed}</span>
        )}
      </div>
    </section>
  );
}
