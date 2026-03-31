import * as dotenv from 'dotenv';
import { runTapLoadTest, runMixedLoadTest, runMultiUserLoadTest } from './tap-load';

dotenv.config({ path: `${__dirname}/../../.env` });

async function main(): Promise<void> {
  console.log('Starting load tests against', `http://localhost:${process.env.PORT ?? 3000}`);
  console.log('Make sure the server is running: node dist/main.js\n');

  await runTapLoadTest();
  await runMixedLoadTest();
  await runMultiUserLoadTest();

  console.log('\nAll load tests completed.');
  process.exit(0);
}

main().catch((err) => {
  console.error('Load test failed:', err);
  process.exit(1);
});
