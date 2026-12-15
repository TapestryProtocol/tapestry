/**
 * Every string the Explorer shows in stories tapestry-explorer-read/1 to /7 and tapestry-explorer-nodes/1, keyed by its id in
 * product-team/guides/tapestry-explorer-design-words.md (ADR tapestry-explorer-read/0001 Decision 8, ADR
 * tapestry-explorer-read/0002 Decision 7, ADR tapestry-explorer-read/0003 Decision 10, ADR tapestry-explorer-read/0004
 * Decision 9, ADR tapestry-explorer-read/0005 Decision 8, ADR tapestry-explorer-read/0006 Decision 8, ADR
 * tapestry-explorer-read/0007 Decision 7, ADR tapestry-explorer-nodes/0001 Implementation notes). A row with several
 * strings is a list, in the words file's
 * order. One string has no row of its own: X119one, the form of X119 for one field, which the words file lacks (ADR
 * tapestry-explorer-read/0004 Decision 10, case 5). WORDS.X33 holds X33's first string alone, "Try again", as story 1
 * set it, so its second string, "Show details", stands beside WORDS as SHOW_DETAILS (story 5, under RS8).
 *
 * Each value keeps the words file's string exactly, its {slots} and its **bold** marks included. `fill` puts the
 * values in. `parts` puts them in and gives the bold marks as parts, for a page that shows a name in bold. `within`
 * puts one template inside another's slot, for a fill that holds bold and a slot of its own.
 * test/tapestry-explorer-lib.test.js and test/tapestry-explorer-table-lib.test.js compare this module with the words
 * file, so a string cannot drift from it.
 *
 * Pure CJS, zero requires. Imported by the browser through the `@tapestry/explorerWords` alias in ui/vite.config.js.
 */

'use strict';

