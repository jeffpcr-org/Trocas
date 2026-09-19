/**
 * Seeds the database from the two mock condominium CSVs, plus the skill taxonomy.
 *
 *   npm run db:seed
 *
 * Four properties, all deliberate:
 *
 *  - **Both condominiums, always.** Not a flag, not an argument. One tenant cannot demonstrate
 *    isolation, and the cross-tenant suite needs a second, real tenant to try to reach across. A
 *    system seeded with one condominium passes every isolation test by never having had a boundary.
 *
 *  - **The CSVs are untrusted input.** We wrote them and they are committed here, and they are still
 *    validated against a schema row by row, with the header checked against the expected columns. A
 *    malformed row aborts the run; it is never skipped quietly, because a seed that silently drops
 *    rows produces a database nobody can reason about.
 *
 *  - **Idempotent.** Every write is an upsert keyed on the composite unique, so running it twice is
 *    harmless and running it after a schema change tops the data up rather than duplicating it.
 *
 *  - **The mock ids are not primary keys.** `usr_clara` exists in both files. Identity is a UUID v7 of
 *    our own and the CSV id is kept as `externalUserId`, unique only within its condominium (RFC §7.4).
 *
 * The CSV column names are Portuguese because that is what the source data uses; they are mapped onto
 * the English field names of the model here, at the boundary. See docs/glossary.md.
 */
import { readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parse } from 'csv-parse/sync';
import { z } from 'zod';
import { loadDatabaseConfig } from '../src/bootstrap/env.js';
import { createDatabase, type Database } from '../src/infra/database.js';

// ---------------------------------------------------------------------------
// Where the data lives
// ---------------------------------------------------------------------------

const DATA_DIRECTORY = resolve(fileURLToPath(new URL('../../../data', import.meta.url)));

const SOURCE_FILES = [
  'mock-condominio-predios-torres-60unidades.csv',
  'mock-condominio-residencial-ruas-60unidades.csv',
] as const;

/**
 * Joins a file name onto the data directory and verifies the result is still inside it.
 *
 * The names above are constants, so today this cannot fail. It is here because the check is what
 * makes the function safe to reuse: the day someone passes a name that came from outside, the
 * containment check is already written instead of being the thing that was forgotten.
 */
function resolveDataFile(fileName: string): string {
  const candidate = resolve(DATA_DIRECTORY, fileName);
  if (candidate !== DATA_DIRECTORY && !candidate.startsWith(DATA_DIRECTORY + sep)) {
    throw new Error(`Refusing to read outside the data directory: ${fileName}`);
  }
  return candidate;
}

// ---------------------------------------------------------------------------
// The CSV shape
// ---------------------------------------------------------------------------

const EXPECTED_COLUMNS = [
  'record_type',
  'condominio_id',
  'condominio_nome',
  'condominio_tipo',
  'cidade',
  'uf',
  'localizacao_id',
  'localizacao_tipo',
  'localizacao_nome',
  'unidade_id',
  'unidade_codigo',
  'unidade_numero',
  'unidade_complemento',
  'usuario_id',
  'nome_completo',
  'nome_exibicao',
  'email',
  'papel',
  'apto_mascarado',
  'usuario_ativo',
] as const;

const externalId = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9_]+$/, 'only lowercase letters, digits and underscore');

const booleanText = z.enum(['true', 'false']).transform((value) => value === 'true');

const optionalText = z
  .string()
  .transform((value) => value.trim())
  .transform((value) => (value.length === 0 ? null : value));

const condominiumRowSchema = z.object({
  record_type: z.literal('condominio'),
  condominio_id: externalId,
  condominio_nome: z.string().trim().min(1).max(200),
  condominio_tipo: z.enum(['vertical_torres', 'horizontal_ruas']),
  cidade: z.string().trim().min(1).max(120),
  uf: z
    .string()
    .trim()
    .length(2)
    .transform((value) => value.toUpperCase()),
});

