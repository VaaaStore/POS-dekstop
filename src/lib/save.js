// Simpan file: dialog sistem di aplikasi (Windows & Android), unduhan biasa di browser.
export async function saveFile(name, data) {
  if (window.__TAURI_INTERNALS__) {
    const { save } = await import('@tauri-apps/plugin-dialog');
    const { writeFile } = await import('@tauri-apps/plugin-fs');
    const ext = name.split('.').pop();
    const path = await save({ defaultPath: name, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
    if (!path) return false;
    await writeFile(path, new Uint8Array(await new Blob([data]).arrayBuffer()));
    return true;
  }
  const url = URL.createObjectURL(new Blob([data]));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
export const isAndroid = /Android/i.test(navigator.userAgent);
