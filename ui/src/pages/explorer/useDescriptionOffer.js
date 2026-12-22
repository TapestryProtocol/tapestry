import { useCallback, useEffect, useRef, useState } from 'react';
import { WORDS, fill } from '@tapestry/explorerWords';
import { descriptionOffer, formFields, notRequired } from '@tapestry/explorerChange';
import { useFirmwareSafety } from './FirmwareSafetyContext';
import { readAnswer } from './readAll';
import { useToast } from './ToastContext';
import useChange from './useChange';
import { useTrailLinks } from './useTrail';

/**
 * The offer under a required Description in the form of a new element (story tapestry-explorer-change #6; ADR
 * tapestry-explorer-change/0006 Decisions 1 and 4 to 6). Everything the offer does lives here, so the form only wires it.
 *
 * Given `data`, the form's describe-concept answer, it reads who made the concept (graph describe-properties on its
 * header, once, and only when the JSON Schema requires a description and the form shows a Description input), and gives
 * explorerChange.descriptionOffer's `model`. `press()` sends graph update-property { property, required: false },
 * asking nothing first; `going` holds from the press until the form is redrawn or the failure shows. On done it reads
 * describe-concept again (`fresh`; explorerChange.notRequired of the old answer when that read fails), shows the toast
 * (CH66 with "See the change", or CH68; "Close" named CH67), and raises `settled`, with `outcome` set. Refused, it holds
 * `failure` for the panel (CH69), and `gone` after a refusal by a rule, so the control goes for the form's life; it
 * raises `settled` too, with `outcome` null. A 401 or a 403 goes to onReadStatus.
 *
 * The concept's firmware fact counts only while the safety context reads `locked` (story firmware-safety-switch #3; ADR
 * firmware-safety-switch/0003 § 3), so with safety off a concept that comes with the firmware gets the offer.
 *
 * → { data, model, author, going, gone, failure, fresh, settled, outcome, press, tryAgain, clearFailure }: `data` is
 * `fresh` or the answer given, which the form draws from.
 */

const DESCRIBE = '/api/tapestry/graph/describe-concept';
const PROPERTIES = '/api/tapestry/graph/describe-properties';
const UPDATE = '/api/tapestry/graph/update-property';

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const answered = (r) => r.status >= 200 && r.status <= 299 && r.body && r.body.success === true && isObject(r.body.data);

export default function useDescriptionOffer({ concept, data, sectionKey, onReadStatus }) {
  const [author, setAuthor] = useState(null);
  const [going, setGoing] = useState(false);
  const [gone, setGone] = useState(false);
  const [failure, setFailure] = useState(null);
  const [fresh, setFresh] = useState(null);
  const [settled, setSettled] = useState(0);
  const [outcome, setOutcome] = useState(null);
  const change = useChange(UPDATE);
  const { locked } = useFirmwareSafety();
  const toast = useToast();
  const { link } = useTrailLinks();
  const live = useRef(true);
  const asked = useRef(false);
  const sending = useRef(false);
  const gate = useRef(onReadStatus);
  gate.current = onReadStatus;
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);

  const current = fresh || data;
  const entries = current ? formFields(current.properties, current.schema && current.schema.document, sectionKey) : [];
  const needs = entries.some((e) => e.field === 'description' && e.required);
  const header = current && isObject(current.concept) && typeof current.concept.conceptHeader === 'string' ? current.concept.conceptHeader : null;

  // Who made the concept, read once per form, only where the offer could stand (Decision 1).
  useEffect(() => {
    if (!needs || !header || asked.current) return;
    asked.current = true;
    (async () => {
      const r = await readAnswer(PROPERTIES, { node: header });
      if (!live.current) return;
      if (r.status === 401 || r.status === 403) { gate.current(r.status); return; }
      if (answered(r) && isObject(r.body.data.author)) setAuthor(r.body.data.author);
    })();
  }, [needs, header]);

  const model = current ? descriptionOffer({ entries, properties: current.properties, firmware: !!current.firmware, author, gone, locked }) : null;
  const property = model && model.show === 'offer' ? model.property : null;
  const conceptName = (concept && concept.name) || WORDS.X84;

  const send = useCallback(async (key) => {
    if (!key || sending.current) return;
    sending.current = true;
    setGoing(true);
    const a = await change.send({ property: key, required: false });
    if (!a || !live.current) { sending.current = false; if (live.current) setGoing(false); return; }
    if (a.kind === 'done') {
      const d = a.data || {};
      const query = { concept: concept.key, pov: 'everyone' };
      const r = await readAnswer(DESCRIBE, query);
      if (!live.current) return;
      if (r.status === 401 || r.status === 403) gate.current(r.status);
      // The page agrees with what the operation answered, even when the re-read fails (Decision 5).
      setFresh(answered(r) ? r.body.data : notRequired(current, sectionKey, 'description'));
      setFailure(null);
      setOutcome(d.outcome === 'unchanged' ? 'unchanged' : 'updated');
      toast.show({
        template: d.outcome === 'unchanged' ? WORDS.CH68 : WORDS.CH66,
        name: conceptName,
        values: { concept: conceptName },
        closeLabel: fill(WORDS.CH67, { concept: conceptName }),
        open: null,
        change: d.change && d.change.id ? link({ node: d.change.id }, { name: WORDS.CH34 }) : null,
      });
    } else if (a.kind === 'gate') {
      gate.current(a.status);
      sending.current = false;
      setGoing(false);
      return;
    } else {
      // held, unreached or refused (Decision 6). A field refusal has no field of the element to stand under: it is a
      // refusal like any other, with its code.
      const f = a.kind === 'fields' ? { kind: 'refused', code: a.code } : a;
      setFailure(f);
      setOutcome(null);
      if (f.kind !== 'unreached') setGone(true);
    }
    sending.current = false;
    setGoing(false);
    setSettled((n) => n + 1);
  }, [change, concept, current, sectionKey, toast, link, conceptName]);

  const press = useCallback(() => { send(property); }, [send, property]);
  const tryAgain = press;
  const clearFailure = useCallback(() => setFailure(null), []);

  return { data: current, model, author, going, gone, failure, fresh, settled, outcome, press, tryAgain, clearFailure };
}
