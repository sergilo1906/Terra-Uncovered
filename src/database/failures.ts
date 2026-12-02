// Tradueix errors locals a missatges útils sense mostrar consultes, rutes ni dades privades.
type LocalDataFailure = 'storageFull' | 'databaseCorrupt' | 'databaseNewer' | 'backupFileError' | 'backupFormatError';

export class LocalDataError extends Error {
  constructor(readonly failure: LocalDataFailure) {
    super(failure);
  }
}

export function directoryPickerCancelled(error: unknown) {
  if (!error || typeof error !== 'object') return false;
  // En una release Android, R8 pot fusionar la classe que dona nom al codi de cancel·lació.
  return ('code' in error && error.code === 'ERR_PICKER_CANCELLED') ||
    ('message' in error && typeof error.message === 'string' &&
      /(?:^|\n→ Caused by: )The file picker was cancelled by the user$/.test(error.message.trim()));
}

export function localDataFailure(error: unknown): LocalDataFailure | null {
  if (error instanceof LocalDataError) return error.failure;
  const message = error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
    ? error.message : '';
  if (/SQLITE_FULL|database or disk is full|ENOSPC|no space left|not enough (?:free )?space/i.test(message)) return 'storageFull';
  if (/SQLITE_CORRUPT|SQLITE_NOTADB|disk image is malformed|file is not a database/i.test(message)) return 'databaseCorrupt';
  return null;
}
