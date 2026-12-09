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

  const android = b.header('android', 'android', 'androids', 'android');
  const androidSup = b.superset('android-superset', 'androids');
  b.link(android, 'IS_THE_CONCEPT_FOR', androidSup);
  b.link(botSup, 'IS_A_SUPERSET_OF', androidSup);
  el.r2 = b.element({ holder: androidSup, oKey: 'android', conceptUuid: android.props.uuid, name: 'R2', section: { beeps: true } }).node.props.tapestryKey;

  const agent = b.header('agent', 'agent', 'agents', 'agent');
  const agentSup = b.superset('agent-superset', 'agents');
  b.link(agent, 'IS_THE_CONCEPT_FOR', agentSup);
  b.link(agentSup, 'IS_A_SUPERSET_OF', botSup);

  const otherBot = b.lettered({ uuid: `39998:${OTHER}:bot`, kind: 39998, labels: ['ListHeader', 'ConceptHeader'], name: 'bot', author: OTHER, tags: [['d', 'bot'], ['names', 'bot', 'bots'], ['slug', 'bot']] });
  const otherBotSup = b.lettered({ uuid: `39999:${OTHER}:bot-superset`, labels: ['ListItem', 'Superset'], name: 'superset for the concept of bots', author: OTHER, tags: [['d', 'bot-superset']] });
  b.link(otherBot, 'IS_THE_CONCEPT_FOR', otherBotSup);

  G.writeState(file, s);
  return {
    ...ctx,
    el,
    c: { ...ctx.c, android: android.props.tapestryKey, agent: agent.props.tapestryKey, otherBot: otherBot.props.tapestryKey },
    sup: { ...ctx.sup, android: androidSup.props.tapestryKey, agent: agentSup.props.tapestryKey, otherBot: otherBotSup.props.tapestryKey },
    marked: `${ctx.made.bot.key}_flag`,
    TA,
  };
}

module.exports = { prepareDescribe };
