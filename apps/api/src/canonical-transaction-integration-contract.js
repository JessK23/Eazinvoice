// Offline/design contract only. No pool or database import.
export function runMockedTransaction({ client, authorize, operation }) {
  if (!client || typeof client.query !== "function" || typeof client.release !== "function") throw new Error("Transaction client is required.");
  let began = false; let committed = false;
  return Promise.resolve().then(async () => {
    await client.query("BEGIN"); began = true; await authorize(); if (!began) throw new Error("Authorization was not established.");
    const result = await operation(client); await client.query("COMMIT"); committed = true; return result;
  }).catch(async (error) => { if (began && !committed) { try { await client.query("ROLLBACK"); } catch { client.destroy?.(); } } throw error; }).finally(() => { if (!committed && client.destroyed) return; client.release(); });
}
