# Tapestry Explorer: the drawings engineering keeps

**Canvas:** "Tapestry Explorer v2", https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm, page "Round 3 · first version, all screens"
**Version kept:** 1796823049-08f2, the version round 3 was saved as on 2026-12-09
**Kept since:** 2026-12-11, after the owner's review of round 3 (PRD D57, D12)

This folder holds the drawings of round 3 at the version engineering keeps, as the owner asked in D12. They are the canvas's own files, unchanged: one file for each of the 111 screens, and `canvas.json`, the canvas's layout file.

- **How to open them.** A screen's file draws on the canvas's support script and the Brainstorm design system's files, which belong to the canvas and stand outside this folder. So a file does not open on its own. Open a screen on the canvas by its name, as the design guide links it: https://claude.ai/artifact/9y5QX7EJUqXEaYRrqBB2Zm#artboard-R3-Rover. The files here let a reader diff a screen, search the drawings and check that the canvas still holds what engineering keeps.
- **`canvas.json`** lists the boards of all three pages of the canvas, round 1 and round 2 among them. This folder holds the files of round 3 only. The canvas still opens on round 2, as the layout file says.
- **What binds.** The design guide binds on how a screen looks and behaves, and its words file binds on every word a screen shows. Where a screen here differs from them, they bind.
- **The live canvas.** On 2026-12-11 the canvas's live version was 1797001725-5eef. It held these 111 screens and this layout file byte for byte; the version had moved for the canvas type's own files only. A later change to the canvas does not change what engineering keeps. A new version to keep takes a decision of the owner's, and this folder changes with it.

## Screens that are behind the design guide

Twelve screens of the version kept draw something the owner changed after round 3 was saved. The owner chose to keep the version as saved and let the design guide and the words file bind, rather than redraw these screens first (PRD D57).

| Screen | What is out of date |
|---|---|
| `R3-DarkWordFails.dc.html` | It draws the old words of RL2: "Every word seen from the concept **word** fails this way on this instance. Nothing on this word needs changing." The words file gives the new line, and where the Explorer cannot tell that the cause holds, RL6. |
| `R3-Marks.dc.html` | It draws the old words of RL2: "Every word seen from the concept **word** fails this way on this instance. Nothing on this word needs changing." The words file gives the new line, and where the Explorer cannot tell that the cause holds, RL6. |
| `R3-PropertyReportsTo.dc.html` | It draws the old words of RL2: "Every word seen from the concept **word** fails this way on this instance. Nothing on this word needs changing." The words file gives the new line, and where the Explorer cannot tell that the cause holds, RL6. |
| `R3-PropertyDog.dc.html` | It draws the old words of RL2: "Every word seen from the concept **word** fails this way on this instance. Nothing on this word needs changing." The words file gives the new line, and where the Explorer cannot tell that the cause holds, RL6. |
| `R3-Schema.dc.html` | It draws the old words of RL2: "Every word seen from the concept **word** fails this way on this instance. Nothing on this word needs changing." The words file gives the new line, and where the Explorer cannot tell that the cause holds, RL6. |
| `R3-SchemaEnumerated.dc.html` | It draws the old words of RL2: "Every word seen from the concept **word** fails this way on this instance. Nothing on this word needs changing." The words file gives the new line, and where the Explorer cannot tell that the cause holds, RL6. |
| `R3-SchemaWrittenContent.dc.html` | It draws the old words of RL2: "Every word seen from the concept **word** fails this way on this instance. Nothing on this word needs changing." The words file gives the new line, and where the Explorer cannot tell that the cause holds, RL6. |
| `R3-Set.dc.html` | It draws the old words of RL2: "Every word seen from the concept **word** fails this way on this instance. Nothing on this word needs changing." The words file gives the new line, and where the Explorer cannot tell that the cause holds, RL6. |
| `R3-Superset.dc.html` | It draws the old words of RL2: "Every word seen from the concept **word** fails this way on this instance. Nothing on this word needs changing." The words file gives the new line, and where the Explorer cannot tell that the cause holds, RL6. |
| `R3-WordFails.dc.html` | It draws the old words of RL2: "Every word seen from the concept **word** fails this way on this instance. Nothing on this word needs changing." The words file gives the new line, and where the Explorer cannot tell that the cause holds, RL6. |
| `R3-WordMixed.dc.html` | It draws the old words of RL2: "Every word seen from the concept **word** fails this way on this instance. Nothing on this word needs changing." The words file gives the new line, and where the Explorer cannot tell that the cause holds, RL6. |
| `R3-WordNoConcept.dc.html` | It draws a node that no concept reaches as a word. Since 2026-12-10 such a node is not a word, and opens as a node outside every concept (PRD D53, B20). |

