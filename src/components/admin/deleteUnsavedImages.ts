// Images uploaded in this browser tab that are not saved on a product yet.
// When one of them is removed or replaced in the form, it is deleted from storage
// right away so it doesn't stay behind unused. Saved images are cleaned up by the
// server when the product is saved without them, or deleted.
const unsaved = new Set<string>();

export function rememberUpload(url: string) {
  unsaved.add(url);
}

export function deleteIfUnsaved(urls: string[]) {
  const toDelete = urls.filter((url) => unsaved.has(url));
  if (toDelete.length === 0) return;
  toDelete.forEach((url) => unsaved.delete(url));
  fetch('/api/admin/upload/delete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ urls: toDelete }),
  }).catch(() => {
    // Not critical: the image just stays in storage
  });
}
