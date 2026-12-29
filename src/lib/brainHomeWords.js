'use strict';

const WORDS = Object.freeze({
  homeHeading: 'Your brain',
  loading: 'Looking at your brain…',
  starting: 'Your brain is starting. This page looks again by itself.',
  readError: 'Could not read your brain.',
  lookAgain: 'Look again',
  nav: Object.freeze({
    home: 'Home',
    settings: 'Settings',
    advanced: 'Advanced',
    accountMenu: 'Account menu',
  }),
  newBrain: Object.freeze({
    heading: 'Set up your brain',
    ownerSentence: 'Your brain is new. Install its two pieces and it is ready to use.',
    adminSentence: 'This brain is not set up yet. Its owner can set it up.',
    button: 'Set up your brain',
  }),
  empty: Object.freeze({
    heading: 'Connect your assistant',
    sentence: 'Your brain is ready and empty. Connect an assistant so it can add what you tell it and answer from it.',
    button: 'How to connect',
  }),
  inUse: Object.freeze({
    searchLabel: 'Search your brain',
    searchButton: 'Search',
    figureLabel: "Things you've added",
    addedLately: 'Added lately',
    byYou: 'by you',
    byAnotherKeyPrefix: 'by another key,',
    byAnotherKeyBare: 'by another key',
    checkOk: 'Everything is in order',
    checkLook: 'Something needs a look',
    checkRunning: 'Checking your brain…',
    checkError: 'Could not check your brain.',
  }),
  advancedTools: Object.freeze({
    heading: 'Advanced tools',
    switchLabel: 'Show advanced tools',
    sentence: 'Shows the Explorer and the older dashboards in the menu. Only you see this change.',
    saveFailed: 'Could not save. Try again.',
  }),
  advancedPage: Object.freeze({
    heading: 'Advanced',
    offNotice: 'Advanced tools are off. Turn them on in Settings.',
    emptyGroup: 'Nothing here yet.',
    groups: Object.freeze({
      explorer: 'Explorer',
      graphDatabase: 'Graph database',
      trustScores: 'Trust scores',
      nostr: 'Nostr',
      connectByCommand: 'Connect by command',
      administration: 'Administration',
      other: 'Other',
    }),
  }),
  connect: Object.freeze({
    heading: 'Connect your assistant',
    kitIntro: 'For now an assistant is connected from your own computer, with a small kit. Ask the person who set you up with this brain for the kit.',
    twoThings: 'The kit asks you for two things from here.',
    step1Label: "1. Your brain's address:",
    copy: 'Copy',
    copied: 'Copied',
    copyFailed: 'Could not copy. Select the address and copy it.',
    step2Label: '2. The key it makes for your assistant, added here as an admin:',
    addKey: 'Add the key',
    ownerOnly: "Only the brain's owner can add a key.",
    notBuiltYet: 'Connecting by one link, with no kit, is not built yet.',
  }),
});

module.exports = { WORDS };
