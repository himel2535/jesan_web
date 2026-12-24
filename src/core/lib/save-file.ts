/** How long the browser gets to start reading the file before its address is given up. */
const RELEASE_MS = 60_000;

/** Saves a file the page already holds, as a normal download. */
export function saveFile(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), RELEASE_MS);
}
