'use strict';
/**
 * The two shapes of a primary property's links, for story graph-operations-first-slice #139 (ADR
 * graph-operations-first-slice/0139). No operation makes the new shape yet, so relink() changes a concept that the
 * real create-concept made, in a test's own graph:
 *
 *   'today'  pp -IS_THE_PRIMARY_PROPERTY_FOR-> header, and pp -IS_A_PROPERTY_OF-> JSON Schema (as it was made)
 *   'new'    pp -IS_THE_PRIMARY_PROPERTY_FOR-> JSON Schema, and nothing else
 *   'both'   all three links: what a concept passes through while it is moved
 *
 * relink(state, nodes, shape, { graphs }) → state, changed in place. nodes is create-concept's concept.nodes. In 'new', the JSON of
 *   the property tree graph and of the core nodes graph, which write that link down, say the link the graph then has;
 *   graphs: false leaves their JSON as it is, for a concept that has no such node.
 * linksOf(state, nodes) → the primary property's own links as sorted text: 'PRIMARY header', 'PRIMARY schema',
 *   'MEMBER schema', and the type and key of any other node either type runs to.
 * LINKS → what linksOf gives for a concept in each shape.
 * nodesOf(state, headerKey) → those nodes of a concept in today's shape, by create-concept's names, read off its links.
 * loseSchema(state, nodes) → state without the concept's JSON Schema node, its tags, and every link either had.
 * scene() → { where, breed, ferret, f, set, sable, fido }, made once a process by the real operations over the graph a
 *   firmware install leaves (wordPropertyFixtures.js): breed, with the element Sable; and ferret, with breed (its values
 *   from breed), coat, an object, which holds colour, the set Small ferrets, and in it Fido, whose breed is Sable. breed
 *   and ferret are create-concept's concept.nodes; f names ferret's property nodes; the rest are tapestryKeys.
 * inShape(shape, more) → a folder of its own holding that scene with ferret in that shape, then changed by
 *   more(state, scene).
 */

const W = require('./wordPropertyFixtures');

const PRIMARY = 'IS_THE_PRIMARY_PROPERTY_FOR';
const MEMBER = 'IS_A_PROPERTY_OF';
const SHAPES = Object.freeze(['today', 'new', 'both']);
const LINKS = Object.freeze({
  today: ['MEMBER schema', 'PRIMARY header'],
  new: ['PRIMARY schema'],
  both: ['MEMBER schema', 'PRIMARY header', 'PRIMARY schema'],
});

const byKey = (state, key) => {
  const n = state.nodes.find((x) => x.props.tapestryKey === key && !x.labels.includes('NostrEventTag'));
  if (!n) throw new Error(`primaryPropertyShapes: the graph has no node keyed ${key}`);
  return n;
};
const tagsOf = (state, eid) => new Set(state.rels.filter((r) => r.type === 'HAS_TAG' && r.from === eid).map((r) => r.to));
function jsonTag(state, key) {
  const tags = tagsOf(state, byKey(state, key).eid);
  const tag = state.nodes.find((n) => tags.has(n.eid) && n.props.type === 'json');
  if (!tag) throw new Error(`primaryPropertyShapes: ${key} has no json tag`);
  return tag;
}
/** Change the relationship that `from`'s slug has in a graph node's JSON, by its type. */
function editEdge(state, graphKey, fromSlug, type, change) {
  const tag = jsonTag(state, graphKey);
  const json = JSON.parse(tag.props.value);
  const edge = json.graph.relationships.find((r) => r.nodeFrom.slug === fromSlug && r.relationshipType.slug === type);
  if (!edge) throw new Error(`primaryPropertyShapes: ${graphKey} writes no ${type} from ${fromSlug}`);
  change(edge, json.graph);
  tag.props.value = JSON.stringify(json);
}

function relink(state, nodes, shape, { graphs = true } = {}) {
  if (!SHAPES.includes(shape)) throw new Error(`primaryPropertyShapes: no shape ${shape}`);
  if (shape === 'today') return state;
  const [h, js, pp] = ['conceptHeader', 'jsonSchema', 'primaryProperty'].map((k) => byKey(state, nodes[k]).eid);
  const own = (r, type, to) => r.type === type && r.from === pp && r.to === to;
  const toHeader = state.rels.find((r) => own(r, PRIMARY, h));
  if (!toHeader || !state.rels.some((r) => own(r, MEMBER, js))) throw new Error('primaryPropertyShapes: relink starts from today\'s shape');
  const toSchema = { ...toHeader, eid: state.nextEid++, to: js, props: { ...toHeader.props } };
  if (shape === 'both') { state.rels.push(toSchema); return state; }
  state.rels = state.rels.map((r) => (r === toHeader ? toSchema : r)).filter((r) => !own(r, MEMBER, js));
  if (!graphs) return state;
  const slug = JSON.parse(jsonTag(state, nodes.primaryProperty).props.value).word.slug;
  const schemaSlug = JSON.parse(jsonTag(state, nodes.jsonSchema).props.value).word.slug;
  editEdge(state, nodes.propertyTreeGraph, slug, MEMBER, (edge, graph) => {
    edge.relationshipType = { ...edge.relationshipType, slug: PRIMARY };
    graph.relationshipTypes = [{ slug: PRIMARY }, ...graph.relationshipTypes];
  });
  editEdge(state, nodes.coreNodesGraph, slug, PRIMARY, (edge) => { edge.nodeTo = { ...edge.nodeTo, slug: schemaSlug }; });
  return state;
}

