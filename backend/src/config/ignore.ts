// Centralized ignore configuration for repository scanning
// These directories/files will be skipped when building AI context
import fs from 'fs';
import path from 'path';

// Directories list will be loaded from plaintext file

// Helpers to load plain-text lists from files (one item per line; '#' comments; blanks ignored)
function loadListFromFile(filePath: string): string[] {
  try {
    if (!fs.existsSync(filePath)) return [];
    const raw = fs.readFileSync(filePath, 'utf8');
    return raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith('#'));
  } catch {
    return [];
  }
}

const CONFIG_DIR = __dirname; // current directory: backend/src/config
const FILE_NAMES_PATH = path.join(CONFIG_DIR, 'ignore-filenames.txt');
const EXTENSIONS_PATH = path.join(CONFIG_DIR, 'ignore-extensions.txt');
const DIRECTORIES_PATH = path.join(CONFIG_DIR, 'ignore-directories.txt');

// Load user-provided lists
const userFileNames = new Set(loadListFromFile(FILE_NAMES_PATH));
const userExtensions = new Set(
  loadListFromFile(EXTENSIONS_PATH).map((ext) => {
    const normalized = ext.startsWith('.') ? ext : `.${ext}`;
    return normalized.toLowerCase();
  })
);
const userDirectories = new Set(loadListFromFile(DIRECTORIES_PATH));

const IGNORED_FILE_NAMES = new Set<string>([...userFileNames]);

const IGNORED_FILE_EXTENSIONS = new Set<string>([
  ...Array.from(userExtensions),
]);

export function isIgnoredDirectoryName(dirName: string): boolean {
  return userDirectories.has(dirName);
}

export function isIgnoredFileName(fileName: string): boolean {
  if (IGNORED_FILE_NAMES.has(fileName)) return true;
  const dotIndex = fileName.lastIndexOf('.');
  if (dotIndex > -1) {
    const ext = fileName.slice(dotIndex);
    if (IGNORED_FILE_EXTENSIONS.has(ext)) return true;
    // Skip minified artifacts
    if (fileName.endsWith('.min.js') || fileName.endsWith('.min.css')) {
      return true;
    }
  }
  return false;
}
