import { useEffect, useRef } from 'react';
import { groupView } from '@tapestry/explorerSafety';
import { WORDS } from '@tapestry/explorerWords';
import { Button } from './ds/Button';
import { useReload } from './ChangeFailure';
import { useFirmwareSafety } from './FirmwareSafetyContext';

/**
 * The group "Firmware safety" in the Explorer's account menu (story firmware-safety-switch #3; ADR
 * firmware-safety-switch/0003 § 2 and Amendment 1; design guide, "The switch in the account menu" and "Turning safety
 * off, and on"). ExplorerFrame hands it to the menu as extraSection. It draws explorerSafety.groupView and holds no word
 * of its own.
 *
 * Top to bottom: the head; then a skeleton bar while the Explorer reads the switch, CH329's panel when it cannot, or the
 * switch; then the confirm (owner, turning off) or CH328's panel; then CH321, and CH322 for an admin.
 *
 * The switch is one button with role="switch", named CH320, its two halves "On" and "Off" with the half in force pressed
 * (is-active, as the "Searching as" pair's). An admin's stays focusable with aria-disabled and does nothing; while a
 * change is out the owner's is disabled.
 *
 * Focus: the confirm's title takes focus when the confirm opens. "Keep safety on", or Esc while the confirm asks, closes
 * it and puts focus back on the switch; that Esc calls preventDefault(), so the menu stays open and the next Esc closes
 * it. The menu closing any other way (a click outside, the account button) unmounts the group, which closes a confirm
 * still asking, so it never comes back with the menu. A disabled control loses focus, so when a change answers, the
 * switch takes focus back (Amendment 1, item 7), or, when no readable answer came and no switch stands, the title of the
 * panel in its place (Amendment 3). When the group mounts or openRequest rises past focusHandled
 * (openSwitch(), LockLine's CH330), the switch takes focus and the request is recorded, so a later open by the account
 * button moves no focus.
 */
export default function FirmwareSafetyGroup({ onReload = null } = {}) {
  const reload = useReload(onReload);
  const safety = useFirmwareSafety();
  const { role, ask, keep, confirm, tryAgain, openRequest, focusHandled } = safety;
  const view = groupView(safety, role, WORDS);
  const sw = view.switch;
  // groupView disables the switch for a reader who may not change it (CH322 stands then) and while a change is out.
  const readOnly = view.ownerOnly !== null;
  const out = !!sw && sw.disabled && !readOnly;
  const asking = !!view.confirm && !view.confirm.sending;

  const rootRef = useRef(null);
  const switchRef = useRef(null);
  const titleRef = useRef(null);
  const failureRef = useRef(null);
  const focusSwitch = () => { if (switchRef.current) switchRef.current.focus(); };

  useEffect(() => {
    if (openRequest > focusHandled.current) {
      focusHandled.current = openRequest;
      focusSwitch();
    }
  }, [openRequest]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (asking && titleRef.current) titleRef.current.focus();
  }, [asking]);

  // The menu's close takes the confirm with it: when the group leaves the page, a confirm still asking closes and safety
  // stays on. keep() leaves a change already sending alone.
  useEffect(() => () => keep(), []); // eslint-disable-line react-hooks/exhaustive-deps

  // When a change answers, focus goes back to the switch, unless the reader has moved it out of the group since.
  const wasOut = useRef(out);
  useEffect(() => {
    const was = wasOut.current;
    wasOut.current = out;
    if (!was || out) return;
    const el = document.activeElement;
    if (!el || el === document.body || (rootRef.current && rootRef.current.contains(el))) focusSwitch();
  }, [out]);

  // With no readable answer the panel takes the switch's place, so its title takes the focus the switch or the confirm had.
  // A menu opened on a panel already there moves no focus.
  const alone = view.body === 'unknown';
  const wasAlone = useRef(alone);
  useEffect(() => {
    const was = wasAlone.current;
    wasAlone.current = alone;
    if (was || !alone) return;
    const el = document.activeElement;
    if ((!el || el === document.body || (rootRef.current && rootRef.current.contains(el))) && failureRef.current) failureRef.current.focus();
  }, [alone]);

  const onKeyDown = (e) => {
    if (e.key !== 'Escape' || !asking) return;
    e.preventDefault();
    keep();
    focusSwitch();
  };
  const keepOn = () => {
    keep();
    focusSwitch();
  };

  return (
    <div ref={rootRef} className="explorer-safety" onKeyDown={onKeyDown}>
      <span className="bs-usermenu-pov-switch-label">{view.head}</span>
      {view.body === 'reading' && <span className="explorer-bar explorer-safety-bar" aria-hidden="true" />}
      {view.unread && (
        <div role="alert" className="explorer-failure explorer-safety-panel">
          <p className="explorer-failure-title body-small">{view.unread.title}</p>
          <p className="body-small">{view.unread.sentence}</p>
          <Button variant="secondary" onClick={() => tryAgain()}>{view.unread.tryAgain}</Button>
        </div>
      )}
      {sw && (
        <button
          ref={switchRef}
          type="button"
          role="switch"
          className="explorer-safety-switch"
          aria-checked={sw.checked}
          aria-label={sw.name}
          aria-disabled={readOnly ? 'true' : undefined}
          disabled={out}
          onClick={() => { if (!sw.disabled) ask(); }}
        >
          {sw.label
            ? <span>{sw.label}</span>
            : sw.halves.map((word) => <span key={word} className={word === sw.pressed ? 'is-active' : undefined}>{word}</span>)}
        </button>
      )}
      {view.confirm && (
        <div className="explorer-safety-confirm">
          <p ref={titleRef} tabIndex={-1} className="explorer-safety-confirm-title body">{view.confirm.title}</p>
          <p className="body-small">{view.confirm.sentence}</p>
          <div className="explorer-confirm-actions">
            <Button disabled={view.confirm.sending} onClick={() => confirm()}>{view.confirm.confirm}</Button>
            <button type="button" className="explorer-text-control body-small" disabled={view.confirm.sending} onClick={keepOn}>{view.confirm.keep}</button>
          </div>
        </div>
      )}
      {view.failure && (
        <div role="alert" className="explorer-failure explorer-safety-panel">
          <p ref={failureRef} tabIndex={-1} className="explorer-failure-title body-small">{view.failure.title}</p>
          <p className="body-small">{view.failure.sentence}</p>
          {view.failure.tryAgain && <Button variant="secondary" onClick={() => tryAgain()}>{view.failure.tryAgain}</Button>}
          {view.failure.reload && <Button variant="secondary" onClick={reload}>{view.failure.reload}</Button>}
        </div>
      )}
      {view.line && <p className="body-small">{view.line}</p>}
      {view.ownerOnly && <p className="body-small">{view.ownerOnly}</p>}
    </div>
  );
}