function linksOf(state, nodes) {
  const pp = byKey(state, nodes.primaryProperty).eid;
  const names = new Map([[byKey(state, nodes.conceptHeader).eid, 'header']]);
  const js = state.nodes.find((n) => n.props.tapestryKey === nodes.jsonSchema);
  if (js) names.set(js.eid, 'schema');
  const keyOf = (eid) => { const n = state.nodes.find((x) => x.eid === eid); return n ? n.props.tapestryKey : 'no node'; };
  return state.rels.filter((r) => r.from === pp && (r.type === PRIMARY || r.type === MEMBER))
    .map((r) => `${r.type === PRIMARY ? 'PRIMARY' : 'MEMBER'} ${names.get(r.to) || keyOf(r.to)}`).sort();
}

function nodesOf(state, headerKey) {
  const h = byKey(state, headerKey).eid;
  const at = (type) => { const r = state.rels.find((x) => x.type === type && x.to === h); return r ? state.nodes.find((n) => n.eid === r.from).props.tapestryKey : null; };
  return { conceptHeader: headerKey, jsonSchema: at('IS_THE_JSON_SCHEMA_FOR'), primaryProperty: at(PRIMARY), propertyTreeGraph: at('IS_THE_PROPERTY_TREE_GRAPH_FOR'), coreNodesGraph: at('IS_THE_CORE_GRAPH_FOR') };
}

function loseSchema(state, nodes) {
  const { eid } = byKey(state, nodes.jsonSchema);
  const gone = new Set([eid, ...tagsOf(state, eid)]);
  state.nodes = state.nodes.filter((n) => !gone.has(n.eid));
  state.rels = state.rels.filter((r) => !gone.has(r.from) && !gone.has(r.to));
  return state;
}

let SCENE = null;
function scene() {
  if (SCENE) return SCENE;
  const { post } = W;
  const quick = { real: false };
  const where = W.start({ label: 'shapes-' });
  const a = W.run(where, [post('breed', 'create-concept', { name: 'breed' }), post('ferret', 'create-concept', { name: 'ferret' })], quick);
  const breed = a.data('breed').concept.nodes;
  const ferret = a.data('ferret').concept.nodes;
  const add = (id, body) => post(id, 'add-property', { concept: ferret.conceptHeader, ...body });
  const b = W.run(where, [
    add('breed', { name: 'breed', type: 'string' }),
    add('coat', { name: 'coat', type: 'object', description: 'Its coat' }),
    post('Sable', 'create-element', { concept: breed.conceptHeader, name: 'Sable' }),
    post('set', 'create-set', { parent: ferret.superset, name: 'Small ferrets' }),
  ], quick);
  const f = { breed: b.data('breed').property.property, coat: b.data('coat').property.property };
  const set = b.data('set').set.tapestryKey;
  const sable = b.data('Sable').element.tapestryKey;
  const c = W.run(where, [
    add('colour', { parent: f.coat, name: 'colour', type: 'string' }),
    post('link', 'enumerate', { property: f.breed, source: breed.conceptHeader }),
    post('Fido', 'create-element', { concept: ferret.conceptHeader, name: 'Fido', set, fields: { breed: `tapestry:${sable}` } }),
  ]);
  f.colour = c.data('colour').property.property;
  c.data('link');
  SCENE = { where, breed, ferret, f, set, sable, fido: c.data('Fido').element.tapestryKey };
  return SCENE;
}
function inShape(shape, more = null) {
  const s = scene();
  return W.start({ from: s.where, label: `shapes-${shape}-`, edit: (state) => { relink(state, s.ferret, shape); if (more) more(state, s); } });
}

module.exports = { scene, inShape, PRIMARY, MEMBER, SHAPES, LINKS, byKey, jsonTag, relink, linksOf, nodesOf, loseSchema };