const WORDS = {
  K1: { kind: 'Graph · everything this instance holds', title: 'Whole graph' },
  CP1: 'A concept is a category of words. Its elements are the words that belong to it.',
  X1: 'Explorer',
  X2: 'Your instance',
  // The trail and "Copy link" (ADR tapestry-explorer-connections/0001 Decision 7).
  X8: 'Whole graph',
  X12: 'Where you are',
  X13: 'Copy link',
  X14: 'Copied',
  X15: 'Could not copy. Select the text and copy it yourself.',
  X17: '… {n} more',
  X18: '… earlier steps not kept',
  X3: 'You are an admin here',
  X5: 'Account menu',
  X6: 'The Explorer shows everything this graph holds, whichever you choose.',
  X21: 'Checking who is signed in…',
  X212: 'The Explorer could not check who is signed in.',
  X22: 'Only the owner or an admin can open the Explorer on {host}.',
  X24: 'You are signed in as {account name}.',
  X25: "Sign in as the owner or an admin, or ask the instance's owner to add you as an admin. This address opens the same page afterwards.",
  X26: 'Sign in as the owner or an admin to open the Explorer on {host}.',
  X27: 'This address opens the same page after you sign in.',
  X28: 'Sign in',
  X29: 'You are signed out. Sign in again and you will come back to this page.',
  X33: 'Try again',
  X40: ['Not counted', 'Not read'],
  X43: 'The Explorer could not read {name}.',
  X70: ['Show all', 'Show less'],
  X71: ['Previous', 'Next'],
  X72: '{a} to {b} of {n}',
  X73: '{m} of {n} {things}',
  X74: '{a} to {b} of {m} that match, of {n}',
  X75: 'Row {n} of {n}',
  X76: 'Go to page',
  X77: 'Reading rows {a} to {b}…',
  X78: ['Sort', 'A to Z', 'Z to A', 'Low to high', 'High to low'],
  X79: ["Filter these concepts by name", "Filter these nodes by name", "Filter these elements by name", "Filter these sets by name", "Filter these properties by field name", "Filter these relationships by the name at either end"],
  X80: 'No {thing} here has “{text}” in its name.',
  X84: 'no name of its own',
  X85: ["Reading the concepts of this graph…", "Reading the nodes of this graph…", "Reading the elements of the concept **{concept}**…", "Reading {name}…"],
  X86: ['Name', 'Sets', 'Properties', 'Elements', 'Sits under'],
  X87: ['All {n}', 'The concept **word** and what sits under it {n}', 'Outside the concept **word** {n}', 'No superset in this graph {n}'],
  X88: 'This is the concept **word**',
  X89: 'Under **{concept}**, then **{concept}**',
  X90: 'Under **{concept}**. Outside the concept **word**',
  X91: 'Under no other concept. Outside the concept **word**',
  X92: 'No superset in this graph',
  L20: ["{n} concepts", "1 concept", "{n} nodes", "1 node", "{n} relationships", "1 relationship", "{n} fields", "1 field"],
  AN2: ['Show the description of {name}', 'Hide the description of {name}'],
  AN3: ['Sort by {column}', 'Sort by {column}, {state}'],
  B34: 'Clear the filter',
  // Story tapestry-explorer-read/3 (ADR tapestry-explorer-read/0003 Decision 10): the concept page.
  K3: { kind: "Concept · a category of words", sentence: "Its elements are the words that belong to it. Its sets are named groups of those elements. Its properties are the fields those elements have." },
  L4: "Tabs of {name}",
  W6: ["1 set", "1 property", "1 element"],
  X49: "No node in this graph has this tapestryKey.",
  X50: "The key {tapestryKey} names nothing here. A tapestryKey names a node on one instance only.",
  X51: ["Check the key, or search by name.", "Search the whole graph", "Go to Concepts"],
  X82: "and {n} more",
  X93: ["Names", "{singular} (singular) · {plural} (plural)", "Description"],
  X94: ["{n} sets", "{n} properties", "{n} elements"],
  X95: "Under which concepts",
  X96: "The concept **{A}** sits under the concept **{B}**: {superset of A} sits inside {set of B}.",
  X97: "The concept **{concept}** is outside the concept **word**. The JSON Schema of the concept **word** does not check its elements. The Explorer cannot change this.",
  X98: ["Tapestries that list this concept", "No tapestry lists this concept."],
  X100: "This concept header has no superset in this graph, so it has no sets, properties or elements here.",
  X102: ["Name", "Directly in these sets", "Checked against the JSON Schema of **{concept}**"],
  X107: "No elements yet.",
  X108: "The elements of the concept **{concept}** will show here. You add elements on the Dashboard, outside the Explorer, or an agent adds them.",
  X121: ["Name", "Sits inside", "Elements directly in it"],
  X148: "No set",
  X177: ["Overview", "Elements", "Sets", "Properties", "Core nodes", "Relationships", "Pictures"],
  X183: ["concept header", "superset", "JSON Schema", "property", "set", "JSON Schema · validation node"],
  CP4: "Named groups of the elements of the concept **{concept}**. The superset holds them all.",
  L16: {
    title: 'No concepts yet.',
    body: 'The concepts of {graph} will show here. You add concepts on the Dashboard, outside the Explorer, or an agent adds them.',
  },
  // Story tapestry-explorer-read/4 (ADR tapestry-explorer-read/0004 Decision 9): the Properties, Core nodes and
  // Relationships tabs.
  CP5: "The fields an element of the concept **{concept}** can have, each as a property node.",
  CP6: "The eight nodes that define the concept itself.",
  CP7: "The relationships that the graphs of the concept **{concept}** list, and those along its class thread.",
  X81: "No relationship here has “{text}” in the name at either end.",
  X112: ["From", "Relationship type", "To", "Listed by"],
  X113: ["the concept graph", "the core nodes graph", "the property tree graph", "the class thread"],
  X114: "The Elements tab lists the HAS_ELEMENT relationships, one for each element in a set.",
  X115: "No relationship of the chosen types.",
  X116: ["Field name", "JSON type", "Required", "Parent property", "Takes its values from"],
  X117: ["text (string)", "number (number)", "whole number (integer)", "yes or no (boolean)", "list (array)", "group (object)", "null (null)"],
  X118: ["Yes", "No", "No concept"],
  X119: "The JSON Schema of the concept **{concept}** also names {n} fields that have no property node: {names}.",
  X119one: "The JSON Schema of the concept **{concept}** also names 1 field that has no property node: {names}.",
  X120: "The concept **{concept}** has one property node, its primary property. No property sits under it.",
  X122: ["Role", "Name", "Labels"],
  X123: "JSON Schema · Not set",
  // Story tapestry-explorer-read/5 (ADR tapestry-explorer-read/0005 Decision 8): one word's page, its marks, reasons
  // and lines. W3 holds the three marks' words, which the page shows inside each mark.
  K5: "Word · an element of **{concept}**",
  K6: "Word · an element of {n} concepts",
  T2: "A node whose data is expected to be JSON.",
  X36: "The Explorer could not work out the marks.",
  X39: "No mark",
  X83: "Not set",
  X99: "Open the concept header as a word",
  X131: "seen from here",
  X133: "Nothing checks this word.",
  X134: "Concepts {name} is an element of",
  X135: "An element of the concept **{concept}**. Directly in: {sets}.",
  X136: "Word types, from this word's own JSON",
  L19: "An element of the concept **{concept}**.",
  RS1: "It holds everything this JSON Schema requires, in the form the JSON Schema asks.",
  RS2: "The field {path} is missing.",
  RS3: "The section {name} is missing.",
  RS4: "The Tapestry LMDB holds no Tapestry JSON for this word. Building a word writes its Tapestry JSON, and no build has run on this word.",
  RS5: "The Tapestry LMDB holds no Tapestry JSON for this word now. A build ran on this word on {date}.",
  RS8: "The JSON Schema reports a finding that the Explorer has no sentence for.",
  RS10: "The Explorer cannot read its JSON.",
  RS11: "The Explorer cannot use this JSON Schema.",
  RL1: "The Explorer only reads. An instance's owner builds words from the Dashboard.",
  RL2: "An older JSON Schema of the concept **word** on this instance gives every word this reason. Nothing on this word needs changing. Reinstalling firmware fixes it.",
  RL4: "The Explorer could not check this word. Advanced shows its JSON as stored.",
  RL5: "The fault is in the JSON Schema. The Explorer can check no word against it.",
  RL6: "The Explorer only reads. It changes no word.",
  W3: ["Passes", "Fails", "Could not be checked"],
  X104: ["Checking…", "Checked {m} of {n}"],
  X130: ["Validation nodes", "What the Explorer checks this word against."],
  X137: ["Its word types also name {names}. The graph joins this word to none of them.", "Its word types also name {name}. The graph does not join this word to it."],
  RS6: ["{path} must be {value}. It holds {what it holds}.", "{path} must be the one value {value}. It holds a list: {items}."],
  RS7: ["Its word types do not say it is a {kind}.", "The JSON Schema of the concept **{concept}** asks for “{constant}” among this word's word types. They hold {what they hold}."],
  // Story tapestry-explorer-read/6 (ADR tapestry-explorer-read/0006 Decision 8): a word's tier line and its fields card.
  // The first version shows TL1 to TL7 and no Tier 3, so TL8 and TL9 are not here; TL5 is retired (PRD D53).
  TL1: "Tier 2, schema-driven · the fields that the JSON Schema of the concept **{concept}** names",
  TL2: "Tier 1, generic · name and description, because this word fails the JSON Schema of the concept **{concept}**",
  TL3: "Tier 1, generic · name and description, because the Explorer could not check this word",
  TL4: "Tier 1, generic · name and description, because the concept **{concept}** has no JSON Schema",
  TL6: "Working out which view to show…",
  TL7: "Tier 1, generic · the check did not run",
  L1: "Fields",
  X127: ["Name", "Description"],
  X128: "Everything else this word holds is in Advanced.",
  X129: "This word's JSON holds no section named {concept key}, so no field of the concept **{concept}** shows here.",
  X247: "The Explorer finds no field that the JSON Schema of the concept **{concept}** names.",
  // Story tapestry-explorer-read/7 (ADR tapestry-explorer-read/0007 Decision 7): the marks of a concept's Elements
  // table. X36, X39, X70, X102 and X104 stand above.
  CP3: "The words that belong to the concept **{concept}**, each with the result of its check.",
  X37: "The rows are complete. Only the marks are missing.",
  X38: "The checks did not finish. {m} of {n} elements have no mark.",
  X103: ["All {n}", "Passes {n}", "Fails {n}", "Could not be checked {n}"],
  X105: "You can use this when the Explorer has checked every element.",
  X106: ["and 1 more reason", "and {n} more reasons"],
  X110: "The concept **{concept}** has no JSON Schema, so nothing checks its elements from here.",
  X111: "Checking {n} words…",
  X243: ["Fails first", "Passes first"],
  // Story tapestry-explorer-nodes/1 (ADR tapestry-explorer-nodes/0001 Implementation notes): the Nodes table. W7 holds
  // the five worked-out names, which graph list-nodes fills in its statement (Decision 3). B27 holds the twelve plain
  // meanings of the stored labels, in the order of the words file's section 6.1.
  X168: ["Name", "Kind", "Labels", "Concepts"],
  X169: ["word", "tag node", "change entry", "person node", "placeholder", "outside every concept"],
  X170: "{label} · {meaning} · {count}",
  X171: "{a} to {b} of {n} · nodes with {label} or {label}",
  X172: ["Concepts", "Nodes", "Picture"],
  // ADR tapestry-explorer-nodes/0001 Amendment 3 (PRD D60): a graph too large to list at once. X244 stands in the
  // table's place with no label pressed, X245 with labels pressed; X246 under the label buttons on such a graph.
  X244: ["Too many nodes to list at once.", "This graph holds {n} nodes. The table lists up to {bound} at a time, so press a label that holds no more than that."],
  X245: ["Too many nodes to list at once.", "The labels pressed hold up to {n} nodes. The table lists up to {bound} at a time, so press fewer labels, or labels that hold fewer nodes."],
  X246: "On a graph this large, each count is every node that carries the label, so a count can include nodes the table does not list.",
  // The strip over a table that keeps its rows after a failed read (B34): the Nodes table is the first that reads by page.
  X35: "The Explorer could not read the next rows. The rows below are the last ones it read.",
  CP2: "Every node this graph holds. Most are tag nodes, and each tag node holds one piece of another node's record.",
  L17: ["No nodes yet.", "The nodes of {graph} will show here. You add nodes on the Dashboard, outside the Explorer, or an agent adds them."],
  W7: ["json tag node of {name}", "{type} tag node of {name}", "{operation} · {date}", "person {8 characters}…", "placeholder for {name}"],
  B27: ["every node", "tag nodes", "change entries", "items and elements", "person nodes", "nodes made from a signed record", "property nodes", "sets", "headers", "supersets", "this instance's concept headers", "JSON Schema nodes"],
  // Story tapestry-explorer-search-tapestries/3 (ADR tapestry-explorer-search-tapestries/0001 Decision 5): the picture of a graph.
  RT3: '{set B} sits inside {set A}.',
  RT4: '{node} is directly in {set}.',
  RT5: '{superset} is the superset of the concept **{concept}**.',
  L8: 'Picture of {name}',
  L9: 'Relationship types',
  L10: '{a} and {b} are joined through a property or a set.',
  L11: 'All {n} concepts of {name}, drawn small',
  L24: '{words}, {concept}',
  X45: ['The Explorer could not draw this picture. {table} holds the same content.', 'Open {table}'],
  X180: ['Zoom in', 'Zoom out', 'Fit all', 'Reading size'],
  X181: 'Drag to move. Scroll or use the buttons to zoom. Select a node or a line to read about it. Tab moves between nodes.',
  X182: 'Solid line: a relationship the graph holds. Dashed line: two concepts joined through a property or a set.',
  X184: ['Takes values from itself · {n} properties', 'Takes values from itself · 1 property'],
  X185: 'Select a concept to see its lines to other concepts.',
  X186: ['IS_THE_CONCEPT_FOR', 'IS_A_SUPERSET_OF', 'HAS_ELEMENT'],
  X188: '{table} holds the same content as a table.',
  X189: 'Drawing the picture of {name}…',
  // Story tapestry-explorer-connections #5 (ADR tapestry-explorer-connections/0002 Decision 5): a word's Relationships tab.
  CP8: 'The relationships that start or end at this word.',
  X126: ['Overview', 'Relationships', 'Advanced'],
  X138: ['From this word', 'To this word', 'Relationship type', 'The other node', 'Its kind'],
  X139: ['This word has {n} tag nodes. Advanced lists them.', 'This word has 1 tag node. Advanced lists it.'],
  X140: 'Advanced also shows its author on record.',
  X141: 'Apart from its tag nodes, no relationship starts or ends at this word.',
  L21: ['No relationship starts at this word.', 'No relationship ends at this word.'],
  // Story tapestry-explorer-connections #7 (ADR tapestry-explorer-connections/0003 Decision 5): a relationship's page.
  K19: { kind: 'Word · record of a relationship', sentence: 'A word that names a relationship type and the two nodes the relationship joins.' },
  K20: { kind: 'Relationship · a typed link from one node to another' },
  RS9: 'This word holds no JSON document.',
  RL3: 'This is not a fault in the word. The Explorer had nothing it could check.',
  RT1: '{property} is set to take its values from the concept **{concept}**.',
  RT2: 'An ENUMERATES relationship runs from the superset of the concept **{B}** to the JSON Schema of the concept **{A}**.',
  RT6: '{node} is the JSON Schema of the concept **{concept}**.',
  RT7: '{node} is the primary property of the concept **{concept}**.',
  RT8: '{node} is the set of properties of the concept **{concept}**.',
  RT9: '{node} is the property tree graph of the concept **{concept}**.',
  RT10: '{node} is the concept graph of the concept **{concept}**.',
  RT11: '{node} is the core nodes graph of the concept **{concept}**.',
  RT12: '{property} sits under {parent} in the property tree.',
  X159: ['Relationship', 'Relationship type', 'From', 'To'],
  X160: 'Values of its own',
  X161: 'The word that records it',
  // Story tapestry-explorer-connections #4 (ADR tapestry-explorer-connections/0004 Decision 3): links by key in a word.
  AN9: '{words}: {name}',
  X41: 'name not read',
  X142: 'Plain text. It links to no element of the concept **{concept}**.',
  X143: 'This node is not an element of the concept **{concept}**.',
  X144: 'Names a node this graph does not hold.',
  X145: '{8 characters}… reading the name…',
  // Story tapestry-explorer-nodes #2 (ADR tapestry-explorer-nodes/0002 Decision 4): a node that is not a word.
  K21: 'Node · a tag node, which is not a word',
  K22: 'Node · a change entry, which is not a word',
  K23: 'Node · a person node, which is not a word',
  K24: 'Node · a placeholder, which is not a word',
  NW1: 'This node is not a word. It is one tag of {name}: a type and a value. Nothing checks it.',
  NW2: 'Its value is the JSON of {name}, kept as text.',
  NW3: 'This node is not a word. It records one change made through a graph operation. Nothing checks it.',
  NW4: 'This node is not a word. It stands for one public key. Nothing checks it.',
  NW5: 'This node is not a word. It stands for a node this graph does not hold. Nothing checks it.',
  NW6: "This instance's concept header {name} points at a concept header that this graph does not hold.",
  NW7: "The Explorer does not show people's names yet.",
  X162: ['Type', 'Value', 'Belongs to'],
  X163: ['When', 'Who', 'Operation', 'Nodes it touched', 'What changed'],
  X164: ["the instance's owner", 'an admin', 'a caller on this machine'],
  X165: 'no longer in this graph',
  X166: 'Public key',
  X167: ['Stands for', 'Why it is here'],
  // Story tapestry-explorer-connections #3 (ADR tapestry-explorer-connections/0006): "Seen from".
  W2: 'Seen from',
  X124: 'Seen from: {concept}',
  X125: 'Seen from the concept **{concept}**. The graph joins this word to no other concept.',
  // Story tapestry-explorer-nodes #3 (ADR tapestry-explorer-nodes/0003): nodes outside every concept.
  K4: 'Concept · a concept header with no superset in this graph',
  K27: 'Node · a node outside every concept, which is not a word',
  NW8: 'This node is not a word. No concept reaches it, so nothing says what its data should be, and nothing checks it.',
  X101: 'This graph holds 1 of its 8 core nodes.',
  X178: ['Overview', 'Relationships'],
  X179: ['Main', 'Property tree', 'Set tree'],
  X242: 'Open the concept header as a node',
  // Story tapestry-explorer-nodes #4 (ADR tapestry-explorer-nodes/0004 Decision 7): Advanced, "Neo4j properties".
  X196: "Advanced. This is the node as the graph stores it. The Explorer only reads.",
  X197: "Back to {name}",
  X198: ["Neo4j properties", "Stored JSON"],
  X199: ["tapestryKey", "Copy key", "Address of this node", "Labels", "Author on record", "Tag nodes · {n}"],
  X200: "Only the owner and the admins of this instance can open this link.",
  X201: ["this instance's assistant", "the instance's owner", "another author", "No author recorded"],
  X202: "A node that a graph operation makes carries this instance's assistant as its author, whoever made it. A change entry says who made a change.",
  X203: ["Property", "Value"],
  L23: "Neo4j id",
  X204: "Neo4j's own id. It can change. Use the tapestryKey.",
  L25: "{name} · {value}",
  // Story tapestry-explorer-connections #6 (ADR tapestry-explorer-connections/0007): concept parts & tapestry as word.
  T5: "A named group of a concept's elements. A set can sit inside another set.",
  T6: 'The set that holds every element of a concept.',
  T7: "A node that stands for one field of a concept's elements.",
  T8: "The root of a concept's properties.",
  T9: "The node a concept starts from. It carries the concept's names and its description.",
  T11: 'The rules a concept sets for its elements: which fields each must have, and in what form.',
  T31: 'A group of concepts woven together.',
  K8: 'Word · concept header of **{concept}** · the node the concept starts from',
  K9: 'Word · superset of **{concept}** · the set that holds every element of the concept',
  K10: 'Word · set of **{concept}** · a named group of its elements',
  K11: 'Word · JSON Schema of **{concept}** · the rules its elements must meet',
  K12: 'Word · primary property of **{concept}** · the root of its properties',
  K13: 'Word · property of **{concept}** · a field its elements can have',
  K14: { kind: 'Word · set of properties of **{concept}**', sentence: 'A node named for the properties of a concept.' },
  K15: { kind: 'Word · property tree graph of **{concept}**', sentence: "The graph of a concept's properties." },
  K16: { kind: 'Word · concept graph of **{concept}**', sentence: "The graph of a concept's class thread." },
  K17: { kind: 'Word · core nodes graph of **{concept}**', sentence: "The graph of a concept's eight core nodes and what joins them." },
  K18: 'Word · a tapestry',
  RT13: 'In the section {concept key}, it requires {n} fields: {names}. It names {m} more: {names}.',
  X109: 'No element is directly in this set yet.',
  X146: 'Part of the concept **{concept}**',
  X147: ['Sits inside', 'Sets inside it', 'Elements directly in it'],
  X149: '{n} more elements sit in the sets inside it.',
  X150: ['Field name', 'JSON type', 'Required', 'Title', 'Description', 'Parent property', 'Takes its values from'],
  X151: 'Open its elements',
  X152: 'No ENUMERATES relationship ends at this property, so it takes any value of its type.',
  X153: ['JSON Schema of', 'Words it checks · {n}', 'Fields it names'],
  X154: ['Field name', 'JSON type', 'Required', 'Has a property node'],
  X155: ['Fixed list in this JSON Schema · {n} values', 'Elements of the concept **{B}** · {m}'],
  X156: 'It lists {n} nodes and {m} relationships.',
  X157: 'Read this tapestry as the graph in view',
  X158: 'Open the concept **{concept}**',
  // Story tapestry-explorer-finish #1 (ADR tapestry-explorer-finish/0001): the list panel and the preview panel.
  X16: ['Show list', 'Hide list'],
  X20: 'You are here',
  X69: 'Preview',
  X187: ["The tapestry's own list names this relationship.", "The tapestry's own list does not name this relationship."],
  X191: '{concept} · {table} · {choice}',
  X192: ['Previous 25', 'Next 25'],
  X193: 'No row matches “{text}”.',
  X194: ['Open', 'Close'],
  X195: ['Reading {name}…', 'Reading the rows of {table}…'],
  AN1: 'Preview {name}',
  AN4: 'Open {name}',
  AN5: 'Close the preview',
  AN6: 'Close the list',
  L13: 'List of the {table} of {concept}',
  // Story tapestry-explorer-search-tapestries #1 (ADR tapestry-explorer-search-tapestries/0003): search and the results page.
  B13: 'Search “{words}”',
  K25: 'Search · {graph}',
  L6: 'Search results for “{words}”',
  W5: ['the whole graph', 'the tapestry {tapestry}'],
  X10: 'Search the whole graph',
  X42: 'The Explorer could not run the search. The graph did not answer.',
  X52: 'Results for “{words}”',
  X53: '{n} results in {graph}',
  X54: 'Found in: {places}',
  X55: 'Open the node with this tapestryKey',
  X56: 'Type two or more characters.',
  X57: 'Searching {graph}…',
  X58: 'Nothing in {graph} matches “{term}”. Search looks in names, descriptions and field values.',
  X59: 'Search the whole graph',
  X213: 'Open the results page',
  // Story tapestry-explorer-search-tapestries #2 (ADR tapestry-explorer-search-tapestries/0004): the graph picker.
  L12: 'Kinds of graph',
  L14: 'Choose a graph',
  X9: 'Tapestry: {tapestry}',
  X11: 'Search the tapestry {tapestry}',
  X44: 'The Explorer could not read the list of graphs. The graph in view stays as it was.',
  X60: ['Whole graph', 'Tapestry', 'Brain', "One concept's own graph", 'Other'],
  X61: 'No brains yet.',
  X62: 'You cannot choose these yet.',
  X63: "A concept's page shows its own graphs under Core nodes and Pictures.",
  X64: 'No other graphs in this instance.',
  X65: 'This graph holds no tapestry yet.',
  X66: 'In view',
  // Story tapestry-explorer-search-tapestries #4 (ADR tapestry-explorer-search-tapestries/0005): a tapestry as the graph in view.
  K2: 'Graph · a tapestry, a group of concepts woven together',
  CP9: 'What this tapestry holds, and what brings each node in.',
  L22: '{label} · {meaning}',
  X173: ['In by', "the tapestry's list", "a concept's graph", 'a class thread'],
  X174: "A tapestry holds the nodes its own list names, the nodes each concept's graphs list, and each concept's class thread to any depth.",
  X175: 'Not in this graph · {slug}',
  X176: '{n} listed, {m} in this graph',
  X190: 'Nothing to draw. This tapestry lists no concept.',
  // Story tapestry-explorer-search-tapestries #5 (ADR tapestry-explorer-search-tapestries/0006): the edge of a tapestry.
  X67: '{name} is not in {tapestry}. You are reading the whole graph now. Back to {tapestry}.',
  X68: 'outside {tapestry}',
  X241: 'outside {tapestry}',
  // Story tapestry-explorer-nodes #5 (ADR tapestry-explorer-nodes/0005): Advanced, "Stored JSON".
  RA1: "The Explorer checks each place on its own. The word's page shows one mark for the word.",
  RA2: ['Holds · JSON', 'Holds · text that is not JSON', 'Holds · nothing'],
  RA3: "Today it holds this node's name.",
  RA4: 'graphContext is missing.',
  RA5: 'Could not be checked. This place holds text that is not JSON.',
  RA6: 'Could not be checked. This place holds nothing.',
  RA7: 'In Neo4j: a tag node of type json, joined to this node.',
  RA8: "In Neo4j: this node's tapestryValue property, as stringified JSON.",
  RA9: "In the Tapestry LMDB, under this node's tapestryKey.",
  RA10: 'Built {date}.',
  RA11: 'Built {date}. The Tapestry LMDB holds no Tapestry JSON for this node now.',
  RA12: 'Never built.',
  RA13: ['Compared · strictly equal', 'Compared · different, 1 difference', 'Compared · different, {n} differences'],
  RA14: ['Compared · nothing to compare', 'Only one place holds JSON.', 'No place holds JSON.'],
  RA15: ['The Tapestry JSON holds what building adds, such as graphContext. The json tag node does not.', 'The Tapestry JSON holds what building adds, such as graphContext. The {place} does not.'],
  AN8: ['View the {place} of {name}', 'Hide the {place} of {name}'],
  L7: 'The {place} of {name}',
  L15: 'Reading the {place}…',
  X46: 'The Tapestry LMDB did not answer, so the Explorer cannot say what this place holds.',
  X47: 'Neo4j did not answer, so the Explorer cannot say what this place holds.',
  X205: ['json tag node', 'tapestryValue', 'Tapestry JSON', 'Compared'],
  X206: ['json tag node 1 of 2', 'json tag node 2 of 2'],
  X207: ['View', 'Hide'],
  X208: ['json tag node and tapestryValue', 'json tag node and Tapestry JSON', 'tapestryValue and Tapestry JSON', 'json tag node 1 and json tag node 2'],
  X209: ['Where', '{place} holds', '{place} holds', 'Show all {n}'],
  X210: ['Comparing…', 'Waiting for {place}'],
  X211: 'Holds · not read',
  // Story tapestry-explorer-finish #3 (ADR tapestry-explorer-finish/0002): P15 graph failure page and three-state words.
  X30: 'The Explorer could not read the graph.',
  X31: 'Neo4j did not answer.',
  X32: "Try again. If it keeps failing, the instance's owner can check Neo4j from the Dashboard.",
  X34: 'The graph took too long to answer. Try again.',
  X48: 'The Explorer did not compare the places, because it could not read one of them.',
  AN10: 'Show details of this failure',
  // Story tapestry-explorer-change #4 (ADR tapestry-explorer-change/0004 Decision 10): the shared change pieces, each
  // as the words file holds it (section 4.9). CH44one is the words gap the ADR names (Decision 7): CH44's form for a new
  // element, said of one field, approved at the design gate.
  CH1: "New element",
  CH15: ["New element of {concept}", "Editing {name}'s fields", "New concept"],
  CH16: "· required",
  CH17: ["Its slug will be {slug}, made from the name.", "· made from the name"],
  CH26: ["Make {name}", "Make a new {name}", "Save {name}", "Make {concept}"],
  CH27: "Cancel",
  CH28: "Written like 2021-04-02.",
  CH30: "Filter the choices",
  CH31: "The elements of the concept **{concept}**.",
  CH32: ["Saving {name}…", "Making {name}…"],
  CH34: "See the change",
  CH35: "**Saved.** {name} was made.",
  CH36: "Open {name}",
  CH37: "Nothing changed. {name} already has these field values.",
  CH43: "Not saved",
  CH44: ["{n} fields do not fit the JSON Schema of the concept **{concept}**. Under each of those fields is what the JSON Schema requires. Change the {n} fields and save again, or save {name} now anyway and fix the {n} fields later.", "{n} fields do not fit the JSON Schema of the concept **{concept}**. Under each of those fields is what the JSON Schema requires. Change the {n} fields and make {name} again."],
  CH45: "**Needs a change:** {what the JSON Schema requires}",
  CH47: ["The owner protects the concept **{concept}**, so an admin's change to it waits for the owner. Ask the owner to make it, or to make a ruling that opens it."],
  CH52: ["The Explorer could not reach the graph. Nothing changed."],
  CH53: ["Show the technical details", "Hide the technical details"],
  CH54: "The graph refused this change. Nothing changed. An admin of this graph can see why in its change log.",
  CH63: "The elements of the concept **{concept}** will show here. Press “New element” to make the first one.",
  CH64: ["Close", "Close the notice that {name} was saved"],
  CH44one: "1 field does not fit the JSON Schema of the concept **{concept}**. Under that field is what the JSON Schema requires. Change the field and make {name} again.",
  // Story tapestry-explorer-change #5 (ADR tapestry-explorer-change/0005 Decision 3): the box under Name. CH38 is
  // [many, one], its fill words ("words", "nodes") left out; CH41 is [title, line, control, chosen]. CH39line, a row's
  // line, has no id in the words file: it is quoted from the NameTaken drawing.
  CH38: ["This graph already has {n} {words} named {name}. Use an existing {name}, or make a new {name}.", "This graph already has a {word} named {name}. Use that {name}, or make a new {name}."],
  CH39: "Open this {name}",
  CH40: "Add this {name} to {concept}",
  CH41: ["A new {name}", "Word · a new element of **{concept}** · made by you", "Make a new {name}", "Making a new {name}"],
  CH42: "You already made {name} in the concept **{concept}**. Making {name} again changes nothing.",
  CH72: "**Saved.** {name} is now an element of **{concept}**.",
  CH73: ["{n} fields do not fit the JSON Schema of the concept **{concept}**. Under each of those fields is what the JSON Schema requires. Change the {n} fields and add {name} to **{concept}** again.", "1 field does not fit the JSON Schema of the concept **{concept}**. Under that field is what the JSON Schema requires. Change the field and add {name} to **{concept}** again."],
  CH39line: '{kind} · made by {who} · {key}',
  // Story tapestry-explorer-change #6 (ADR tapestry-explorer-change/0006 Decision 8): the offer under a required
  // Description, as the words file holds it (section 4.9). CH18 is its 2026-12-15 wording; CH20 is retired.
  CH18: "The JSON Schema of the concept **{concept}** requires that each element have a description.",
  CH19: "Make the description optional for {concept}",
  CH65: "Making the description optional for {concept}…",
  CH66: "**Saved.** The JSON Schema of the concept **{concept}** no longer requires a description. Each element of **{concept}** may leave its description empty.",
  CH67: "Close the notice about the JSON Schema of {concept}",
  CH68: "Nothing changed. The JSON Schema of the concept **{concept}** already lets each element leave its description empty.",
  CH69: "The JSON Schema of the concept **{concept}** still requires a description",
  CH70: "{author} made the concept **{concept}**, so the Explorer cannot change what the JSON Schema of the concept **{concept}** requires.",
  CH71: "The concept **{concept}** comes with the firmware, so only reinstalling firmware changes what the JSON Schema of the concept **{concept}** requires.",
  // Story tapestry-explorer-change #7 (ADR tapestry-explorer-change/0007 Decision 7): deleting a word, as the words file
  // holds it (section 4.9). CH50 is [title, sentence]; CH137 is [one node, more]; CH142, the confirm card's tags row, is
  // [one, many], without the tags' names, which the dry run does not give.
  CH14: "Delete {name}…",
  CH50: ["{name} is not deleted", "Each item below blocks deleting {name}, and says how to clear that block."],
  CH55: "Delete {name}?",
  CH56: "Deleting {name} also deletes:",
  CH57: "and {n} more",
  CH58: "Nothing else is deleted.",
  CH59: "Delete {name}",
  CH60: "Keep {name}",
  CH137: ["{first} is an element of a concept through {name}. Move it out of {name} first, or delete it.", "{count} are elements of a concept through {name}, among them {first}. Move them out of {name} first, or delete them."],
  CH138: "**Saved.** {name} was deleted.",
  CH139: "Its letter stays where it was sent, so importing that letter again would make {name} again.",
  CH140: "Nothing changed. {name} was already deleted.",
  CH142: ["1 tag", "{n} tags"],
  // Story tapestry-explorer-change #15 (ADR tapestry-explorer-change/0015 Decision 11): making a concept, as the words
  // file holds it (section 4.9). CH147 is [many, one]; CH148 is [kind, the firmware's who]; CH150 is [title, line,
  // control, chosen]; CH151 is [own, firmware]; CH152 is [own, firmware, one not saved, both not saved]; CH154 is [empty,
  // no slug, too long, a character that does not show, unknown]; CH156 is [title, holder, no holder].
  CH2: "New concept",
  CH144: "Plural",
  CH145: "Left empty, the plural will be **{plural}**.",
  CH146: "Left empty, the description will be “{Name} is a concept.”",
  CH147: ["This graph already has {n} concepts named {name}, in the singular or the plural. Open an existing concept, or make a new concept {name}.", "This graph already has a concept named {name}, in the singular or the plural. Open that concept, or make a new concept {name}."],
  CH148: ["Concept · {plural} (plural)", "the firmware"],
  CH149: "Open the concept {name}",
  CH150: ["A new concept {name}", "Concept · under **word** · made by you", "Make a new concept {name}", "Making a new concept {name}"],
  CH151: ["You already made the concept **{concept}**. Making the concept **{concept}** again changes nothing.", "The concept **{concept}** comes with the firmware. Making the concept **{concept}** again changes nothing."],
  CH152: ["Nothing changed. You already made the concept **{concept}**.", "Nothing changed. The concept **{concept}** comes with the firmware.", "The {input} you gave was not saved: the concept **{concept}** keeps its own.", "The plural and the description you gave were not saved: the concept **{concept}** keeps its own."],
  CH153: "Close the notice about the concept {concept}",
  CH154: ["**Needs a change:** a concept needs a name.", "**Needs a change:** the {input} of a concept needs a letter a–z or a digit 0–9: a slug keeps only those.", "**Needs a change:** the {input} of a concept has at most 200 characters. This {input} has {n}.", "**Needs a change:** the {input} holds a character that does not show on the page, which the {input} of a concept cannot hold. Type the {input} again rather than pasting.", "**Needs a change:** the graph cannot use this {input} as the {input} of a concept."],
  CH155: "**Needs a change:** the description holds a character that does not show on the page, other than a line break or a tab. Type the description again rather than pasting.",
  CH156: ["The concept {name} was not made", "The concept **{holder}** already has the concept key {key}, which the name {name} gives too. A concept key names the section of each element's JSON and never changes, so give the new concept another name.", "Another concept of this graph already has the concept key {key}, which the name {name} gives too. A concept key names the section of each element's JSON and never changes, so give the new concept another name."],
  CH157: "A new concept needs the concepts that come with the firmware, and this graph lacks them. Install the firmware, outside the Explorer, then make {name} again.",
  CH158: "The concepts of this graph will show here. A new concept needs the concepts that come with the firmware, so install the firmware first, outside the Explorer. Then press “New concept” to make a concept of your own.",
};

