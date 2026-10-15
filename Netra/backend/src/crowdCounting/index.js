// Starts the crowd counting part of the backend: restores the saved counts from the database,
// starts the live pushes to the pages and opens the WebSocket to the AI program.
// Called once from app.js after the database is ready.
const CrowdCounterState = require("../models/crowdCounterState");
const crowdState = require("./crowdState");
const aiLink = require("./aiLink");

const dbStore = {
  load: async () => {
    const row = await CrowdCounterState.findByPk("state");
    return row ? row.value : null;
  },
  save: async (value) => {
    await CrowdCounterState.upsert({ key: "state", value });
  },
};

async function start() {
  await crowdState.load(dbStore);
  crowdState.start();
  aiLink.start();
  const flushAndExit = async () => {
    await crowdState.flush();
    process.exit(0);
  };
  process.once("SIGTERM", flushAndExit);   // systemd stop: write the latest counts first
  process.once("SIGINT", flushAndExit);
}

module.exports = { start };
