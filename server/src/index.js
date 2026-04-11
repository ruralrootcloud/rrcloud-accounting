require('dotenv').config();
const { connectDb } = require('./db');
const app = require('./app');

const PORT = process.env.PORT || 5021;

async function start() {
  await connectDb();
  app.listen(PORT, () => {
    console.log(`RRCloud API listening on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
