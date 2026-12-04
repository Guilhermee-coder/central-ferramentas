// A cota representa um arquivo preparado e liberado, não a confirmação do disco.
export async function exportPreparedPdf({ prepare, authorize, deliver }) {
  const blob = await prepare();
  if (!(blob instanceof Blob) || blob.type !== 'application/pdf' || blob.size < 8) {
    throw new Error('Não foi possível preparar um PDF válido.');
  }
  const result = await authorize();
  if (result?.allowed !== true) return false;
  await deliver(blob);
  return true;
}
