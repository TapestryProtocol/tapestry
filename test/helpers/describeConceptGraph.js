'use strict';
/**
 * The graph story graph-operations-first-slice #65's suites seed for test/helpers/graphFake.js: graph describe-concept
 * (ADR graph-operations-first-slice/0065). TA, OWNER and ADMIN are test/helpers/graphOpsSuite.js's; OTHER is
 * test/helpers/conceptGraph.js's.
 *
 * prepareDescribe(label) starts from test/helpers/enumerationGraph.js's prepareLinked, which says what it holds: the
 * firmware concepts and the concept of neo4j properties with its first set; beagle (its old-shape tree holds a stray
 * `retired` its schema lacks), cat (a field with no type), bird (two JSON schema nodes), mouse (a schema that isn't
 * wrapped); tea house, kiosk (no primary property), stall (no JSON schema node), hut (door under two parents) and the
 * rest, made by graph create-concept; bot, project, person, grok bot and graph context, the first three given fields by
 * graph set-schema; bot's project enumerated from project's superset and its team.lead from person's; bot's elements
 * grokOne to grokFive and peerBot (hi's, scored 0.2), and crew, an empty set under bot's superset; bare (no superset)
 * and twin (two). Through the real catalog it then marks bot's field flag with graph mark-field. Then, by hand:
 *
 *   bot's elements
 *     oddOne      the assistant's, its bot section holding project and `undeclared`, a field bot's schema lacks
 *     brokenJson  the assistant's, its json tag text that doesn't parse
 *     crewMate    the assistant's, in crew, so crew has one link
 *     loBot       lo's (scored 0.01), left out from the owner's point of view
 *   android     a concept (header and superset), its superset under bot's superset: android is in bot's class thread,
 *               and its element r2 is one of bot's elements
 *   agent       a concept whose superset is above bot's superset: bot's superset is under agent's
 *   otherBot    OTHER's concept header named bot, with a superset: "bot" names two concepts from everyone's point of
 *               view, one from the owner's (OTHER isn't scored)
 *   hiBeside    hi's letter in bot's superset with this instance's bot section kept beside it, holding besideField
 *   noJsonBot   the assistant's, in bot's superset, with no json tag; textBot, whose bot section is text
 *   agentNamed  an element of agent's named agent; shelf, a set no concept reaches, above bot's superset
 *   lamp's schema defines a field as null; tea house's schema node holds JSON that doesn't parse; cabin has a second
 *   primary property; person's schema gives its section a description its tree's root doesn't hold
 *
 * → prepareLinked's context, with el (its elements and these), c (its headers and android, agent and otherBot), sup
 * (its supersets and theirs), and marked, the node property bot's flag mark carries (bot_flag).
 */

const S = require('./graphOpsSuite');
const EG = require('./enumerationGraph');
const G = require('./graphFake');
const P = require('./propertyGraph');

const { TA, OTHER, PEERS, assert, show } = { ...EG, assert: S.assert, show: S.show };

