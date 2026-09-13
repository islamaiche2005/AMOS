const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const SOURCE = 'owner-approved-delivery-company-script';
const SOURCE_VERSION = 'owner-delivery-script@2026-09-13';
const VERIFIED_AT = '2026-09-13T00:00:00.000Z';

function sha256(value) {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex').toUpperCase();
}

function parseStringArray(node, context) {
  if (!ts.isArrayLiteralExpression(node)) {
    throw new Error(`${context} must be a JavaScript array literal`);
  }
  return node.elements.map((element, index) => {
    if (!ts.isStringLiteralLike(element)) {
      throw new Error(`${context}[${index}] must be a string literal`);
    }
    return element.text;
  });
}

function findWilayaList(sourceFile) {
  let result;
  function visit(node) {
    if (result) return;
    if (ts.isVariableDeclaration(node)
      && ts.isIdentifier(node.name)
      && node.name.text === 'wilaya'
      && node.initializer) {
      result = parseStringArray(node.initializer, 'wilaya');
      return;
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  if (!result) throw new Error('Could not find the Wilaya array');
  return result;
}

function branchLabelFromCondition(condition) {
  if (!ts.isBinaryExpression(condition)) return undefined;
  if (condition.operatorToken.kind !== ts.SyntaxKind.EqualsEqualsToken
    && condition.operatorToken.kind !== ts.SyntaxKind.EqualsEqualsEqualsToken) return undefined;
  const operands = [condition.left, condition.right];
  const label = operands.find((operand) => ts.isStringLiteralLike(operand));
  const selector = operands.find((operand) => ts.isIdentifier(operand) && operand.text === 'a');
  return label && selector && ts.isStringLiteralLike(label) ? label.text : undefined;
}

function communeArrayFromThenStatement(statement, label) {
  let result;
  function visit(node) {
    if (result) return;
    if (ts.isBinaryExpression(node)
      && node.operatorToken.kind === ts.SyntaxKind.EqualsToken
      && ts.isIdentifier(node.left)
      && node.left.text === 'communes') {
      result = parseStringArray(node.right, `communes for ${label}`);
      return;
    }
    ts.forEachChild(node, visit);
  }
  visit(statement);
  if (!result) throw new Error(`Could not find Commune array for ${label}`);
  return result;
}

function parseLabel(label) {
  const match = /^(\d{2}) ~ (.+)$/u.exec(label);
  if (!match) throw new Error(`Malformed Wilaya label: ${JSON.stringify(label)}`);
  return { wilayaNumber: match[1], wilayaCode: Number.parseInt(match[1], 10) };
}

function extractSource(sourceText) {
  const sectionStart = sourceText.indexOf('var communes = []');
  const sectionEnd = sourceText.indexOf('$(document).ready', sectionStart);
  if (sectionStart < 0 || sectionEnd < 0 || sectionEnd <= sectionStart) {
    throw new Error('Could not isolate the owner-provided location section');
  }

  const locationSection = sourceText.slice(sectionStart, sectionEnd);
  const sourceFile = ts.createSourceFile(
    'owner-location-section.js',
    locationSection,
    ts.ScriptTarget.ES2022,
    true,
    ts.ScriptKind.JS,
  );
  if (sourceFile.parseDiagnostics.length > 0) {
    const diagnostics = sourceFile.parseDiagnostics.map((diagnostic) =>
      ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
    throw new Error(`Malformed JavaScript in location section: ${diagnostics.join('; ')}`);
  }

  const wilayaLabels = findWilayaList(sourceFile);
  const branches = [];
  function visit(node) {
    if (ts.isIfStatement(node)) {
      const label = branchLabelFromCondition(node.expression);
      if (label && /^\d{2} ~ /u.test(label)) {
        const parsed = parseLabel(label);
        branches.push({
          ...parsed,
          label,
          sourcePosition: node.getStart(sourceFile),
          communes: communeArrayFromThenStatement(node.thenStatement, label),
        });
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  branches.sort((left, right) => left.sourcePosition - right.sourcePosition);

  if (wilayaLabels.length !== 58) {
    throw new Error(`Expected 58 Wilaya list entries; found ${wilayaLabels.length}`);
  }
  if (branches.length !== 58) {
    throw new Error(`Expected 58 Wilaya branches; found ${branches.length}`);
  }

  const expectedNumbers = Array.from({ length: 58 }, (_, index) =>
    String(index + 1).padStart(2, '0'));
  for (let index = 0; index < 58; index += 1) {
    const listLabel = wilayaLabels[index];
    const list = parseLabel(listLabel);
    const branch = branches[index];
    if (list.wilayaNumber !== expectedNumbers[index]
      || branch.wilayaNumber !== expectedNumbers[index]) {
      throw new Error(`Wilaya ordering mismatch at source position ${index + 1}`);
    }
    if (branch.label !== listLabel) {
      throw new Error(`Wilaya branch does not match list label ${listLabel}`);
    }
    delete branch.sourcePosition;
  }

  const rows = branches.flatMap((branch) => branch.communes.map((nameAr, index) => ({
    wilayaNumber: branch.wilayaNumber,
    wilayaCode: branch.wilayaCode,
    communeCode: `DZ-${branch.wilayaNumber}-${String(index + 1).padStart(3, '0')}`,
    sourceOrder: index + 1,
    nameAr,
  })));

  const pairKeys = rows.map((row) => `${row.wilayaNumber}|${row.communeCode}`);
  if (new Set(pairKeys).size !== pairKeys.length) {
    throw new Error('Generated Wilaya/Commune code pairs are not unique');
  }

  return { branches, rows };
}

function duplicateFindings(branches) {
  const withinWilaya = [];
  for (const branch of branches) {
    const positionsByName = new Map();
    branch.communes.forEach((nameAr, index) => {
      const positions = positionsByName.get(nameAr) || [];
      positions.push(index + 1);
      positionsByName.set(nameAr, positions);
    });
    for (const [nameAr, sourceOrders] of positionsByName) {
      if (sourceOrders.length > 1) {
        withinWilaya.push({ wilayaNumber: branch.wilayaNumber, nameAr, sourceOrders });
      }
    }
  }

  const wilayasByName = new Map();
  for (const branch of branches) {
    for (const nameAr of new Set(branch.communes)) {
      const wilayas = wilayasByName.get(nameAr) || [];
      wilayas.push(branch.wilayaNumber);
      wilayasByName.set(nameAr, wilayas);
    }
  }
  const acrossWilayas = [...wilayasByName]
    .filter(([, wilayaNumbers]) => wilayaNumbers.length > 1)
    .map(([nameAr, wilayaNumbers]) => ({ nameAr, wilayaNumbers }));

  return { withinWilaya, acrossWilayas };
}

function buildSummary(sourceText, extracted) {
  const duplicates = duplicateFindings(extracted.branches);
  return {
    sourceSha256: sha256(sourceText),
    canonicalRowsSha256: sha256(JSON.stringify(extracted.rows)),
    wilayaBranches: extracted.branches.length,
    totalCommunes: extracted.rows.length,
    countPerWilaya: Object.fromEntries(
      extracted.branches.map((branch) => [branch.wilayaNumber, branch.communes.length]),
    ),
    emptyWilayaArrays: extracted.branches
      .filter((branch) => branch.communes.length === 0)
      .map((branch) => branch.wilayaNumber),
    exactDuplicatesWithinWilaya: duplicates.withinWilaya,
    exactNamesAcrossWilayas: duplicates.acrossWilayas,
    entriesWithSurroundingWhitespace: extracted.rows
      .filter((row) => row.nameAr !== row.nameAr.trim())
      .map((row) => ({
        wilayaNumber: row.wilayaNumber,
        sourceOrder: row.sourceOrder,
        nameAr: row.nameAr,
      })),
    malformedJavaScriptStrings: 0,
  };
}

function formatArtifact(extracted, summary) {
  const branches = extracted.branches.map((branch) => ({
    wilayaNumber: branch.wilayaNumber,
    wilayaCode: branch.wilayaCode,
    label: branch.label,
    communes: branch.communes,
  }));
  return `/**
 * Owner-approved Algeria Wilaya -> Commune dataset.
 *
 * Generated by scripts/extract-owner-communes.cjs using static AST parsing.
 * Source strings, ordering, duplicates, punctuation, and Wilaya membership are
 * preserved exactly. Do not edit generated rows by hand.
 */

export interface OwnerApprovedCommuneBranch {
  readonly wilayaNumber: string;
  readonly wilayaCode: number;
  readonly label: string;
  readonly communes: readonly string[];
}

export interface OwnerApprovedCommuneRow {
  readonly wilayaNumber: string;
  readonly wilayaCode: number;
  readonly communeCode: string;
  readonly sourceOrder: number;
  readonly nameAr: string;
}

export const ALGERIA_OWNER_COMMUNE_DATASET_METADATA = Object.freeze({
  source: '${SOURCE}',
  sourceVersion: '${SOURCE_VERSION}',
  verifiedAt: '${VERIFIED_AT}',
  sourceSha256: '${summary.sourceSha256}',
  canonicalRowsSha256: '${summary.canonicalRowsSha256}',
  wilayaBranches: ${summary.wilayaBranches},
  communeRows: ${summary.totalCommunes},
});

export const ALGERIA_OWNER_COMMUNE_BRANCHES: readonly OwnerApprovedCommuneBranch[] = ${JSON.stringify(branches, null, 2)};

export const ALGERIA_OWNER_COMMUNES: readonly OwnerApprovedCommuneRow[] = Object.freeze(
  ALGERIA_OWNER_COMMUNE_BRANCHES.flatMap((branch) =>
    branch.communes.map((nameAr, index) => Object.freeze({
      wilayaNumber: branch.wilayaNumber,
      wilayaCode: branch.wilayaCode,
      communeCode: \`DZ-\${branch.wilayaNumber}-\${String(index + 1).padStart(3, '0')}\`,
      sourceOrder: index + 1,
      nameAr,
    })),
  ),
);
`;
}

function main() {
  const args = process.argv.slice(2);
  const check = args.includes('--check');
  const positional = args.filter((arg) => arg !== '--check');
  const [sourcePath, outputPath] = positional;
  if (!sourcePath) {
    throw new Error('Usage: node extract-owner-communes.cjs <source> [output] [--check]');
  }

  const sourceText = fs.readFileSync(sourcePath, 'utf8');
  const extracted = extractSource(sourceText);
  const summary = buildSummary(sourceText, extracted);
  const artifact = formatArtifact(extracted, summary);

  if (outputPath) {
    const resolvedOutput = path.resolve(outputPath);
    if (check) {
      const existing = fs.readFileSync(resolvedOutput, 'utf8');
      if (existing !== artifact) throw new Error('Canonical artifact is not reproducible from source');
    } else {
      fs.mkdirSync(path.dirname(resolvedOutput), { recursive: true });
      fs.writeFileSync(resolvedOutput, artifact, 'utf8');
    }
  } else if (check) {
    throw new Error('--check requires an output artifact path');
  }

  console.log(JSON.stringify({ ...summary, outputPath: outputPath || null, check }, null, 2));
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}

module.exports = { extractSource, buildSummary, formatArtifact };
