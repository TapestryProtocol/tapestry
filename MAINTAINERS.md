# Maintainers

This page says who looks after Tapestry, who can merge changes, and how decisions are made and recorded.

## People

| Person | GitHub | Role |
| --- | --- | --- |
| David Strayhorn | [wds4](https://github.com/wds4) | Architect and co-maintainer. Designed the protocol and the GrapeRank trust algorithm. |
| Avi Burra | [aburra16](https://github.com/aburra16) | Co-maintainer. Leads the work on the [four-layer stack](docs/STACK.md) and the small-model tests. |
| Vinney Cavallo | [vcavallo](https://github.com/vcavallo) | Contributor. Wrote the export and import that move a graph between instances as a file, and helps with several other protocol and tooling tasks. |

David and Avi are co-founders of [NosFabrica](https://nosfabrica.com), the company that builds Brainstorm on Tapestry, and Vinney is a contractor to it. The maintainer role belongs to the person. It doesn't depend on working there, and NosFabrica doesn't appoint maintainers.

## Who can merge

- **`staging`** is where changes go first, normally through a pull request. The three people above can merge there. So can a few contributors and agent accounts with write access. Whoever runs an agent account answers for what it merges.
- **`main`** is what a new clone gets. It takes changes only through a pull request with its checks passing, normally from `staging`. An urgent fix can come straight from a `hotfix/` branch. GitHub enforces this for everyone, maintainers included. `staging` is merged into `main` often, so the two stay close, and any of the three people above can do it.

## How decisions are made

- **Everyday changes** are settled in the pull request.
- **Design decisions** are written up as decision records in [`engineering-team/decisions`](engineering-team/decisions), with the reasons and the options turned down.
- **Changes to the protocol or the firmware's rules** need both maintainers to agree. If they don't agree, the change waits, and the disagreement is written up in an issue.

Anyone can open an issue to propose a change or question a decision.

## Adding or removing a maintainer

A new maintainer is someone with a record of good work on Tapestry, wherever they work. The current maintainers have to agree, and the change is made by a pull request to this page. A maintainer can step down the same way.

## Security reports

Please don't open a public issue for a security problem. [SECURITY.md](SECURITY.md) says how to report one privately.
