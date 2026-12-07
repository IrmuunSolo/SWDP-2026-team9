import { readFileSync } from 'node:fs';

const hours = (a, b) => (new Date(b) - new Date(a)) / 36e5;
const avg = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN);

const prs = JSON.parse(readFileSync(new URL('./prs.json', import.meta.url)));
const runs = JSON.parse(readFileSync(new URL('./runs-main.json', import.meta.url)))
  .filter((r) => r.conclusion === 'success' || r.conclusion === 'failure')
  .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

const leadTimes = prs
  .filter((p) => p.mergedAt && (p.firstCommitAt || p.commits?.length))
  .map((p) => {
    const first = p.firstCommitAt ?? p.commits.map((c) => c.committedDate).sort()[0];
    return hours(first, p.mergedAt);
  });

const failures = runs.filter((r) => r.conclusion === 'failure');
const restores = [];
for (const f of failures) {
  const fixed = runs.find(
    (r) => r.conclusion === 'success' && new Date(r.createdAt) > new Date(f.createdAt),
  );
  if (fixed) restores.push(hours(f.createdAt, fixed.updatedAt));
}

const spanDays = runs.length ? hours(runs[0].createdAt, runs.at(-1).createdAt) / 24 || 1 : NaN;
const successCount = runs.length - failures.length;

console.table({
  'Хугацаа (өдөр)': spanDays.toFixed(1),
  'Deploy (нийт run)': runs.length,
  'Deploy Frequency (7 хоногт)': ((successCount / spanDays) * 7).toFixed(2),
  'Lead Time дундаж (цаг)': avg(leadTimes).toFixed(1),
  'Change Failure Rate (%)': ((failures.length / runs.length) * 100).toFixed(1),
  'Time to Restore дундаж (цаг)': avg(restores).toFixed(1),
});