const locationRowSchema = z.object({
  record_type: z.literal('localizacao'),
  condominio_id: externalId,
  localizacao_id: externalId,
  localizacao_tipo: z.enum(['torre', 'rua']),
  localizacao_nome: z.string().trim().min(1).max(120),
});

const unitRowSchema = z.object({
  record_type: z.literal('unidade'),
  condominio_id: externalId,
  localizacao_id: externalId,
  unidade_id: externalId,
  unidade_codigo: z.string().trim().min(1).max(32),
  unidade_numero: z.string().trim().min(1).max(32),
  unidade_complemento: optionalText,
});

const userRowSchema = z.object({
  record_type: z.literal('usuario'),
  condominio_id: externalId,
  unidade_id: externalId,
  usuario_id: externalId,
  nome_completo: z.string().trim().min(1).max(200),
  nome_exibicao: z.string().trim().min(1).max(60),
  email: z.email().max(200),
  papel: z.enum(['morador', 'sindico']),
  /**
   * Imported verbatim and never read by the application.
   *
   * Despite the name it is not a boolean: the vertical file stores the full unit code ("B-301"), the
   * horizontal one sometimes the bare number ("14") and sometimes the code ("AC-12"). Unit visibility
   * is `ResidentProfile.showsUnit`, which starts false for everyone (RN23).
   */
  apto_mascarado: optionalText,
  usuario_ativo: booleanText,
});

const LAYOUT_BY_CSV_VALUE = {
  vertical_torres: 'vertical_towers',
  horizontal_ruas: 'horizontal_streets',
} as const;

const LOCATION_TYPE_BY_CSV_VALUE = {
  torre: 'tower',
  rua: 'street',
} as const;

const ROLE_BY_CSV_VALUE = {
  morador: 'resident',
  sindico: 'manager',
} as const;

// ---------------------------------------------------------------------------
// The skill taxonomy
// ---------------------------------------------------------------------------

/**
 * A closed taxonomy (Q3), with a free-text note per skill on a resident's profile.
 *
 * Slugs are English because they are identifiers: they appear in URLs, in code and in tests. Names
 * are Portuguese because they are content shown to residents, and the interface is pt-BR.
 */
const TAXONOMY = [
  {
    slug: 'home-repairs',
    name: 'Reparos',
    skills: [
      ['carpentry', 'Marcenaria'],
      ['basic-electrics', 'Elétrica básica'],
      ['basic-plumbing', 'Hidráulica básica'],
      ['painting', 'Pintura'],
      ['furniture-assembly', 'Montagem de móveis'],
    ],
  },
  {
    slug: 'technology',
    name: 'Tecnologia',
    skills: [
      ['computer-help', 'Informática'],
      ['home-network', 'Redes e wi-fi'],
      ['mobile-support', 'Suporte a celular'],
      ['tv-setup', 'Instalação de TV'],
    ],
  },
  {
    slug: 'languages',
    name: 'Idiomas',
    skills: [
      ['english', 'Inglês'],
      ['spanish', 'Espanhol'],
      ['french', 'Francês'],
      ['brazilian-sign-language', 'Libras'],
    ],
  },
  {
    slug: 'tutoring',
    name: 'Aulas e reforço',
    skills: [
      ['school-tutoring', 'Reforço escolar'],
      ['mathematics', 'Matemática'],
      ['music-lessons', 'Aulas de música'],
      ['guitar', 'Violão'],
    ],
  },
  {
    slug: 'care',
    name: 'Cuidados',
    skills: [
      ['pet-sitting', 'Cuidado com pets'],
      ['dog-walking', 'Passeio com cães'],
      ['plant-care', 'Cuidado de plantas'],
      ['elder-companionship', 'Acompanhamento de idosos'],
    ],
  },
  {
    slug: 'cooking',
    name: 'Cozinha',
    skills: [
      ['baking', 'Confeitaria'],
      ['meal-prep', 'Marmitas'],
      ['bread-making', 'Pães'],
    ],
  },
  {
    slug: 'transport',
    name: 'Transporte e entregas',
    skills: [
      ['ride-sharing', 'Carona'],
      ['small-deliveries', 'Pequenas entregas'],
      ['grocery-runs', 'Compras no mercado'],
    ],
  },
  {
    slug: 'crafts',
    name: 'Costura e artesanato',
    skills: [
      ['sewing', 'Costura'],
      ['clothing-alterations', 'Ajustes de roupa'],
      ['handicraft', 'Artesanato'],
    ],
  },
  {
    slug: 'wellbeing',
    name: 'Beleza e bem-estar',
    skills: [
      ['haircut', 'Corte de cabelo'],
      ['manicure', 'Manicure'],
      ['personal-training', 'Personal trainer'],
      ['yoga', 'Yoga'],
    ],
  },
  {
    slug: 'housekeeping',
    name: 'Serviços domésticos',
    skills: [
      ['cleaning', 'Limpeza'],
      ['organising', 'Organização'],
      ['laundry', 'Lavanderia'],
    ],
  },
] as const;