async function prepareDescribe(label) {
  const ctx = await EG.prepareLinked(label);
  const { file } = ctx;

  // Through the real catalog: bot's flag marked.
  const marked = P.runOn(file, [{ id: 'mark', method: 'POST', url: '/api/tapestry/graph/mark-field', caller: 'owner', body: { concept: ctx.c.bot, field: 'flag' } }]);
  const m = marked.req('mark');
  assert(m.status === 200, `the setup's mark-field of bot's flag must succeed; got ${m.status} ${show(m.body).slice(0, 400)}`);

  // By hand.
  const s = S.readState(file);
  const b = EG.builder(s);
  const node = (key) => b.byKey(key);
  const bot = { oKey: ctx.made.bot.key, conceptUuid: ctx.made.bot.address };
  const botSup = node(ctx.sup.bot);
  const el = { ...ctx.el };
  el.oddOne = b.element({ holder: botSup, ...bot, name: 'Odd One', section: { project: 'Somewhere', undeclared: 'not in the schema' } }).node.props.tapestryKey;
  const broken = b.element({ holder: botSup, ...bot, name: 'Broken Json' }).node;
  b.tagsOf(broken).find((t) => t.props.type === 'json').props.value = '{"word": {"name": "Broken Json"';
  el.brokenJson = broken.props.tapestryKey;
  el.crewMate = b.element({ holder: node(ctx.set.crew), ...bot, name: 'Crew Mate' }).node.props.tapestryKey;
  el.loBot = b.element({ holder: botSup, ...bot, name: 'Lo Bot', author: PEERS.lo }).node.props.tapestryKey;
  // hi's letter, with this instance's bot section kept beside it: besideField is held only there.
  const beside = b.element({ holder: botSup, ...bot, name: 'Hi Beside', author: PEERS.hi }).node;
  beside.props.tapestryOwnSections = JSON.stringify({ [bot.oKey]: { name: 'Hi Beside', slug: 'hi-beside', besideField: 'kept beside' } });
  el.hiBeside = beside.props.tapestryKey;
  // The assistant's, with no json tag; and one whose bot section is text, not an object.
  const bare = b.add(['ListItem', 'TapestryNode'], { uuid: `39999:${TA}:no-json-bot`, kind: 39999, pubkey: TA, name: 'No Json Bot', tapestryValue: 'No Json Bot', created_at: 1763000000, tapestryKey: b.key() });
  b.link(botSup, 'HAS_ELEMENT', bare);
  el.noJsonBot = bare.props.tapestryKey;
  const text = b.element({ holder: botSup, ...bot, name: 'Text Bot' }).node;
  b.editJson(text, (j) => { j[bot.oKey] = 'just text'; });
  el.textBot = text.props.tapestryKey;

  const android = b.header('android', 'android', 'androids', 'android');
  const androidSup = b.superset('android-superset', 'androids');
  b.link(android, 'IS_THE_CONCEPT_FOR', androidSup);
  b.link(botSup, 'IS_A_SUPERSET_OF', androidSup);
  el.r2 = b.element({ holder: androidSup, oKey: 'android', conceptUuid: android.props.uuid, name: 'R2', section: { beeps: true } }).node.props.tapestryKey;

  const agent = b.header('agent', 'agent', 'agents', 'agent');
  const agentSup = b.superset('agent-superset', 'agents');
  b.link(agent, 'IS_THE_CONCEPT_FOR', agentSup);
  b.link(agentSup, 'IS_A_SUPERSET_OF', botSup);
  // An element of agent's named agent, as the concept is: a name narrowed to concepts still names agent alone.
  el.agentNamed = b.element({ holder: agentSup, oKey: 'agent', conceptUuid: agent.props.uuid, name: 'agent' }).node.props.tapestryKey;
  // shelf, a set no concept reaches, above bot's superset too.
  const shelf = b.add(['ListItem', 'Set', 'TapestryNode'], { uuid: `39999:${TA}:bot-shelf`, kind: 39999, pubkey: TA, name: 'bot shelf', tapestryValue: 'bot shelf', created_at: 1763000000, tapestryKey: b.key() });
  b.link(shelf, 'IS_A_SUPERSET_OF', botSup);

  const otherBot = b.lettered({ uuid: `39998:${OTHER}:bot`, kind: 39998, labels: ['ListHeader', 'ConceptHeader'], name: 'bot', author: OTHER, tags: [['d', 'bot'], ['names', 'bot', 'bots'], ['slug', 'bot']] });
  const otherBotSup = b.lettered({ uuid: `39999:${OTHER}:bot-superset`, labels: ['ListItem', 'Superset'], name: 'superset for the concept of bots', author: OTHER, tags: [['d', 'bot-superset']] });
  b.link(otherBot, 'IS_THE_CONCEPT_FOR', otherBotSup);

  // Broken by hand: lamp's schema defines a field as null; tea house's schema node holds JSON that doesn't parse; cabin
  // has two primary properties; person's schema says another description of its section than its tree's root does.
  const schemaOf = (key) => b.coreOf(node(key), 'IS_THE_JSON_SCHEMA_FOR');
  b.editJson(schemaOf(ctx.made.lamp.conceptHeader), (j) => { j.jsonSchema.properties[ctx.made.lamp.key].properties.weird = null; });
  b.tagsOf(schemaOf(ctx.c.teaHouse)).find((t) => t.props.type === 'json').props.value = '{"jsonSchema": ';
  const second = b.eventless({ uuid: `39999:${TA}:cabin-second-primary-property`, labels: ['ListItem', 'Property'], name: 'cabin', tags: [['d', 'cabin-second-primary-property'], ['name', 'cabin']] });
  b.link(second, 'IS_THE_PRIMARY_PROPERTY_FOR', node(ctx.made.cabin.conceptHeader));
  b.editJson(schemaOf(ctx.c.person), (j) => { j.jsonSchema.properties[ctx.made.person.key].description = 'a description only the schema holds'; });

  G.writeState(file, s);
  return {
    ...ctx,
    el,
    c: { ...ctx.c, android: android.props.tapestryKey, agent: agent.props.tapestryKey, otherBot: otherBot.props.tapestryKey },
    sup: { ...ctx.sup, android: androidSup.props.tapestryKey, agent: agentSup.props.tapestryKey, otherBot: otherBotSup.props.tapestryKey },
    marked: `${ctx.made.bot.key}_flag`,
    shelf: shelf.props.tapestryKey,
    TA,
  };
}

module.exports = { prepareDescribe };
