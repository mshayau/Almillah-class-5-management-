import 'dotenv/config';
import { closeDbPool } from '../server/db';
import { getMigrationStatus, runPendingMigrations } from './migrationRunner';

type CliMode = 'status' | 'dry-run' | 'up';

function parseCliMode(argv: string[]): CliMode {
  if (argv.includes('--status')) return 'status';
  if (argv.includes('--dry-run') || argv.includes('--plan')) return 'dry-run';
  return 'up';
}

async function main() {
  const mode = parseCliMode(process.argv.slice(2));

  console.log('==============================================================');
  console.log('Al-Millah Academy — PostgreSQL Schema Migration CLI');
  console.log(`Mode: ${mode.toUpperCase()}`);
  console.log('==============================================================');

  try {
    if (mode === 'status') {
      const status = await getMigrationStatus();
      console.log(`Database Configured : ${status.configured ? 'YES (DATABASE_URL set)' : 'NO (DATABASE_URL unset)'}`);
      console.log(`Tracking Table      : ${status.trackingTableExists ? 'schema_migrations exists' : 'Not initialized yet'}`);
      console.log(`Applied / Total     : ${status.appliedCount}/${status.totalDefined}`);
      console.log('--------------------------------------------------------------');
      for (const item of status.items) {
        const badge = item.status === 'applied' ? '[APPLIED]' : '[PENDING]';
        const integrity =
          item.status === 'applied'
            ? item.checksumMatches
              ? 'checksum OK'
              : 'CHECKSUM MISMATCH'
            : `${item.nonTransactionalStatements} non-tx, ${item.transactionalStatements} tx`;
        console.log(`${badge} ${item.version} (${item.relativePath}) — ${integrity}`);
      }
      return;
    }

    if (mode === 'dry-run') {
      const result = await runPendingMigrations({ dryRun: true });
      if (!result.success) {
        console.error('Migration dry-run failed:', result.error);
        process.exitCode = 1;
        return;
      }
      console.log('--------------------------------------------------------------');
      console.log(
        `Dry-run summary: ${result.planned.length} pending, ${result.skipped.length} already applied.`
      );
      return;
    }

    const result = await runPendingMigrations({ dryRun: false });
    console.log('--------------------------------------------------------------');
    console.log(
      `Summary: ${result.applied.length} applied, ${result.skipped.length} skipped.`
    );

    if (!result.success) {
      console.error('Migration failed:', result.error);
      process.exitCode = 1;
    }
  } finally {
    await closeDbPool();
  }
}

main().catch(async (err) => {
  console.error('Unexpected migration CLI error:', err instanceof Error ? err.message : err);
  await closeDbPool();
  process.exit(1);
});
