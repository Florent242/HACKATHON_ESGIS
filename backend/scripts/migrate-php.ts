import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import {
  migratePhpData,
  MigrationReport,
} from '../src/migration/php-migration';

interface CliOptions {
  dryRun: boolean;
  reset: boolean;
  confirmed: boolean;
  sourceUrl: string;
}

function parseArgs(argv: string[]): CliOptions {
  const flags = new Set(argv.filter((arg) => arg.startsWith('--')));
  const sourceArg = argv.find((arg) => arg.startsWith('--source='));

  const sourceUrl =
    sourceArg?.slice('--source='.length) ??
    process.env.PHP_DATABASE_URL ??
    process.env.SOURCE_DATABASE_URL ??
    'mysql://root@localhost:3306/hackathon_db';

  return {
    dryRun: flags.has('--dry-run'),
    reset: flags.has('--reset'),
    confirmed: flags.has('--yes') || flags.has('-y'),
    sourceUrl,
  };
}

function printHelp(): void {
  console.log(`Migration des données PHP vers la base v2.

Usage :
  npm run db:migrate:php -- [options]

Options :
  --dry-run         Valide la migration puis annule la transaction (aucune écriture)
  --reset --yes     Vide les tables cibles avant l'import (destructif)
  --source=URL      URL MySQL source (défaut : PHP_DATABASE_URL)
  --help            Affiche cette aide

Variables :
  PHP_DATABASE_URL  mysql://user:motdepasse@hôte:3306/hackathon_db
  DATABASE_URL      base cible v2 (obligatoire)
`);
}

function printReport(report: MigrationReport): void {
  console.log(
    `\nMigration ${report.dryRun ? '(simulation, transaction annulée)' : 'terminée'}\n`,
  );
  console.log(
    ['Table', 'Lues', 'Insérées', 'Ignorées']
      .map((label, index) => label.padEnd([34, 8, 10, 10][index]))
      .join(''),
  );
  console.log('-'.repeat(62));

  for (const [table, stats] of Object.entries(report.tables)) {
    console.log(
      [
        table.padEnd(34),
        String(stats.read).padEnd(8),
        String(stats.inserted).padEnd(10),
        String(stats.skipped).padEnd(10),
      ].join(''),
    );
  }

  if (report.warningCount > 0) {
    console.log(
      `\n${report.warningCount} avertissement(s)${
        report.warnings.length < report.warningCount
          ? ` (${report.warnings.length} premiers affichés)`
          : ''
      } :`,
    );
    for (const warning of report.warnings) {
      console.log(`  - ${warning}`);
    }
  }
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  if (argv.includes('--help') || argv.includes('-h')) {
    printHelp();
    return;
  }

  const options = parseArgs(argv);

  if (options.reset && !options.confirmed) {
    throw new Error(
      '--reset supprime toutes les données cibles. Ajoutez --yes pour confirmer.',
    );
  }

  if (!process.env.DATABASE_URL) {
    throw new Error(
      'DATABASE_URL est requis (base cible v2). Utilisez npm run db:migrate:php.',
    );
  }

  const prisma = new PrismaClient();

  try {
    console.log(`Source : ${options.sourceUrl}`);
    console.log(`Cible  : ${process.env.DATABASE_URL}`);
    if (options.reset) {
      console.log('Mode   : réinitialisation des tables cibles');
    }

    const report = await migratePhpData({
      sourceUrl: options.sourceUrl,
      prisma,
      dryRun: options.dryRun,
      reset: options.reset,
      onWarning: (message) => console.warn(`[avertissement] ${message}`),
    });

    printReport(report);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(
    `\nÉchec de la migration : ${
      error instanceof Error ? error.message : String(error)
    }`,
  );
  process.exitCode = 1;
});
