import autocannon from 'autocannon';
import { setupLoadTest } from './setup';

export async function runTapLoadTest(): Promise<autocannon.Result> {
  console.log('\n=== Scenario 1: Single-user tap throughput (10 connections, 30s) ===');
  const { tokens, roundUuid, apiUrl } = await setupLoadTest(1);
  const token = tokens[0];

  const result = await autocannon({
    url: `${apiUrl}/tap`,
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ uuid: roundUuid }),
    connections: 10,
    duration: 30,
  });

  printResult(result);
  return result;
}

export async function runMixedLoadTest(): Promise<void> {
  console.log('\n=== Scenario 2: Mixed load (tap 70%, get round 20%, list 10%) ===');
  const { tokens, roundUuid, apiUrl } = await setupLoadTest(1);
  const token = tokens[0];

  let requestCount = 0;

  // Simulate weights by repeating requests proportionally: 70% tap, 20% round, 10% rounds
  const tapReq = { method: 'POST' as const, path: '/tap', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ uuid: roundUuid }) };
  const roundReq = { method: 'GET' as const, path: `/round/${roundUuid}`, headers: { authorization: `Bearer ${token}` } };
  const roundsReq = { method: 'GET' as const, path: '/rounds', headers: { authorization: `Bearer ${token}` } };

  const requests = [
    ...Array(7).fill(tapReq),
    ...Array(2).fill(roundReq),
    ...Array(1).fill(roundsReq),
  ];

  const result = await autocannon({
    url: apiUrl,
    connections: 10,
    duration: 20,
    requests,
  });

  printResult(result);
}

export async function runMultiUserLoadTest(): Promise<void> {
  console.log('\n=== Scenario 3: Multi-user (10 users, 10 connections each, 20s) ===');
  const numUsers = 10;
  const { tokens, roundUuid, apiUrl } = await setupLoadTest(numUsers);

  const instances = tokens.map((token) =>
    autocannon({
      url: `${apiUrl}/tap`,
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ uuid: roundUuid }),
      connections: 5,
      duration: 20,
    }),
  );

  const results = await Promise.all(instances);
  const totalRequests = results.reduce((sum, r) => sum + r.requests.total, 0);
  const totalErrors = results.reduce((sum, r) => sum + r.errors, 0);
  const avgLatency = results.reduce((sum, r) => sum + r.latency.mean, 0) / results.length;

  console.table({
    'Total requests': totalRequests,
    'Total errors': totalErrors,
    'Avg latency (ms)': avgLatency.toFixed(2),
    'Error rate %': ((totalErrors / totalRequests) * 100).toFixed(2),
  });
}

function printResult(result: autocannon.Result): void {
  console.table({
    'Requests/sec (mean)': result.requests.mean,
    'Latency p50 (ms)': result.latency.p50,
    'Latency p99 (ms)': result.latency.p99,
    'Errors': result.errors,
    'Non-2xx': result.non2xx,
    'Total requests': result.requests.total,
  });
}