## Fingerprints

The SHA-256 of each file, as saved and as the live canvas held it on 2026-12-11. `shasum -a 256` of a copy gives the same value.

| File | SHA-256 |
|---|---|
| `canvas.json` | `ffa806df6fc0aba6c57e6c1ac4a3022ec60ada7968f5b42a5525f8d3e45d10c3` |
| `R3-Addresses.dc.html` | `b574dd92678a910822e831445f6ddc86a0b07ebd4081287751ef1f8f99867483` |
| `R3-AdvancedNeo4j.dc.html` | `2323bdcee6a10ac90221378746fb17d4782b7d8751ab00ea44e28f458d1f8fe4` |
| `R3-AdvancedTagNode.dc.html` | `d1d73159bd9b1f7cead21df03d3a9d7766bd8b57a876e8ff62c3635f3796e8a7` |
| `R3-BotTeamPicture.dc.html` | `a3e394432bd9a1258662a450e791b19c89ade27a4275e2963af520ac1f6fcb88` |
| `R3-ChangeEntry.dc.html` | `f48206c263e4d8c1a329be2a0203af7b5c396454dda140092e05622c27801ad0` |
| `R3-Concepts.dc.html` | `6809d6cb921f29a88864b3e7290c1c3d1be8a42de1d1380ed6f69e6086e7c617` |
| `R3-ConceptsOutside.dc.html` | `9c459110db8abe294bf03c9b784b77a8649ab76191a22a01b0ce578a22038f45` |
| `R3-ConceptsPage2.dc.html` | `23e4f48c1653c855c07d0da1f33ad995274387b30fff0f19da2e552aa960fef1` |
| `R3-ConceptsPreview.dc.html` | `5e934562f71a43bacb1fa6db1081b9d523e13bf8d7fb1e854773128520d55e65` |
| `R3-ContextList.dc.html` | `c9279d7448e539710666298ca95b7b6ae96af682cbf01fb897d1b83287afa1ad` |
| `R3-CustomNip.dc.html` | `b839be7852c0dca3d7aaffff76cd3f90697b1a7075d978edeb9d213d4da472b0` |
| `R3-CustomNipElements.dc.html` | `daee242aa219f677ea31ca5e260ddee8d7999c351e1f0e38d899aa4d0ce35d9a` |
| `R3-CustomNipSetTree.dc.html` | `ba897bd96b2b318e71c75decc516a3dda59fccfe4c428e2d56b85704665411e3` |
| `R3-DarkConcepts.dc.html` | `1346f8e007845c81889c48ab7800d653bd15ddbf370171907093331d040a4524` |
| `R3-DarkDog.dc.html` | `bdf1e0185ed71ccd218a3376bafa8cf82f84afce4368e7a4d3e204de359d0b54` |
| `R3-DarkEmptyConcept.dc.html` | `85ae1c8875db7b7f08441ef369aa9c3b5044398ed1d8b694a58c582ee5d1c4dc` |
| `R3-DarkFailurePart.dc.html` | `53bb6eb9a65612f01466e48f926deebc8b0d5ebb22bbb1e4fbb959f6e10caf24` |
| `R3-DarkLoading.dc.html` | `122f29e3627822cb522e3491f523e0860c840e42922b3a328fa1feb31bcb9d1c` |
| `R3-DarkPhysicsPicture.dc.html` | `8e2573b24bc8f1f40ed11d206c39ca5466f87314bec43c1d5baf8ea19c1149ed` |
| `R3-DarkPickerOpen.dc.html` | `53a825cef02644003b13bafdc3a06028832dc673dc03136bbaf57b36d251a075` |
| `R3-DarkRefused.dc.html` | `73304ea6a818963f3e880bccf79166d705a6f4f228c5011bf2dc7a326e8c2cee` |
| `R3-DarkRover.dc.html` | `fdc0ebb53e7dcf046c05237d7d1ceabac9d3a00f96554b9802880e167c57ed1a` |
| `R3-DarkStoredToday.dc.html` | `7bf2a874d9e126f161b8798bae4c34d8e5349f225ce9c8470adc2c6ded5589ed` |
| `R3-DarkTopBarMenu.dc.html` | `e0f8e23131ca27c44271c427999f849c5c0a98cfeea303ae78eea4c2d65bffc9` |
| `R3-DarkWordFails.dc.html` | `d6350dea22c9dab8556d4d3f6d265763a5e9c71efbe014dc52ba6376553f7457` |
| `R3-DecentralizedLists.dc.html` | `7788cd0bb03b98a168bf794cb0ed85d601387a54ebd24785285694893f4bddef` |
| `R3-DecentralizedListsWritten.dc.html` | `43d5f9935c6261a8214065677978b6566d37bccd2d2a3d626686348b1ed51983` |
| `R3-Dog.dc.html` | `b0fd87bd49c786e8367266cfe94fab04fb65be8ee06acea2bea06547d908f18d` |
| `R3-DogCoreNodes.dc.html` | `b7715c62ae38dc3ffede2e4f72d2988b8100f5c26efb5806f9492982a0e6a551` |
| `R3-DogElements.dc.html` | `d5533cb2e059a28b544f25b6007426c62dbe9a46968ab31f7cd8b5ba401f774d` |
| `R3-DogPictureMain.dc.html` | `8b53c16d902998f1cb158793ca2b8f93856b818655214763b54b9e99e7f87a8b` |
| `R3-DogProperties.dc.html` | `7c5f8bc8173031effd0fca3f49ed6ccb4b3ad34f70863e5f2ec04b352e39f95e` |
| `R3-DogRelationships.dc.html` | `8166c49a942aee64da9868c4e7e3e6d73f4678ba8ca24271d8d87f06a642b9dc` |
| `R3-DogSets.dc.html` | `a472bd16cc6273b3514f2fdd1a64e72c3754fb5ca7d06fd6b53d20c7c8686fd3` |
| `R3-ElementsChecking.dc.html` | `50286f1524f7b812c4f8f2062be0de57a9b5b0e745f378e9826e8113d90cb910` |
| `R3-EmptyConcept.dc.html` | `7abd38879469ca14a65886949ec5a01c21cec156c6f0be8ebbfd1266ab3f98fa` |
| `R3-FailureGraph.dc.html` | `b206f3aa5cd14cfa61a420835692a7f0aec768905c21ed1ff22e4ea859860006` |
| `R3-FailurePart.dc.html` | `f4449ad2cfdb90e45400bbf3a1384932763007376233e376c268da33e5b39d16` |
| `R3-FilterNothing.dc.html` | `0ee42e60b5743f397f6b5f82c54458ed66f66adb618961d1f5890689edcab25e` |
| `R3-GraphElementsFailing.dc.html` | `8aea36a9b97f3fb796233ca1769d099fde61259f98e54c4c642d41730849eca4` |
| `R3-GraphPicker.dc.html` | `412923c12d50530ab0dea68eb751ca21de9d3dbf355de70cf66b80f305b922c5` |
| `R3-GraphPicture.dc.html` | `6ffb90e877dc53cef2d1e8f5b38c9858f8e8dc62f4a6f94a72bd8e74bec2b7ac` |
| `R3-GraphPictureAll.dc.html` | `880f501f4fccc127f75fb0d0390fc002d5597dad21aac8e5c4a5c0a475692a5a` |
| `R3-GrokBotProperties.dc.html` | `5a3bd7b6871bfe145868e1d006ef30a54c0f756f80de102df1f043d8fa93a287` |
| `R3-GrokBotPropertyTree.dc.html` | `6cb41d63677e17e2022757a0f84da1f68deba54a99294ca1254cb228a2e38328` |
| `R3-HeaderNoSuperset.dc.html` | `40dafe6dd3b124beb4c184876cb0731f923b7d8ff3fe9ec8cc58f434684952c6` |
| `R3-Hint.dc.html` | `222eab9a9f98cbd225b3fe4b8add86f4df4e1e4159f8c49eb4fac3aeb9cb722b` |
| `R3-JsonSchemaConcept.dc.html` | `462d5befabb6ac6f308141612c00f77318d1503478742b4391a0415acd4b6973` |
| `R3-LoadingConcepts.dc.html` | `653c343c2cf968eaa512498967aa61288e5aaefe8f1ec6eb9e7efc0df2a5339a` |
| `R3-LoadingPicture.dc.html` | `1907e554895ccad46da22292977c6400949c9eaa129c1e7981108c7edb0b68ab` |
| `R3-LoadingWord.dc.html` | `1bfe201fa5cf569f56a396d76f472b4a23ef05775821fd71f66a12263d60de83` |
| `R3-LongDescription.dc.html` | `415fb7d75fc98f7f5fb4a09d7863e9421bc7cc3689f6ee694c656debd68aab29` |
| `R3-Marks.dc.html` | `5c2ada4750f0803d9eb1ff22de14ce43f8b96101f4370d909f682114901b856c` |
| `R3-NarrowConcepts.dc.html` | `6c978dc30d34dd3826710b83d0b52e2cb783f8cba44958f109a8a0eba386338b` |
| `R3-NarrowRover.dc.html` | `195711539eb224139c05dd92482a75c6564fa2428ad182872f1eb3b0bfe9c7e8` |
| `R3-Nodes.dc.html` | `a8a30695b8bc310590bb3864d0d4b6abc1620c5f972a61a47c0e98cb929ce869` |
| `R3-NodesLabels.dc.html` | `2870b9e8421cb53e57d6f667802a83b0793bbba48a218dee26dd7d392a76f610` |
| `R3-NotFound.dc.html` | `fc82e4d90bb16efe456ca18a86edd539da10c20d5c3da276cafd70aa988a3901` |
| `R3-PersonNode.dc.html` | `18079787b10ae05e65b50ee0b1eb6d2c7ea901b0a51184742d8798b9bf9adbbc` |
| `R3-Physics.dc.html` | `8996fa7fe899471880c2fc62cddc3a45693b5bfe3942486a765288de91c0d154` |
| `R3-PhysicsIdea.dc.html` | `697232373a6887f75b97653972dc506ab6d65038e60435252816c7eb8954215d` |
| `R3-PhysicsNodes.dc.html` | `2f356ed19cc0917733712cc975ee8c1166cd71981386411cf8559588df0c3af7` |
| `R3-PhysicsOutside.dc.html` | `1a6dbc50a62c9b5d827bb5a263b80ee80cac00a042eac42644dd7a390c7d6f84` |
| `R3-PhysicsPicture.dc.html` | `a8332d2d0d4d28491cf36ccfde4b1d407eb5b531e49001de0595c2e0014d5256` |
| `R3-PhysicsSearch.dc.html` | `28b8f923df5f2f7987a3a2b4aac71d5056d27958999a0bf23b7f4f53355d34c6` |
| `R3-PickerBrain.dc.html` | `24f14a5d533176c653862588afb19562f988ea8bdf7cc7b9287fb144b0093781` |
| `R3-PickerOpen.dc.html` | `1518ff4cca12ba6199c66142c4d34cc9658b45a851238181396930c0c47e4925` |
| `R3-PickerOther.dc.html` | `6ca7c12140927d5197f32e680870cc84a15ae28cf93e608f5af4b84868754f72` |
| `R3-Placeholder.dc.html` | `46c2fccb97e55dba797bc4380d17d5b25a3a1f19b4c7deb6c7c76c051d3c2e48` |
| `R3-Preview.dc.html` | `71b8856f7bea67ac4c2ee9861919a3f7a9142a1eaa44d2bcee719c3c3013d25d` |
| `R3-PropertyDog.dc.html` | `a9b20555b70a2ec0c9ca0d028f90aeffcf10794a298a42154ca6d34a3f073cb2` |
| `R3-PropertyReportsTo.dc.html` | `ded447ba812caf6f101ae1766aeef3957737af9754fa09b9c74817e714d55c6d` |
| `R3-Refused.dc.html` | `a8651cb9d615009708be4e1e020598e15c7851fdc4af8a93f2ff5c5302db936f` |
| `R3-RefusedSignedOut.dc.html` | `220520d16c8f7402c53c63597bd6fbf0c49f49f9a16a3676b22926752911d3ca` |
| `R3-Relationship.dc.html` | `483a6211757f981bc425bef0ed4df2cea66677a631b4f17e51b8af4aa643df8c` |
| `R3-RelationshipElements.dc.html` | `9c1fe7458ff082a1a115548fa66a9f2c5629a2ffb4e330a5ee1a710327cd3103` |
| `R3-RelationshipRecord.dc.html` | `125278a68a22f912b103f3022dc175f8aa83a7336495279dcdd8e525c4a27020` |
| `R3-RelationshipRecorded.dc.html` | `3ba2996add92785464108ecf45cfa4b5dd8e2c4a22b1c89be7ed5f3b1b7fd82d` |
| `R3-Rover.dc.html` | `563b70ff1d2297a671ab497030cfa5ba1aa45bff092cbcdcf2c570cc67f11299` |
| `R3-RoverRelationships.dc.html` | `9043b91164cdfc9ee1bea467c5cf2f69e62d9f0c66190de31c239d7ace01fc63` |
| `R3-Schema.dc.html` | `fa21b1760a73c6f7410f768713be67bbc9dadeb0a2b3f018812426af6675fd68` |
| `R3-SchemaEnumerated.dc.html` | `9d6e15a483543e1b760f0f4f2cb1f4be02a27a8461f7e94ceeaa2b891f826a77` |
| `R3-SchemaWrittenContent.dc.html` | `c4257312a252c3eb54338f98f37d86363b0766aaefc629a91d1fc159c82ea72a` |
| `R3-SearchKey.dc.html` | `ab69df5b810a86723fa4a0ba7955c4685e8340dba5e558d2f377472e59b7fe61` |
| `R3-SearchNothing.dc.html` | `a2f2577ffd0eec5d5cdcd131c7b96936f968678de4a67796e253e3850eb2e84e` |
| `R3-SearchOpen.dc.html` | `46299475b08ab98fa564e9a52c584197e0ad8c6980ef3851280c9ec760018a68` |
| `R3-SearchResults.dc.html` | `ca5002f76c302a6594722766aad21438404091f6d07379094a947353a20bfffe` |
| `R3-Set.dc.html` | `6fda37eb804a2da6dd3ede27ee5f68710abfd61a47a0f945756f1830a6c2ef5f` |
| `R3-States.dc.html` | `d618a83e23c01f933004ac4659a65f49a920f7c5c65091d88cb0501b0c5b5431` |
| `R3-StoredBuilt.dc.html` | `a6748a5f83e09d1b488d362a1e6961c09b7855821046849d747df1b5448d338e` |
| `R3-StoredBuiltGone.dc.html` | `e239e5124e6ff536c040e631f0054826b0153f92ce4d5d0dad3cac244a69d625` |
| `R3-StoredInvalid.dc.html` | `ca8e841ab71d13b6cbe99292976f9f90d0d6853094d09993ace0784cd137fcd5` |
| `R3-StoredThree.dc.html` | `5e922970fbf6849b94bedd52463dc9410f0be1f13ce6f6a3ad550593af4c7674` |
| `R3-StoredToday.dc.html` | `e6b6727220a11852382b7c6dcf895a4cf47d71adb57656ca65c2c494bb76c577` |
| `R3-StoredTwoTags.dc.html` | `a97e852771aff04f9c2c85804fa72da11f33c725b5299decf6ccc5cf6323c93b` |
| `R3-StoredView.dc.html` | `d5b43f7990fe3a5349cba54b27895bcfd1093b8d8285542d318ef7e8e0bad92b` |
| `R3-Superset.dc.html` | `bd3ccf3c79153619d1ff90233fdb640aa9834ac53de9bda5d51bc31ae858305e` |
| `R3-TagNode.dc.html` | `8360192e73612725eb2240f0442bb011eb17612e19377b10dcace96eb0d3727d` |
| `R3-TapestryMissing.dc.html` | `068fd190cf67d1a8c8dfecb4df35554c1e326c3296b25ea797f45431c82afc51` |
| `R3-Terms.dc.html` | `889759121ed177a0a3bb49fc602e94edff493e42fa7b1b20f2f15e6e262d6911` |
| `R3-TopBar.dc.html` | `d38428b02a6685e379af874085774322d05a7b0f6f3492ac19bb6967c93f4c8c` |
| `R3-TopBarAdmin.dc.html` | `1d3a9463647b6574ccb94d142cab68d77552ee6595495ee9dcb555cce84d290e` |
| `R3-TopBarMenu.dc.html` | `b5cf62cd2bca39d622ef9202ef1a590c3ab1b8e6c7d024c8571e017c77a1b330` |
| `R3-TrailRules.dc.html` | `cb66fbede156094ba6c282c985eea0a04e47907f529530d495bb58ef7fe5bd27` |
| `R3-WordFails.dc.html` | `5e0205df349733669a6e7e5907f8941c0784a4c2495975ad6480e35ab0f06025` |
| `R3-WordLinkValues.dc.html` | `6530b5919559fb3236ea8770f7598cf3074558cb56903b4f591ba2b85f08777f` |
| `R3-WordLinksText.dc.html` | `e227b94a0d59d3b551f7270b7e2862f9f6a478fe8c4e3b8ae9365ee3fb7034d1` |
| `R3-WordMixed.dc.html` | `70b7b56ebd42771120bc8650aeb963e22290e2b37ac6f214112024ae73b6f62f` |
| `R3-WordNoConcept.dc.html` | `62c3334915ae7190c94450df33b9ba9e01e15b3fb07db7e9041df1953ecc4c69` |
| `R3-WordNoRoute.dc.html` | `76f179d5505c317e6ed201899a4ac4f49197f46d17e47cf8ea0136a1eef91e48` |
| `R3-WordNoSchema.dc.html` | `026ef1898dfb356a5ca46984b87c6758200719ba8341336e9492ff46ae79414d` |
