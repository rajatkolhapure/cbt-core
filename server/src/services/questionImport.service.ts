import fs from 'node:fs';
import path from 'node:path';

/**
 * Returns the resolved absolute paths for the uploads and diagrams directories.
 * Handles different current working directories (project root vs server root).
 */
export function getUploadDirs(): { uploadsDir: string; diagramsDir: string } {
  let uploadsDir: string;

  if (process.cwd().endsWith('server') || process.cwd().endsWith(`server${path.sep}`)) {
    uploadsDir = path.resolve(process.cwd(), 'uploads');
  } else if (fs.existsSync(path.resolve(process.cwd(), 'server'))) {
    uploadsDir = path.resolve(process.cwd(), 'server/uploads');
  } else {
    // Fallback relative to __dirname (services -> src -> server)
    uploadsDir = path.resolve(__dirname, '../../uploads');
  }

  const diagramsDir = path.join(uploadsDir, 'diagrams');
  return { uploadsDir, diagramsDir };
}

/**
 * Ensures that the uploads and diagrams directories exist on disk.
 */
export function ensureUploadDirs(): { uploadsDir: string; diagramsDir: string } {
  const dirs = getUploadDirs();
  if (!fs.existsSync(dirs.uploadsDir)) {
    fs.mkdirSync(dirs.uploadsDir, { recursive: true });
  }
  if (!fs.existsSync(dirs.diagramsDir)) {
    fs.mkdirSync(dirs.diagramsDir, { recursive: true });
  }
  return dirs;
}

/**
 * Sanitizes a filename to avoid path traversal and invalid characters.
 */
export function sanitizeFilename(filename: string): string {
  const base = path.basename(filename);
  const sanitized = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '');
  return sanitized || `diagram_${Date.now()}.png`;
}

/**
 * Copies a source diagram asset into the local diagrams upload directory.
 * Returns the relative URL path with forward slashes (/uploads/diagrams/<filename>),
 * or null if the source file does not exist.
 *
 * @param sourcePath Absolute or relative filesystem path to the source image
 * @param targetFilename Optional target filename; defaults to sanitized basename of sourcePath
 * @returns Relative URL `/uploads/diagrams/<filename>` or null if source cannot be found
 */
export async function copyDiagramAsset(
  sourcePath: string,
  targetFilename?: string
): Promise<string | null> {
  if (!sourcePath || typeof sourcePath !== 'string') {
    return null;
  }

  const { diagramsDir } = ensureUploadDirs();

  // If the path is already a served uploads URL, check if it exists in diagramsDir
  if (sourcePath.startsWith('/uploads/diagrams/')) {
    const existingName = path.basename(sourcePath);
    const existingFile = path.join(diagramsDir, existingName);
    if (fs.existsSync(existingFile)) {
      return `/uploads/diagrams/${existingName}`;
    }
  }

  const resolvedSource = path.resolve(sourcePath);

  if (!fs.existsSync(resolvedSource)) {
    return null;
  }

  try {
    const stat = fs.statSync(resolvedSource);
    if (!stat.isFile()) {
      return null;
    }
  } catch {
    return null;
  }

  const safeFilename = sanitizeFilename(targetFilename || sourcePath);
  const destinationPath = path.join(diagramsDir, safeFilename);

  // If source and destination are the exact same path, no need to copy
  if (path.resolve(destinationPath) !== path.resolve(resolvedSource)) {
    await fs.promises.copyFile(resolvedSource, destinationPath);
  }

  // Always return URL with forward slashes regardless of OS
  return `/uploads/diagrams/${safeFilename}`;
}
