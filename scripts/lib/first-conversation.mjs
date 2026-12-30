export function firstConversationFiles(manifest, roots) {
  const files = new Set();
  function visit(key) {
    // Shared chunks have hashed keys but stable names.
    const part = Object.hasOwn(manifest, key)
      ? manifest[key]
      : Object.values(manifest).find((chunk) => chunk.name === key);
    if (!part) throw new Error(`Not in the manifest: ${key}`);
    if (files.has(part.file)) return;
    files.add(part.file);
    part.imports?.forEach(visit);
  }
  ['index.html', ...roots].forEach(visit);
  return files;
}