async function seedTaxonomy(database: Database): Promise<{ categories: number; skills: number }> {
  let skills = 0;

  for (const [index, category] of TAXONOMY.entries()) {
    const saved = await database.category.upsert({
      where: { slug: category.slug },
      create: { slug: category.slug, name: category.name, sortOrder: index },
      update: { name: category.name, sortOrder: index },
    });

    for (const [slug, name] of category.skills) {
      await database.skill.upsert({
        where: { slug },
        create: { slug, name, categoryId: saved.id },
        update: { name, categoryId: saved.id },
      });
      skills += 1;
    }
  }

  return { categories: TAXONOMY.length, skills };
}

// ---------------------------------------------------------------------------
// Reading one condominium
// ---------------------------------------------------------------------------

interface ParsedCondominium {
  condominium: z.infer<typeof condominiumRowSchema>;
  locations: z.infer<typeof locationRowSchema>[];
  units: z.infer<typeof unitRowSchema>[];
  users: z.infer<typeof userRowSchema>[];
}

function describeIssues(fileName: string, line: number, error: z.ZodError): string {
  const issues = error.issues
    .map((issue) => `${issue.path.join('.') || '(row)'}: ${issue.message}`)
    .join('; ');
  return `${fileName} line ${line}: ${issues}`;
}

/**
 * Parses and validates the whole file before a single row is written.
 *
 * Validating everything up front means a malformed row on line 90 cannot leave 89 rows applied and
 * the rest missing — the run fails with nothing written, which is a state the team can reason about.
 */