// X33's second string: the button under RS8 that shows the check's own words.
const SHOW_DETAILS = 'Show details';

// The design guide's table "How the Explorer words a problem" (ADR tapestry-explorer-change/0004 Decision 7): each
// line CH45 builds by rule. They stand beside WORDS, as SHOW_DETAILS does, because the words file has no rows for them;
// src/lib/explorerChange.js builds the lines from the same sentences, and test/tapestry-explorer-change-lib.test.js
// holds both to the guide (CL8, CW3).
const PROBLEM_LINES = {
  required: 'the JSON Schema of the concept **{concept}** requires {field}.',
  enumerated: '{value} is not one of the elements of {concept}. Choose an element of {concept}.',
  example: 'For example: {first example}.',
  fallback: 'The JSON Schema reports a problem with {field} that the Explorer has no sentence for.',
};

// The values that fill the slots these stories fill: {name} in X43 for the table and for its counts (B34), {graph}
// in L16, {thing} in X80 and {things} in X73. Story 3 adds {name} for the concept page's reads, in X43 and X85's
// fourth form, and the nouns of its two tables. elementsOf and setsOf hold a {concept} slot of their own, for `within`.
// Story 4 adds the same for its three tables, and the nouns of the Properties and Relationships tables. Story 5 adds
// {name} for the word page's read, in X43 and X85's fourth form, and for its card "Which concepts it belongs to", in X43.
// Story nodes/1 adds {name} for the Nodes table's read, in X43, and the nouns of X80 and X73; L17 fills {graph} from
// `graph`. Story 6 adds {name} for the word page's card "Fields", in X43 and X85's fourth form.
const FILLS = {
  concepts: 'the concepts of this graph',
  counts: 'the counts',
  graph: 'this graph',
  thing: 'concept',
  things: 'concepts',
  thisConcept: 'this concept',
  under: 'the concepts this concept sits under',
  tapestries: 'the tapestries that list this concept',
  elementsOf: 'the elements of the concept **{concept}**',
  setsOf: 'the sets of the concept **{concept}**',
  elementThing: 'element',
  elementThings: 'elements',
  setThing: 'set',
  setThings: 'sets',
  propertiesOf: 'the properties of the concept **{concept}**',
  coreNodesOf: 'the core nodes of the concept **{concept}**',
  relationshipsOf: 'the relationships of the concept **{concept}**',
  propertyThing: 'property',
  propertyThings: 'properties',
  relationshipThing: 'relationship',
  relationshipThings: 'relationships',
  thisWord: 'this word',
  wordConcepts: 'the concepts this word belongs to',
  theNodes: 'the nodes of this graph',
  nodeThing: 'node',
  nodeThings: 'nodes',
  wordFields: "this word's fields",
  theWholeGraph: 'the whole graph',
  wordRelationships: "this word's relationships",
  thisRelationship: 'this relationship',
  relationshipRecord: 'the word that records this relationship',
  linkNames: 'the linked names',
  thisNode: 'this node',
  touchedNodes: 'the nodes this change touched',
  nodeRelationships: "this node's relationships",
  thisPart: 'this part',
  listOfGraphs: 'the list of graphs',
  thisTapestry: 'this tapestry',
};

