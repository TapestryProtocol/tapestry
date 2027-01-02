import { Link } from 'react-router-dom';
import { WEFTS_PATH } from '@tapestry/explorerAddress';
import { WEFTS, fill } from '@tapestry/explorerWords';
import ScrollBox from './ScrollBox';
import { useReadOne } from './readAll';

/**
 * The wefts loaded onto the warp, on the Findings page of an instance that runs firmware v2 (lifecycle list-wefts; ADR
 * fibercode-v2/0002). Loading and exporting them is on the Wefts tab (WeftsPage.jsx), which it links to.
 */

const LIST = '/api/tapestry/lifecycle/list-wefts';
const noGate = () => {};
const number = (n) => Number(n).toLocaleString('en-US');
const sitsOn = (beneath) => (beneath.length ? beneath.map((b) => `${b.name} ${b.least}`).join(', ') : WEFTS.warpAlone);

export default function WeftPanel() {
  const { value } = useReadOne(LIST, {}, (d) => d, noGate);
  if (!value || value.on !== true) return null;
  return (
    <section className="explorer-wefts" aria-label={WEFTS.title}>
      <h2 className="h4">{WEFTS.title}</h2>
      {value.warp ? (
        <ScrollBox label={WEFTS.title} className="explorer-scroll explorer-weft-scroll">
          <table className="explorer-weft-table body-small">
            <thead><tr>{WEFTS.heads.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
            <tbody>
              <tr>
                <th scope="row">{WEFTS.warp}</th>
                <td className="mono">{value.warp.sha256.slice(0, 8)}</td>
                <td>{number(value.warp.inGraph)}</td>
                <td>{WEFTS.locked}</td>
              </tr>
              {value.wefts.map((w) => (
                <tr key={w.name}>
                  <th scope="row">{w.stratum ? fill(WEFTS.stratum, { name: w.name }) : w.name}</th>
                  <td>{w.version || WEFTS.unexported}</td>
                  <td>{w.inGraph === w.nodes ? number(w.nodes) : fill(WEFTS.of, { n: number(w.inGraph), of: number(w.nodes) })}</td>
                  <td>{w.version ? sitsOn(w.beneath) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollBox>
      ) : <p className="body-small">{WEFTS.unseeded}</p>}
      <p className="body-small"><Link className="explorer-link" to={WEFTS_PATH}>{WEFTS.elsewhere}</Link></p>
    </section>
  );
}
