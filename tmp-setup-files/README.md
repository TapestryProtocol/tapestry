# Temporary: the first install's files, until they are hosted

Copies from `github.com/vcavallo/fibercode` at `88a4078`, which `docker-compose.setup.yml` serves to the Set up page. `scripts/setup-files.sh` copies them again. Don't edit them here.

Delete this folder, and the `files` service in `docker-compose.setup.yml`, once the three `TAPESTRY_SETUP_` variables name hosted files. Nothing else reads it: the app carries its own copies of the warp and the six bottom wefts in `src/firmware/v2/fibercode/`.
