'use strict';

const fs = require('node:fs');
const path = require('node:path');
const repo = path.resolve(__dirname, '..');
const work = path.resolve(repo, '..', 'Singularity-asset-archive', 'work');

function workPath(...parts) {
  const result = path.resolve(work, ...parts);
  const relative = path.relative(work, result);
  if (path.isAbsolute(relative) || relative === '..' || relative.startsWith('..' + path.sep)) {
    throw new Error(`Art output must stay under ${work}: ${result}`);
  }
  // Check the existing ancestors even when the destination hasn't been created yet.
  const archive = path.dirname(work);
  for (let p = result; ; p = path.dirname(p)) {
    if (fs.lstatSync(p, { throwIfNoEntry: false })?.isSymbolicLink()) {
      throw new Error(`Linked art output directory: ${p}`);
    }
    if (p.toLowerCase() === archive.toLowerCase() || p === path.dirname(p)) break;
  }
  return result;
}

function directory(...parts) {
  const result = workPath(...parts);
  fs.mkdirSync(result, { recursive: true });
  return result;
}

// Matches art_work.output(__file__) in the Python assemblers.
function output(scriptDir, ...parts) {
  return directory(path.relative(repo, scriptDir), ...parts);
}

module.exports = { path: workPath, directory, output };
