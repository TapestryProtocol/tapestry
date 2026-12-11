# Measuring `graph list-misfits` over the whole graph

These scripts time a full pass of `graph list-misfits` with no concept on a synthetic graph the size of the largest hosted instance. ADR graph-operations-first-slice/0078's section Measured describes the graph, and ADR 0091's Decision 6 lists the steps. The figures from a run go in the ADR that asked for them.

They need Docker with the `neo4j:5.26` image pulled, and `npm install` run in the checkout. They never build the Tapestry image and never touch a running instance. Every file they write goes in one scratch folder.

## Environment

| Variable | Default | What it sets |
|---|---|---|
| `MEASURE_DIR` | `list-misfits-measure` in the system's temp folder | the scratch folder: the conf, the settings, the LMDB store, `proto.json` and the results |
| `MEASURE_PORT` | `17978` | the container's bolt port on 127.0.0.1 |
| `MEASURE_CHECKOUT` | the checkout these scripts are in | the code `measure.js` runs; point it at a second checkout to measure another commit on the same graph |
| `MEASURE_CONTAINER` | `list-misfits-measure` | the container's name |

## Steps

From the checkout's root:

```bash
bash scripts/measure/list-misfits/container.sh start   # step 1: 2 GB, heap 768 MB, page cache 384 MB, auth off
node scripts/measure/list-misfits/setup.js             # step 3: constraints and indexes, seed-firmware, proto
node scripts/measure/list-misfits/gen.js base          # step 4: headers and elements, one schema in eleven (shape A)
node scripts/measure/list-misfits/gen.js filler        #         users and follows up to 117,318 nodes, 135,936 links
node scripts/measure/list-misfits/gen.js allschema     #         a schema on every header (shape B)
node --expose-gc scripts/measure/list-misfits/measure.js branch                          # step 5
MEASURE_CHECKOUT=../base-checkout node --expose-gc scripts/measure/list-misfits/measure.js base
bash scripts/measure/list-misfits/container.sh stop    # step 6
```

`stop` removes only a container `start` made: `start` labels its container `tapestry.measure=list-misfits`, and `stop` keeps any container without that label, naming it, so a stop run with the wrong `MEASURE_CONTAINER`, or none, never removes another container.
A container made before `start` labelled its containers has no label, so `stop` keeps it: remove it by hand with `docker rm -f <name>` once you're sure it's the measurement's.

Each step runs once, on a new container: `gen.js base` run twice copies every header and element twice, and `gen.js filler` adds users only up to the counts it aims for. To see the spread of a figure, keep the graph and run `measure.js` again under a new label for each run; every run makes a cold and a warm pass at each limit. To measure a new graph, stop the container and start from the first step. Run `measure.js` before `allschema` too if shape A's figures are wanted. A second checkout of another commit needs its own `node_modules`, or a link to this one's.

`measure.js` follows the cursors at `limit` 50 and then 200, two passes each, and the second pass is the warm one. For each pass it reports the calls and how each stopped, the slowest call, the whole pass, every read grouped by the first 60 characters of its text, the reads of one concept's header and schema and of its enumerated fields by count and time, the heap before and after, and the totals. The results go to `measured-<label>.json` in the scratch folder. Two runs on one graph should give the same totals.