function readCondominiumFile(fileName: string): ParsedCondominium {
  const contents = readFileSync(resolveDataFile(fileName), 'utf8');

  const rows: Record<string, string>[] = parse(contents, {
    columns: true,
    skipEmptyLines: true,
    trim: false,
    bom: true,
  });

  const firstRow = rows[0];
  if (firstRow === undefined) throw new Error(`${fileName}: no data rows`);

  // The header is checked as a whole, which is stronger than rejecting unknown keys row by row: a
  // renamed or reordered column is caught once, here, instead of appearing as 120 confusing failures.
  const header = Object.keys(firstRow);
  const expected = [...EXPECTED_COLUMNS];
  if (header.length !== expected.length || header.some((column, i) => column !== expected[i])) {
    throw new Error(
      [
        `${fileName}: unexpected columns.`,
        `  expected: ${expected.join(',')}`,
        `  found:    ${header.join(',')}`,
      ].join('\n'),
    );
  }

  const parsed: ParsedCondominium = {
    condominium: undefined as unknown as z.infer<typeof condominiumRowSchema>,
    locations: [],
    units: [],
    users: [],
  };
  let condominiumSeen = false;

  rows.forEach((row, index) => {
    // Header is line 1, so the first data row is line 2.
    const line = index + 2;
    // A row whose discriminator is missing falls through to the default branch and aborts the run,
    // the same as a row whose discriminator is a value we do not know.
    const recordType = row['record_type'] ?? '';

    switch (recordType) {
      case 'condominio': {
        const result = condominiumRowSchema.safeParse(row);
        if (!result.success) throw new Error(describeIssues(fileName, line, result.error));
        if (condominiumSeen) {
          throw new Error(
            `${fileName} line ${line}: a second condominium row; one file, one tenant`,
          );
        }
        parsed.condominium = result.data;
        condominiumSeen = true;
        break;
      }
      case 'localizacao': {
        const result = locationRowSchema.safeParse(row);
        if (!result.success) throw new Error(describeIssues(fileName, line, result.error));
        parsed.locations.push(result.data);
        break;
      }
      case 'unidade': {
        const result = unitRowSchema.safeParse(row);
        if (!result.success) throw new Error(describeIssues(fileName, line, result.error));
        parsed.units.push(result.data);
        break;
      }
      case 'usuario': {
        const result = userRowSchema.safeParse(row);
        if (!result.success) throw new Error(describeIssues(fileName, line, result.error));
        parsed.users.push(result.data);
        break;
      }
      default:
        throw new Error(`${fileName} line ${line}: unknown record_type "${recordType}"`);
    }
  });

  if (!condominiumSeen) throw new Error(`${fileName}: no condominium row`);

  // Referential integrity inside the file, checked before touching the database so the error names
  // the CSV rather than surfacing as a foreign-key violation from PostgreSQL.
  const locationIds = new Set(parsed.locations.map((location) => location.localizacao_id));
  for (const unit of parsed.units) {
    if (!locationIds.has(unit.localizacao_id)) {
      throw new Error(
        `${fileName}: unit ${unit.unidade_id} references unknown location ${unit.localizacao_id}`,
      );
    }
  }

  const unitIds = new Set(parsed.units.map((unit) => unit.unidade_id));
  for (const user of parsed.users) {
    if (!unitIds.has(user.unidade_id)) {
      throw new Error(
        `${fileName}: user ${user.usuario_id} references unknown unit ${user.unidade_id}`,
      );
    }
  }

  const everyRowBelongs = [
    parsed.condominium,
    ...parsed.locations,
    ...parsed.units,
    ...parsed.users,
  ].every((row) => row.condominio_id === parsed.condominium.condominio_id);
  if (!everyRowBelongs) {
    throw new Error(`${fileName}: rows from more than one condominium in a single file`);
  }

  return parsed;
}

// ---------------------------------------------------------------------------
// Writing one condominium
// ---------------------------------------------------------------------------

