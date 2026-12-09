export const services = ['0000ae30-0000-1000-8000-00805f9b34fb', '0000ae00-0000-1000-8000-00805f9b34fb'];
const writeUUID = '0000ae01-0000-1000-8000-00805f9b34fb';
export function normalizeUUID(value) {
  const uuid = String(value).toLowerCase();
  return /^[0-9a-f]{4}$/.test(uuid) ? `0000${uuid}-0000-1000-8000-00805f9b34fb` : uuid;
}
// Probe the known printer services first. An unrelated service failing to
// enumerate must not hide a working printer characteristic.
export async function findWriter(server, record = () => {}) {
  const inspect = async service => {
    if (service.getCharacteristic) {
      try { return await service.getCharacteristic(writeUUID); }
      catch (e) { record('characteristic-direct', e); }
    }
    try {
      const chars = await service.getCharacteristics();
      record(`characteristics:${chars.map(c => c.uuid).join(',')}`);
      return chars.find(c => normalizeUUID(c.uuid) === writeUUID);
    } catch (e) { record('characteristics-error', e); }
  };
  if (server.getPrimaryService) {
    for (const uuid of services) {
      try {
        const service = await server.getPrimaryService(uuid);
        record(`service:${uuid}`);
        const writer = await inspect(service);
        if (writer) return writer;
      } catch (e) { record(`service-error:${uuid}`, e); }
    }
  }
  if (server.getPrimaryServices) {
    const found = await server.getPrimaryServices();
    record(`services:${found.map(s => s.uuid).join(',')}`);
    for (const service of found) {
      const writer = await inspect(service);
      if (writer) return writer;
    }
  }
  throw Error('印刷用の接続が見つからなかった。接続レポートを保存して10に渡してね。');
}