// The month names of a date as the words file writes one, "8 Dec 2026, 20:14 UTC": the day with no leading zero, the
// month's first three letters, the year, then the hour and minute in UTC (W7's change entry; RS5's {date}). graph
// list-nodes reads the parts of a change entry's `at` by position and takes the month's name from here.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Puts each value in its {slot}. Throws when a slot has no value, so a page never shows a bare brace.
function fill(template, values = {}) {
  return template.replace(/\{([^{}]+)\}/g, (_, slot) => {
    const value = Object.prototype.hasOwnProperty.call(values, slot) ? values[slot] : null;
    if (value === null || value === undefined) throw new Error(`explorerWords.fill: no value for {${slot}}`);
    return String(value);
  });
}

// A string's words as parts, [{ text, bold }]: the text between two bold marks is bold. Each part is filled as `fill`
// fills, after the marks are read, so a value that holds "**" stays plain text. Throws when a slot has no value.
function parts(template, values = {}) {
  return template.split('**').map((text, i) => ({ text: fill(text, values), bold: i % 2 === 1 }));
}

// `template` with its {slot} holding `inner` as written: inner's bold marks and its own slots are kept, for `parts` to
// fill. Split and join, so a "$&" in inner stays as typed.
function within(template, slot, inner) {
  return String(template).split(`{${slot}}`).join(String(inner));
}

module.exports = { WORDS, FILLS, SHOW_DETAILS, PROBLEM_LINES, MONTHS, fill, parts, within };