async function seedCondominium(
  database: Database,
  parsed: ParsedCondominium,
): Promise<{ name: string; locations: number; units: number; users: number }> {
  return database.$transaction(
    async (tx) => {
      const condominium = await tx.condominium.upsert({
        where: { externalId: parsed.condominium.condominio_id },
        create: {
          externalId: parsed.condominium.condominio_id,
          name: parsed.condominium.condominio_nome,
          layout: LAYOUT_BY_CSV_VALUE[parsed.condominium.condominio_tipo],
          city: parsed.condominium.cidade,
          state: parsed.condominium.uf,
        },
        update: {
          name: parsed.condominium.condominio_nome,
          layout: LAYOUT_BY_CSV_VALUE[parsed.condominium.condominio_tipo],
          city: parsed.condominium.cidade,
          state: parsed.condominium.uf,
        },
      });

      const locationIdByExternalId = new Map<string, string>();
      for (const row of parsed.locations) {
        const location = await tx.location.upsert({
          where: {
            condominiumId_externalId: {
              condominiumId: condominium.id,
              externalId: row.localizacao_id,
            },
          },
          create: {
            condominiumId: condominium.id,
            externalId: row.localizacao_id,
            type: LOCATION_TYPE_BY_CSV_VALUE[row.localizacao_tipo],
            name: row.localizacao_nome,
          },
          update: {
            type: LOCATION_TYPE_BY_CSV_VALUE[row.localizacao_tipo],
            name: row.localizacao_nome,
          },
        });
        locationIdByExternalId.set(row.localizacao_id, location.id);
      }

      const unitIdByExternalId = new Map<string, string>();
      for (const row of parsed.units) {
        const locationId = locationIdByExternalId.get(row.localizacao_id);
        if (locationId === undefined) {
          throw new Error(`Location ${row.localizacao_id} was not seeded`);
        }

        const unit = await tx.unit.upsert({
          where: {
            condominiumId_externalId: {
              condominiumId: condominium.id,
              externalId: row.unidade_id,
            },
          },
          create: {
            condominiumId: condominium.id,
            locationId,
            externalId: row.unidade_id,
            code: row.unidade_codigo,
            number: row.unidade_numero,
            complement: row.unidade_complemento,
          },
          update: {
            locationId,
            code: row.unidade_codigo,
            number: row.unidade_numero,
            complement: row.unidade_complemento,
          },
        });
        unitIdByExternalId.set(row.unidade_id, unit.id);
      }

      for (const row of parsed.users) {
        const unitId = unitIdByExternalId.get(row.unidade_id);
        if (unitId === undefined) throw new Error(`Unit ${row.unidade_id} was not seeded`);

        const user = await tx.user.upsert({
          // The composite unique, not the CSV id on its own: `usr_clara` exists in both files, and
          // keying on it alone would make the second condominium overwrite the first.
          where: {
            condominiumId_externalUserId: {
              condominiumId: condominium.id,
              externalUserId: row.usuario_id,
            },
          },
          create: {
            condominiumId: condominium.id,
            unitId,
            externalUserId: row.usuario_id,
            fullName: row.nome_completo,
            displayName: row.nome_exibicao,
            email: row.email,
            role: ROLE_BY_CSV_VALUE[row.papel],
            mockUnitLabel: row.apto_mascarado,
            active: row.usuario_ativo,
          },
          update: {
            unitId,
            fullName: row.nome_completo,
            displayName: row.nome_exibicao,
            email: row.email,
            role: ROLE_BY_CSV_VALUE[row.papel],
            mockUnitLabel: row.apto_mascarado,
            active: row.usuario_ativo,
          },
          select: { id: true },
        });

        // Created if absent, left alone if present: the profile is the resident's own data, and a
        // re-run of the seed must not silently re-mask a unit somebody chose to reveal.
        await tx.residentProfile.upsert({
          where: { userId: user.id },
          create: { userId: user.id, condominiumId: condominium.id, showsUnit: false },
          update: {},
        });
      }

      return {
        name: condominium.name,
        locations: parsed.locations.length,
        units: parsed.units.length,
        users: parsed.users.length,
      };
    },
    // 240 upserts across the two files: comfortably more than the 5 second default allows.
    { timeout: 120_000, maxWait: 15_000 },
  );
}

// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  const database = createDatabase(
    loadDatabaseConfig(),
    process.env['TROCAS_PRISMA_DATABASE'] ?? undefined,
  );

  try {
    const taxonomy = await seedTaxonomy(database);
    console.log(`taxonomy: ${taxonomy.categories} categories, ${taxonomy.skills} skills`);

    // Parsed first, both files, before anything is written.
    const parsedFiles = SOURCE_FILES.map((fileName) => readCondominiumFile(fileName));

    for (const parsed of parsedFiles) {
      const result = await seedCondominium(database, parsed);
      console.log(
        `${result.name}: ${result.locations} locations, ${result.units} units, ${result.users} users`,
      );
    }

    console.log('\nBoth condominiums are seeded. `usr_clara` exists in each of them —');
    console.log('send X-Trocas-Dev-Condominium to say which one you mean.');
  } finally {
    await database.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(`\nSeed failed. Nothing was written for the file that failed.\n`);
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
