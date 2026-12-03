# Product screenshots

Pictures of One CommandCenter for the docs and the portals, taken from made-up sample data
("Brightwater Trading"). Never point these scripts at a real server or real data.

## Steps (about 10 minutes)

1. Start a throw-away One CommandCenter with an empty data folder and workspace, for example
   `ooa server --port 8795 --no-browser --data <empty folder> --workspace <empty folder> --agent-workspace <ws>`
   from a Platform build (`platform/cli/build/install/ooa`), and set the admin password
   (`ooa reset-admin --data <folder>`, then change it on first sign-in). Use a local test password only.
2. Sample data, in this order (`<ws>` is the agent workspace folder of that server):
   ```
   node seed.mjs  http://localhost:8795 <ws> <password>   # runner name, people, teams, folders, 8 agents
   node seed2.mjs http://localhost:8795 <ws> <password>   # one agent that fails on purpose, runs, schedules, queues
   node seed3.mjs http://localhost:8795 <ws> <password>   # credential folders
   node seed4.mjs http://localhost:8795 <ws> <password>   # global values
   node waitruns.mjs http://localhost:8795 <password>     # waits until the runs have finished
   ```
3. Pictures (1440 x 900, headless Edge or Chrome over the DevTools protocol):
   ```
   node capture.mjs http://localhost:8795 <password> out
   ONLY=agents,page-users node capture.mjs ...            # just some of them
   ```
4. Copy the files you need:
   - docs: `out/*.png` to `apps/docs/static/img/shots/` (page-<help key>.png, plus the named views in `apps/docs/shots.json`)
   - support and store: `console-overview.png`, `agents.png`, `studio.png`, `runs.png` to `packages/brand/brand/shots/`
     in those repos (keep `packages/` identical in both)

Leave out pages that show "not set up" or an empty list (today: docautomation, templates).
Check every picture for real names, computer names or addresses before committing it.
